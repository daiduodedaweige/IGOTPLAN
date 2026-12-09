"use strict";
const fs = require("node:fs/promises");

async function symlinkOrSkip(t, target, link, type) {
  try { await fs.symlink(target, link, type); return true; }
  catch (error) {
    if (process.platform !== "win32" || !["EPERM", "EACCES", "ENOTSUP"].includes(error.code)) throw error;
    t.skip("当前 Windows 账户未获得创建符号链接的权限");
    return false;
  }
}

module.exports = { symlinkOrSkip };
