import { execFile, spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/**
 * Locates `LibreHardwareMonitor.exe` on Windows across PATH, Program Files, Downloads, and WinGet.
 * @returns {Promise<string | null>}
 */
export async function resolveLhmExePath() {
  if (process.platform !== 'win32') return null;

  try {
    const { stdout } = await execFileAsync('where.exe', ['LibreHardwareMonitor'], {
      timeout: 2000,
      windowsHide: true
    });
    const first = stdout.trim().split(/\r?\n/)[0]?.trim();
    if (first && existsSync(first)) {
      return first;
    }
  } catch {
    // Continue to candidate locations
  }

  const candidates = [
    'C:\\Program Files\\LibreHardwareMonitor\\LibreHardwareMonitor.exe',
    'C:\\Program Files (x86)\\LibreHardwareMonitor\\LibreHardwareMonitor.exe',
    path.join(process.env.USERPROFILE || '', 'Downloads', 'LibreHardwareMonitor', 'LibreHardwareMonitor.exe')
  ];
  for (const c of candidates) {
    if (c && existsSync(c)) return c;
  }

  const wingetRoot = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages');
  if (wingetRoot && existsSync(wingetRoot)) {
    try {
      const ps = `Get-ChildItem -Path '${wingetRoot.replace(/'/g, "''")}' -Filter 'LibreHardwareMonitor.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName`;
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', ps],
        { timeout: 3500, windowsHide: true }
      );
      const found = stdout.trim().split(/\r?\n/)[0]?.trim();
      if (found && existsSync(found)) return found;
    } catch {
      // Ignore search error
    }
  }

  return null;
}

/**
 * Ensures `LibreHardwareMonitor.config` enables the embedded HTTP JSON server on `127.0.0.1:8085`.
 * @param {string} exePath
 */
export function ensureLhmConfig(exePath) {
  try {
    const cfgPath = exePath.replace(/\.exe$/i, '.config');
    const desired = {
      runWebServerMenuItem: 'true',
      startMinMenuItem: 'true',
      minTrayMenuItem: 'true',
      minCloseMenuItem: 'true',
      listenerIp: '127.0.0.1',
      listenerPort: '8085'
    };

    let xml = existsSync(cfgPath)
      ? readFileSync(cfgPath, 'utf8')
      : '<?xml version="1.0" encoding="utf-8"?>\n<configuration>\n  <appSettings>\n  </appSettings>\n</configuration>';

    if (!/<appSettings>/i.test(xml)) {
      xml = xml.replace(/<\/configuration>/i, '  <appSettings>\n  </appSettings>\n</configuration>');
    }

    for (const [key, value] of Object.entries(desired)) {
      const keyRegex = new RegExp(`(<add\\s+key="${key}"\\s+value=")[^"]*(")`, 'i');
      if (keyRegex.test(xml)) {
        xml = xml.replace(keyRegex, `$1${value}$2`);
      } else {
        xml = xml.replace(/<\/appSettings>/i, `    <add key="${key}" value="${value}" />\n  </appSettings>`);
      }
    }

    writeFileSync(cfgPath, xml, 'utf8');
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks whether the current Node process is running with Windows Administrator privileges.
 * @returns {Promise<boolean>}
 */
export async function checkWindowsAdmin() {
  if (process.platform !== 'win32') return true;
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)'
      ],
      { timeout: 2500, windowsHide: true }
    );
    return /^true$/i.test(stdout.trim());
  } catch {
    return false;
  }
}

/**
 * Prompts Windows UAC (`-Verb RunAs`) to launch LibreHardwareMonitor with Administrator privileges
 * and waits up to 7 seconds for `http://127.0.0.1:8085/data.json` to come online.
 * @param {{ lhmUrl?: string, fetchImpl?: typeof fetch }} [options]
 */
