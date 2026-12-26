param(
  [int]$Port = 8787,
  [switch]$Lan,
  [switch]$SkipLhm,
  [switch]$NoOpenPhone
)

$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot

function Find-Executable {
  param([string]$CommandName, [string[]]$CandidatePaths, [string]$WingetFileName)
  $cmd = Get-Command $CommandName -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  foreach ($p in $CandidatePaths) {
    if ($p -and (Test-Path $p)) { return $p }
  }
  $wingetRoot = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'
  if (Test-Path $wingetRoot) {
    $found = Get-ChildItem -Path $wingetRoot -Filter $WingetFileName -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
    if ($found) { return $found }
  }
  return $null
}

$LhmExe = Find-Executable -CommandName 'LibreHardwareMonitor' -WingetFileName 'LibreHardwareMonitor.exe' -CandidatePaths @(
  'C:\Program Files\LibreHardwareMonitor\LibreHardwareMonitor.exe',
  'C:\Program Files (x86)\LibreHardwareMonitor\LibreHardwareMonitor.exe',
  (Join-Path $env:USERPROFILE 'Downloads\LibreHardwareMonitor\LibreHardwareMonitor.exe')
)

$AdbExe = Find-Executable -CommandName 'adb' -WingetFileName 'adb.exe' -CandidatePaths @(
  (Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'),
  'C:\platform-tools\adb.exe',
  'C:\adb\adb.exe'
)

function Ensure-LhmConfig {
  param([string]$ExePath)
  $cfgPath = [System.IO.Path]::ChangeExtension($ExePath, '.config')
  $desired = @{
    'runWebServerMenuItem' = 'true'
    'startMinMenuItem'     = 'true'
    'minTrayMenuItem'      = 'true'
    'minCloseMenuItem'     = 'true'
    'listenerIp'           = '127.0.0.1'
    'listenerPort'         = '8085'
  }

  if (Test-Path $cfgPath) {
    try {
      [xml]$xml = Get-Content -Path $cfgPath -Raw
    } catch {
      return
    }
  } else {
    [xml]$xml = '<configuration><appSettings></appSettings></configuration>'
  }

  $appSettings = $xml.SelectSingleNode('/configuration/appSettings')
  if (-not $appSettings) {
    $appSettings = $xml.CreateElement('appSettings')
    $xml.DocumentElement.AppendChild($appSettings) | Out-Null
  }

  foreach ($entry in $desired.GetEnumerator()) {
    $node = $appSettings.SelectSingleNode("add[@key='$($entry.Key)']")
    if ($node) {
      $node.SetAttribute('value', $entry.Value)
    } else {
      $newNode = $xml.CreateElement('add')
      $newNode.SetAttribute('key', $entry.Key)
      $newNode.SetAttribute('value', $entry.Value)
      $appSettings.AppendChild($newNode) | Out-Null
    }
  }

  $xml.Save($cfgPath)
}

function Get-LanIp {
  $gwIp = Get-NetIPConfiguration -ErrorAction SilentlyContinue |
    Where-Object {
      $_.IPv4DefaultGateway -ne $null -and
      $_.IPv4Address -and
      $_.InterfaceAlias -notmatch 'vEthernet|WSL|Hyper-V|Bluetooth|Loopback|VirtualBox|VMware|TAP|WireGuard|ZeroTier'
    } |
    Select-Object -First 1 -ExpandProperty IPv4Address |
    Select-Object -ExpandProperty IPAddress
  if ($gwIp) { return $gwIp }
  $addr = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object {
      $_.IPAddress -notlike '127.*' -and
      $_.IPAddress -notlike '169.254.*' -and
      $_.InterfaceAlias -notmatch 'vEthernet|WSL|Hyper-V|Bluetooth|Loopback|VirtualBox|VMware|TAP|WireGuard|ZeroTier'
    } |
    Select-Object -First 1 -ExpandProperty IPAddress
  return $addr
}

if (-not $SkipLhm -and $LhmExe) {
  $lhmRunning = Get-Process -Name 'LibreHardwareMonitor' -ErrorAction SilentlyContinue
  if (-not $lhmRunning) {
    Ensure-LhmConfig -ExePath $LhmExe
    Write-Host '[mobile-sensor] Starting LibreHardwareMonitor (UAC Administrator)...' -ForegroundColor Cyan
    try {
      Start-Process -FilePath $LhmExe -Verb RunAs -WindowStyle Minimized
      Start-Sleep -Seconds 3
    } catch {
      Write-Warning 'LibreHardwareMonitor elevation canceled or failed. Falling back to hybrid LHM DLL / OS metrics.'
    }
  } else {
    Write-Host '[mobile-sensor] LibreHardwareMonitor is already running.' -ForegroundColor Green
  }
}

$bindHost = if ($Lan) { '0.0.0.0' } else { '127.0.0.1' }
$existingServer = $null
try {
  $existingServer = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/state" -TimeoutSec 2 -ErrorAction SilentlyContinue
} catch {}

if (-not $existingServer) {
  Write-Host "[mobile-sensor] Starting Node server at http://${bindHost}:$Port ..." -ForegroundColor Cyan
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = 'node'
  $psi.Arguments = "`"$ProjectRoot\src\server.mjs`""
  $psi.WorkingDirectory = $ProjectRoot
  $psi.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Minimized
  $psi.EnvironmentVariables['HOST'] = $bindHost
  $psi.EnvironmentVariables['PORT'] = "$Port"
  $psi.UseShellExecute = $false
  [System.Diagnostics.Process]::Start($psi) | Out-Null

  for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Milliseconds 400
    try {
      $probe = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/metrics" -TimeoutSec 2
      if ($probe) { break }
    } catch {}
  }
} else {
  Write-Host "[mobile-sensor] Server already running on port $Port." -ForegroundColor Green
}

$targetUrl = "http://127.0.0.1:$Port/"
if ($Lan) {
  $lanIp = Get-LanIp
  if ($lanIp) {
    $targetUrl = "http://${lanIp}:$Port/"
    Write-Host "[mobile-sensor] Wi-Fi LAN mode active: $targetUrl" -ForegroundColor Cyan
  } else {
    Write-Warning "[mobile-sensor] LAN IP not detected; falling back to $targetUrl."
  }
}

if ($AdbExe -and -not $NoOpenPhone) {
  $devs = & $AdbExe devices
  if ($devs -match '\bdevice\b') {
    & $AdbExe reverse "tcp:$Port" "tcp:$Port" | Out-Null
    & $AdbExe shell am start -a android.intent.action.VIEW -d $targetUrl | Out-Null
    Write-Host "[mobile-sensor] Opened dashboard on Android device: $targetUrl" -ForegroundColor Green
  } else {
    Write-Warning '[mobile-sensor] No ADB device detected. Connect USB or open the URL manually on the phone.'
  }
}

Write-Host "[mobile-sensor] PC Preview: http://127.0.0.1:$Port/" -ForegroundColor Yellow
