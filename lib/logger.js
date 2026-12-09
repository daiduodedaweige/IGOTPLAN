"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { protectDirectory } = require("./permissions");
const { privateDirectory } = require("./paths");

async function createLogger(directory, { maxBytes = 1024 * 1024, keep = 5 } = {}) {
  await privateDirectory(directory);
  await fs.promises.mkdir(directory, { recursive: true, mode: 0o700 });
  await protectDirectory(directory);
  const filename = path.join(directory, "igotplan.log");
  function log(level, message) {
    const line = `${new Date().toISOString()} [${level}] ${message}\n`;
    try {
      const stat = fs.existsSync(filename) ? fs.lstatSync(filename) : null;
      if (stat && (!stat.isFile() || stat.isSymbolicLink())) throw new Error("Invalid log file");
      const size = stat?.size ?? 0;
      if (size + Buffer.byteLength(line) > maxBytes) {
        fs.rmSync(`${filename}.${keep}`, { force: true });
        for (let index = keep - 1; index >= 1; index--) {
          if (fs.existsSync(`${filename}.${index}`)) fs.renameSync(`${filename}.${index}`, `${filename}.${index + 1}`);
        }
        if (fs.existsSync(filename)) fs.renameSync(filename, `${filename}.1`);
      }
      fs.appendFileSync(filename, line, { mode: 0o600 });
    } catch { console.error("本机日志写入失败，请检查日志目录。"); }
  }
  return { info: (message) => log("INFO", message), warn: (message) => log("WARN", message), error: (message) => log("ERROR", message) };
}

module.exports = { createLogger };
