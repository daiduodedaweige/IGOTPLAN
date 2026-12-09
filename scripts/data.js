"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { Store, writeAtomic } = require("../lib/store");
const { validateDocument } = require("../state-model");
const { loadCredentials, authorizationHeader } = require("../lib/auth");
const { privateDirectory } = require("../lib/paths");
const { protectDirectory } = require("../lib/permissions");
const { createLogger } = require("../lib/logger");

async function backup(destination, url = process.env.API_URL || "http://127.0.0.1:8000", logger = console) {
  if (!destination) throw new Error("请指定独立备份目录：npm run backup -- <备份目录的完整路径>");
  const endpoint = new URL("/api/state", url);
  if (endpoint.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(endpoint.hostname) || endpoint.username || endpoint.password) {
    throw new Error("备份接口必须使用本机 HTTP 地址，避免向其他主机发送访问凭据。");
  }
  const directoryForCredentials = path.resolve(__dirname, "..", process.env.DATA_DIR || "data");
  const credentials = await loadCredentials(directoryForCredentials);
  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(15000), redirect: "error",
    headers: { Authorization: authorizationHeader(credentials) },
  });
  if (!response.ok) throw new Error(`无法读取本机服务数据 (${response.status})`);
  const input = await response.json();
  if (input.initialized === false) { logger.info("本机服务尚未初始化，无需备份。"); return; }
  const document = validateDocument(input);
  const directory = await privateDirectory(path.resolve(destination));
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  if ((await fs.lstat(directory)).isSymbolicLink()) throw new Error("备份目录不能是符号链接");
  await protectDirectory(directory);
  const filename = `snapshot-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID()}.json`;
  await writeAtomic(path.join(directory, filename), document);
  const names = (await fs.readdir(directory)).filter((name) => /^snapshot-[\dTZ-]+-[a-f0-9-]{36}\.json$/.test(name)).sort().reverse();
  for (const old of names.slice(30)) await fs.unlink(path.join(directory, old));
  logger.info(`备份完成：${path.join(directory, filename)}`);
}

async function restore(filename, logger = console) {
  if (!filename) throw new Error("请先停止网站，再指定备份文件：npm run restore -- <备份文件的完整路径>");
  const stat = await fs.stat(filename);
  if (stat.size > 2 * 1024 * 1024) throw new Error("备份文件过大");
  const document = validateDocument(JSON.parse(await fs.readFile(filename, "utf8")));
  const directory = path.resolve(__dirname, "..", process.env.DATA_DIR || "data");
  const store = await new Store(directory).open();
  try {
    const result = await store.restore(document);
    logger.info(`恢复完成，新版本：${result.revision}。原文件已保留在 ${store.backups} 的 before-restore 文件中（如原文件存在）。`);
  } finally { await store.close(); }
}
if (require.main === module) {
  process.umask(0o077);
  const [command, argument] = process.argv.slice(2);
  let logger = console;
  (async () => {
    if (process.env.LOG_DIR) logger = await createLogger(path.resolve(__dirname, "..", process.env.LOG_DIR));
    if (command === "backup") await backup(argument || process.env.BACKUP_DEST, undefined, logger);
    else if (command === "restore") await restore(argument, logger);
    else throw new Error("用法：data.js backup <目录> | restore <备份文件>");
  })().catch((error) => { logger.error(error.message); process.exitCode = 1; });
}
module.exports = { backup, restore };
