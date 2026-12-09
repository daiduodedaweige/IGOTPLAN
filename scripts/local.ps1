param(
    [Parameter(Position = 0)]
    [ValidateSet('start', 'credentials', 'reset', 'backup', 'restore', 'test', 'install')]
    [string]$Action = 'start',
    [Parameter(Position = 1)]
    [string]$File,
    [switch]$Log,
    [switch]$ConfigOnly
)

$ErrorActionPreference = 'Stop'
$script:ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $script:ProjectRoot
$configPath = Join-Path $script:ProjectRoot 'deploy\windows.local.psd1'
$config = @{}
if (Test-Path -LiteralPath $configPath) { $config = Import-PowerShellDataFile -LiteralPath $configPath }
$defaults = @{ HOST = '127.0.0.1'; PORT = '8000'; DATA_DIR = 'data'; BACKUP_KEEP = '30' }
foreach ($key in @('HOST', 'PORT', 'DATA_DIR', 'BACKUP_KEEP', 'API_URL', 'BACKUP_DEST', 'LOG_DIR')) {
    if (-not [Environment]::GetEnvironmentVariable($key, 'Process')) {
        if ($config.ContainsKey($key)) { [Environment]::SetEnvironmentVariable($key, [string]$config[$key], 'Process') }
        elseif ($defaults.ContainsKey($key)) { [Environment]::SetEnvironmentVariable($key, $defaults[$key], 'Process') }
    }
}
if (-not $env:API_URL) { $env:API_URL = 'http://127.0.0.1:' + $env:PORT }
if ($Log -and -not $env:LOG_DIR) { $env:LOG_DIR = Join-Path $script:ProjectRoot 'logs' }

$script:NodeExe = $null
if ($config.ContainsKey('NODE_PATH') -and $config.NODE_PATH) {
    $script:NodeExe = [string]$config.NODE_PATH
} else {
    $pinnedVersion = (Get-Content -LiteralPath (Join-Path $script:ProjectRoot '.nvmrc') -Raw).Trim()
    $portable = Join-Path $script:ProjectRoot ('.runtime\node-v' + $pinnedVersion + '-win-x64\node.exe')
    if (Test-Path -LiteralPath $portable) { $script:NodeExe = $portable }
    else {
        $command = Get-Command node.exe -ErrorAction SilentlyContinue
        if ($command) { $script:NodeExe = $command.Source }
    }
}
if (-not $script:NodeExe -or -not (Test-Path -LiteralPath $script:NodeExe)) {
    throw 'Node.js was not found. Install Node.js >=24.22.3, or set NODE_PATH in deploy/windows.local.psd1.'
}
$nodeVersion = (& $script:NodeExe --version).TrimStart('v')
if ($LASTEXITCODE -ne 0 -or [version]$nodeVersion -lt [version]'24.22.3') { throw 'Node.js >=24.22.3 is required.' }
$env:PATH = (Split-Path -Parent $script:NodeExe) + ';' + $env:PATH
if ($ConfigOnly) { return }

switch ($Action) {
    'start' { & $script:NodeExe (Join-Path $script:ProjectRoot 'server.js') }
    'credentials' { & $script:NodeExe (Join-Path $PSScriptRoot 'credentials.js') }
    'reset' { & $script:NodeExe (Join-Path $PSScriptRoot 'credentials.js') reset }
    'backup' {
        if (-not $File) { $File = $env:BACKUP_DEST }
        if (-not $File) { throw 'Specify a backup destination, or set BACKUP_DEST in deploy/windows.local.psd1.' }
        & $script:NodeExe (Join-Path $PSScriptRoot 'data.js') backup $File
    }
    'restore' {
        if (-not $File) { throw 'Stop the service first, then specify a snapshot file.' }
        & $script:NodeExe (Join-Path $PSScriptRoot 'data.js') restore $File
    }
    'test' { & $script:NodeExe --test 'test/*.test.js' }
    'install' {
        $npmCommand = Join-Path (Split-Path -Parent $script:NodeExe) 'npm.cmd'
        & $npmCommand ci --ignore-scripts
    }
}
exit $LASTEXITCODE
