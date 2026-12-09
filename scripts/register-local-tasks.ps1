[CmdletBinding(SupportsShouldProcess = $true)]
param([switch]$WithBackup, [datetime]$BackupAt = '18:00')

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local.ps1') -ConfigOnly
if ($WithBackup -and -not $env:BACKUP_DEST) { throw 'Set BACKUP_DEST in deploy/windows.local.psd1 before registering the backup task.' }
$identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$entry = Join-Path $PSScriptRoot 'local.ps1'
$taskAction = New-ScheduledTaskAction -Execute $powershell -Argument ('-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $entry + '" start -Log') -WorkingDirectory $script:ProjectRoot
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $identity
if ($PSCmdlet.ShouldProcess('IGOTPLAN', 'Register current-user logon task')) {
    Register-ScheduledTask -TaskName 'IGOTPLAN' -Action $taskAction -Trigger $trigger -Settings $settings -Principal $principal -Description 'I GOT PLAN local board' -Force | Out-Null
}
if ($WithBackup) {
    $taskAction = New-ScheduledTaskAction -Execute $powershell -Argument ('-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $entry + '" backup -Log') -WorkingDirectory $script:ProjectRoot
    $trigger = New-ScheduledTaskTrigger -Daily -At $BackupAt
    if ($PSCmdlet.ShouldProcess('IGOTPLAN-Backup', 'Register current-user backup task')) {
        Register-ScheduledTask -TaskName 'IGOTPLAN-Backup' -Action $taskAction -Trigger $trigger -Settings $settings -Principal $principal -Description 'I GOT PLAN independent snapshot' -Force | Out-Null
    }
}
if (-not $WhatIfPreference) { Write-Output 'Registered IGOTPLAN tasks for the current user. Start with: Start-ScheduledTask -TaskName IGOTPLAN' }
