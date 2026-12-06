# Installs and starts the silent background Dr. Gemma local bridge (127.0.0.1:8765)
# Works independently of Antigravity and survives Windows restarts.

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

$StartupDir = [Environment]::GetFolderPath("Startup")
$ShortcutPath = Join-Path $StartupDir "DrGemmaBridge.lnk"

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $PythonW
$Shortcut.Arguments = "`"$ServerPy`" --bridge"
$Shortcut.WorkingDirectory = $AppDir
$Shortcut.WindowStyle = 7
$Shortcut.Description = "Dr. Gemma Local AI Bridge (127.0.0.1:8765)"
$Shortcut.Save()

$ExistingBridge = Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe'" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -match [regex]::Escape($ServerPy) -or ($_.CommandLine -match "server\.py" -and $_.CommandLine -notmatch "--help")
}
foreach ($proc in $ExistingBridge) {
    Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Milliseconds 300

Start-Process -FilePath $PythonW -ArgumentList "`"$ServerPy`" --bridge" -WorkingDirectory $AppDir -WindowStyle Hidden

$health = $null
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 250
    try {
        $health = Invoke-RestMethod -Uri "http://127.0.0.1:8765/api/health" -TimeoutSec 2
        if ($health.ok) { break }
    } catch {}
}
if (-not ($health -and $health.ok)) {
    throw "Bridge failed to respond on http://127.0.0.1:8765/api/health"
}
Write-Output ("Startup shortcut: " + $ShortcutPath)
Write-Output ("Bridge health ok: " + $health.ok)
