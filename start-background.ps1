param([switch]$PrepareOnly)

$ErrorActionPreference = 'Stop'
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent()
$taskName = 'Zhishi WeChat Workbench'
$python = $null
foreach ($candidate in (Get-Command python.exe -CommandType Application -All -ErrorAction SilentlyContinue)) {
    $candidatePath = $candidate.Source
    if ($candidatePath -match '\\Microsoft\\WindowsApps\\python\.exe$') {
        continue
    }
    $candidateWindowless = Join-Path (Split-Path -Parent $candidatePath) 'pythonw.exe'
    if (-not (Test-Path -LiteralPath $candidateWindowless -PathType Leaf)) {
        continue
    }
    & $candidatePath -c 'import sys; raise SystemExit(sys.version_info < (3, 11))'
    if ($LASTEXITCODE -eq 0) {
        $python = $candidatePath
        $pythonw = $candidateWindowless
        break
    }
}
if (-not $python) {
    throw 'Install Python 3.11 or newer with pythonw.exe and add its directory to PATH.'
}

& (Join-Path $PSScriptRoot 'scripts\prepare-wechat.ps1') -Python $python
if ($PrepareOnly) {
    return
}

# Use the account that owns the existing WeChat profiles.
foreach ($profileName in '.openclaw-zhishi-pilot', '.openclaw-zhishi-employee2') {
    $profilePath = Join-Path $env:USERPROFILE $profileName
    try {
        [void][System.IO.Directory]::CreateDirectory($profilePath)
        $lock = Join-Path $profilePath 'zhishi-gateway-start.lock'
        $stream = [System.IO.File]::Open($lock, 'OpenOrCreate', 'ReadWrite', 'ReadWrite')
        $stream.Dispose()
    } catch {
        throw 'Open this script in PowerShell under the Windows account that saved the Zhishi WeChat authorizations.'
    }
}

$app = Join-Path $PSScriptRoot 'app.py'
& $python -X utf8 $app --help | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw 'Zhishi could not load. See the Python error above.'
}
$action = New-ScheduledTaskAction -Execute $pythonw -Argument ('-X utf8 "{0}"' -f $app) -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $identity.Name
$principal = New-ScheduledTaskPrincipal -UserId $identity.Name -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
    -RestartCount 10 -RestartInterval (New-TimeSpan -Minutes 1)
$existingTask = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($existingTask.State -eq 'Running' -and $existingTask.Actions.WorkingDirectory -ne $PSScriptRoot) {
    throw 'Stop the running Zhishi scheduled task from the previous project folder, then rerun this script.'
}
$task = Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal `
    -Settings $settings -Description 'Run the local Zhishi workbench and restore authorized WeChat channels.' -Force
if ($task.State -ne 'Running') {
    Start-ScheduledTask -TaskName $taskName
}
Write-Host 'Zhishi background startup is enabled. Status: http://127.0.0.1:8765/accounts'
