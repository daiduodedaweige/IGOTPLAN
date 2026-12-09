"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { inside } = require("../lib/paths");

test("Windows 路径边界包含盘符、大小写、中文、空格及跨盘", () => {
  const win = path.win32;
  for (const filename of ["C:\\IGOTPLAN\\data", "c:\\igotplan\\data\\任务 记录.json", "C:\\IGOTPLAN\\data\\子目录\\..\\state.json"]) {
    assert.equal(inside(filename, "C:\\IGOTPLAN\\data", win), true, filename);
  }
  for (const filename of ["C:\\IGOTPLAN\\database\\state.json", "C:\\IGOTPLAN\\data\\..\\assets", "D:\\IGOTPLAN\\data", "C:\\IGOTPLAN"]) {
    assert.equal(inside(filename, "C:\\IGOTPLAN\\data", win), false, filename);
  }
});

test("POSIX 路径区分大小写并检查目录边界", () => {
  assert.equal(inside("/app/data/state.json", "/app/data", path.posix), true);
  assert.equal(inside("/app/DATA/state.json", "/app/data", path.posix), false);
  assert.equal(inside("/app/database", "/app/data", path.posix), false);
  assert.equal(inside("/app/data/../assets", "/app/data", path.posix), false);
});
