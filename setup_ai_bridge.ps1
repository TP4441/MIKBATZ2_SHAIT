# Installs and starts the silent background Dr. Gemma local bridge (127.0.0.1:8765)
# Uses Windows Task Scheduler so it runs outside any terminal/Antigravity job object
# and starts automatically on Windows logon.

$ErrorActionPreference = "Stop"

$AppDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ServerPy = Join-Path $AppDir "server.py"
if (-not (Test-Path $ServerPy)) {
    throw "server.py not found at $ServerPy"
}

$PythonExe = (Get-Command python -ErrorAction Stop).Source
$PythonW = Join-Path (Split-Path -Parent $PythonExe) "pythonw.exe"
if (-not (Test-Path $PythonW)) {
    $PythonW = $PythonExe
}

# Clean up any legacy Startup shortcut if present to avoid duplicate launches
$StartupDir = [Environment]::GetFolderPath("Startup")
$LegacyShortcut = Join-Path $StartupDir "DrGemmaBridge.lnk"
if (Test-Path $LegacyShortcut) {
    Remove-Item $LegacyShortcut -Force -ErrorAction SilentlyContinue
}

# Stop any existing server.py processes so the latest server.py --bridge is active
$ExistingBridge = Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe'" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -match [regex]::Escape($ServerPy) -or ($_.CommandLine -match "server\.py" -and $_.CommandLine -notmatch "--help")
}
foreach ($proc in $ExistingBridge) {
    Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Milliseconds 300

$TaskName = "DrGemmaBridge"
$Action = New-ScheduledTaskAction -Execute $PythonW -Argument "`"$ServerPy`" --bridge" -WorkingDirectory $AppDir
$Trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Days 0) -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)

Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Settings $Settings -Description "Dr. Gemma Local AI Bridge (127.0.0.1:8765)" -Force | Out-Null
Start-ScheduledTask -TaskName $TaskName

$health = $null
for ($i = 0; $i -lt 24; $i++) {
    Start-Sleep -Milliseconds 250
    try {
        $health = Invoke-RestMethod -Uri "http://127.0.0.1:8765/api/health" -TimeoutSec 2
        if ($health.ok) { break }
    } catch {}
}
if (-not ($health -and $health.ok)) {
    throw "Bridge failed to respond on http://127.0.0.1:8765/api/health"
}

Write-Output ("Scheduled task registered and started: " + $TaskName)
Write-Output ("Bridge health ok: " + $health.ok)