export async function launchElevatedLhm(options = {}) {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Elevação do LibreHardwareMonitor aplica-se apenas ao Windows.' };
  }
  const lhmUrl = options.lhmUrl || 'http://127.0.0.1:8085/data.json';
  const fetchImpl = options.fetchImpl || globalThis.fetch;

  const exePath = await resolveLhmExePath();
  if (!exePath) {
    return {
      ok: false,
      error: 'LibreHardwareMonitor.exe não encontrado. Instale com: winget install LibreHardwareMonitor.LibreHardwareMonitor'
    };
  }

  ensureLhmConfig(exePath);

  try {
    const escaped = exePath.replace(/'/g, "''");
    const ps = `Start-Process -FilePath '${escaped}' -Verb RunAs -WindowStyle Minimized`;
    await execFileAsync('powershell.exe', ['-NoProfile', '-Command', ps], {
      timeout: 20000,
      windowsHide: true
    });
  } catch (err) {
    return {
      ok: false,
      error: 'Elevação UAC cancelada ou recusada no Windows.',
      detail: err?.message || ''
    };
  }

  for (let i = 0; i < 14; i++) {
    await new Promise((r) => setTimeout(r, 500));
    try {
      const res = await fetchImpl(lhmUrl);
      if (res.ok) {
        return { ok: true, connected: true };
      }
    } catch {
      // Wait for LHM HTTP listener startup
    }
  }

  return {
    ok: true,
    connected: false,
    note: 'LibreHardwareMonitor iniciado. No menu dele, verifique Options -> Remote Web Server -> Run (porta 8085).'
  };
}

/**
 * Persistent background PowerShell worker that loads `LibreHardwareMonitorLib.dll` directly in-memory
 * and emits LHM-compatible `/data.json` trees every ~1.2s without spawning a new process per poll.
 * Works WITHOUT Admin (exposing all CPU thread loads, GPU fan RPM/VRAM clocks/power, RAM, and Network Mbps)
 * and WITH Admin (exposing full CPU Tctl/Tdie temps, Vcore, Package W, Motherboard SuperIO temps/fans, NVMe SMART).
 */
