"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const exec = promisify(execFile);

// Values are passed through the environment, never interpolated into PowerShell.
const ACL_SCRIPT = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$target = $env:IGOTPLAN_ACL_PATH
$item = Get-Item -LiteralPath $target -Force
if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Links are not allowed' }
$current = [Security.Principal.WindowsIdentity]::GetCurrent().User
$trusted = @($current.Value, 'S-1-5-18', 'S-1-5-32-544') | Select-Object -Unique
if ($env:IGOTPLAN_ACL_ACTION -eq 'protect') {
  $acl = New-Object Security.AccessControl.DirectorySecurity
  $acl.SetAccessRuleProtection($true, $false)
  foreach ($identity in $trusted) {
    $sid = New-Object Security.Principal.SecurityIdentifier($identity)
    $rule = New-Object Security.AccessControl.FileSystemAccessRule($sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
    $acl.AddAccessRule($rule)
  }
  [IO.Directory]::SetAccessControl($target, $acl)
} else {
  $acl = Get-Acl -LiteralPath $target
  if ($trusted -notcontains $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value) { throw 'Untrusted file owner' }
  $rules = @($acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier]))
  if ($rules.Count -eq 0) { throw 'Missing private access rules' }
  foreach ($rule in $rules) {
    if ($rule.AccessControlType -eq 'Allow' -and $trusted -notcontains $rule.IdentityReference.Value) { throw 'File grants access to other accounts' }
  }
}
`;

async function windowsAcl(filename, action) {
  const powershell = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  try {
    await exec(powershell, ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(ACL_SCRIPT, "utf16le").toString("base64")], {
      windowsHide: true, timeout: 20000,
      env: { ...process.env, IGOTPLAN_ACL_PATH: filename, IGOTPLAN_ACL_ACTION: action },
    });
  } catch (error) {
    throw new Error(action === "protect"
      ? "无法设置 Windows 数据目录权限，请使用当前账户可管理的 NTFS 目录。"
      : "Windows 访问凭据权限不安全，请在已保护的数据目录中重置该文件的 ACL（见 README）。");
  }
}

async function protectDirectory(directory) {
  const stat = await fs.lstat(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error("私有目录不能是符号链接或普通文件");
  if (process.platform === "win32") await windowsAcl(directory, "protect");
  else await fs.chmod(directory, 0o700);
}

async function protectFile(filename) {
  if (process.platform !== "win32") await fs.chmod(filename, 0o600);
}

async function checkCredentialPermissions(filename, stat) {
  if (process.platform === "win32") await windowsAcl(filename, "check");
  else if ((stat.mode & 0o077) !== 0 || (process.getuid && stat.uid !== process.getuid())) {
    throw new Error("访问凭据必须是当前用户所有、权限为 0600 的普通文件。");
  }
}

module.exports = { protectDirectory, protectFile, checkCredentialPermissions };
