"use strict";
const path = require("node:path");
const fs = require("node:fs/promises");

// path.relative also handles Windows drive letters and case-insensitive paths.
function inside(filename, directory, paths = path) {
  const relative = paths.relative(directory, filename);
  return relative === "" || (relative !== ".." && !relative.startsWith(".." + paths.sep) && !paths.isAbsolute(relative));
}

async function realPathForCreate(filename) {
  try { return await fs.realpath(filename); }
  catch (error) {
    if (error.code !== "ENOENT" || path.dirname(filename) === filename) throw error;
    return path.join(await realPathForCreate(path.dirname(filename)), path.basename(filename));
  }
}

async function privateDirectory(filename, root = path.resolve(__dirname, "..")) {
  const directory = path.resolve(root, filename);
  const [actualRoot, assets, actualDirectory] = await Promise.all([
    fs.realpath(root), fs.realpath(path.join(root, "assets")), realPathForCreate(directory),
  ]);
  if (inside(root, directory) || inside(directory, path.join(root, "assets")) || inside(actualRoot, actualDirectory) || inside(actualDirectory, assets)) {
    throw new Error("私有目录不能是项目根目录、上级目录或公开静态资源目录");
  }
  return directory;
}

module.exports = { inside, privateDirectory };