export function createLhmDllBridge() {
  let child = null;
  let latestTree = null;
  let latestAt = 0;
  let isElevated = false;
  let dllAvailable = false;
  let starting = false;
  let stopped = false;

  async function ensureStarted() {
    if (process.platform !== 'win32' || stopped || child || starting) return;
    starting = true;
    try {
      const exePath = await resolveLhmExePath();
      if (!exePath) return;
      const dllPath = path.join(path.dirname(exePath), 'LibreHardwareMonitorLib.dll');
      if (!existsSync(dllPath)) return;
      dllAvailable = true;

      const script = `
$OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
Add-Type -Path '${dllPath.replace(/'/g, "''")}'
$comp = New-Object LibreHardwareMonitor.Hardware.Computer
$comp.IsCpuEnabled = $true
$comp.IsGpuEnabled = $true
$comp.IsMemoryEnabled = $true
$comp.IsMotherboardEnabled = $true
$comp.IsStorageEnabled = $true
$comp.IsNetworkEnabled = $true
$comp.IsControllerEnabled = $true
$comp.Open()

function Map-HwKind([string]$t) {
  switch ($t) {
    'Cpu' { return 'images_icon/cpu.png' }
    'GpuNvidia' { return 'images_icon/nvidia.png' }
    'GpuAmd' { return 'images_icon/ati.png' }
    'GpuIntel' { return 'images_icon/intel.png' }
    'Memory' { return 'images_icon/ram.png' }
    'Storage' { return 'images_icon/hdd.png' }
    'Network' { return 'images_icon/nic.png' }
    'Motherboard' { return 'images_icon/mainboard.png' }
    'SuperIO' { return 'images_icon/chip.png' }
    default { return 'images_icon/chip.png' }
  }
}

function Format-Unit([string]$st, $v) {
  if ($null -eq $v) { return '' }
  $num = [double]$v
  if ([double]::IsNaN($num) -or [double]::IsInfinity($num)) { return '' }
  if ($st -eq 'Throughput') { return "$num B/s" }
  return [string]::Format([System.Globalization.CultureInfo]::InvariantCulture, '{0:0.###}', $num)
}

function Build-Node($hw) {
  $hw.Update()
  $sensors = New-Object System.Collections.ArrayList
  foreach ($s in $hw.Sensors) {
    if ($null -ne $s.Value) {
      $valNum = [double]$s.Value
      # When un-elevated, PawnIO returns exact 0 for locked CPU Temperature/Package Power sensors; omit bogus 0C
      if (-not $isAdmin -and $hw.HardwareType -eq 'Cpu' -and ($s.SensorType -eq 'Temperature' -or $s.SensorType -eq 'Power') -and $valNum -eq 0) {
        continue
      }
      $formatted = Format-Unit ([string]$s.SensorType) $valNum
      if ($formatted -ne '') {
        [void]$sensors.Add(@{
          SensorId = [string]$s.Identifier
          Text = [string]$s.Name
          Type = [string]$s.SensorType
          Value = $formatted
          RawValue = $valNum
          Max = if ($null -ne $s.Max) { [double]$s.Max } else { $null }
          RawMax = if ($null -ne $s.Max) { [double]$s.Max } else { $null }
        })
      }
    }
  }
  foreach ($sub in $hw.SubHardware) {
    $sub.Update()
    foreach ($s in $sub.Sensors) {
      if ($null -ne $s.Value) {
        $valNum = [double]$s.Value
        $formatted = Format-Unit ([string]$s.SensorType) $valNum
        if ($formatted -ne '') {
          [void]$sensors.Add(@{
            SensorId = [string]$s.Identifier
            Text = [string]$s.Name
            Type = [string]$s.SensorType
            Value = $formatted
            RawValue = $valNum
            Max = if ($null -ne $s.Max) { [double]$s.Max } else { $null }
            RawMax = if ($null -ne $s.Max) { [double]$s.Max } else { $null }
          })
        }
      }
    }
  }
  return @{
    Text = [string]$hw.Name
    HardwareId = [string]$hw.Identifier
    ImageURL = Map-HwKind ([string]$hw.HardwareType)
    Children = $sensors
  }
}

while ($true) {
  $hwList = New-Object System.Collections.ArrayList
  foreach ($hw in $comp.Hardware) {
    [void]$hwList.Add((Build-Node $hw))
  }
  $payload = @{
    isAdmin = $isAdmin
    tree = @{
      Text = 'Sensor'
      Children = @(
        @{
          Text = $env:COMPUTERNAME
          Children = $hwList
        }
      )
    }
  }
  [Console]::Out.WriteLine(($payload | ConvertTo-Json -Depth 7 -Compress))
  [Console]::Out.Flush()
  Start-Sleep -Milliseconds 1100
}
`;

      const proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', script],
        { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }
      );
      child = proc;

      let buf = '';
      proc.stdout.setEncoding('utf8');
      proc.stdout.on('data', (chunk) => {
        buf += chunk;
        let nl;
        while ((nl = buf.indexOf('\n')) !== -1) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line.startsWith('{')) continue;
          try {
            const parsed = JSON.parse(line);
            if (parsed && parsed.tree) {
              latestTree = parsed.tree;
              isElevated = Boolean(parsed.isAdmin);
              latestAt = Date.now();
            }
          } catch {
            // Ignore malformed chunk
          }
        }
      });

      proc.on('exit', () => {
        child = null;
      });
    } finally {
      starting = false;
    }
  }

  function getSnapshot() {
    ensureStarted();
    if (latestTree && Date.now() - latestAt < 8000) {
      return { tree: latestTree, isElevated, dllAvailable };
    }
    return { tree: null, isElevated, dllAvailable };
  }

  function stop() {
    stopped = true;
    if (child) {
      try {
        child.kill();
      } catch {
        // Ignore kill race
      }
      child = null;
    }
  }

  return { getSnapshot, ensureStarted, stop };
}
