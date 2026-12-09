"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createLogger } = require("../lib/logger");

test("后台日志按大小轮换并限制保留数量", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "igotplan-logs-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const logger = await createLogger(directory, { maxBytes: 100, keep: 2 });
  for (let index = 0; index < 8; index++) logger.info(`message-${index}`);
  assert.deepEqual((await fs.readdir(directory)).sort(), ["igotplan.log", "igotplan.log.1", "igotplan.log.2"]);
  assert.match(await fs.readFile(path.join(directory, "igotplan.log"), "utf8"), /message-7/);
  assert.doesNotMatch(await fs.readFile(path.join(directory, "igotplan.log.2"), "utf8"), /message-0/);
});
