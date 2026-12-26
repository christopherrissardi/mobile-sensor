import os from 'node:os';
import { execFile } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { resolveBrand, getBrandBySlug } from './brand-resolver.mjs';

const execFileAsync = promisify(execFile);

function round1(v) {
  return v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 10) / 10;
}

async function safeRead(filePath) {
  try {
    return (await readFile(filePath, 'utf8')).trim();
  } catch {
    return null;
  }
}

const NOISE_PNP_PATTERNS =
  /^(hid-compliant\s+(system\s+controller|vendor-defined|consumer\s+control|device)|controlador\s+de\s+sistema\s+compat[ií]vel\s+com\s+hid|dispositivo\s+(definido\s+pelo\s+fornecedor|de\s+controle\s+do\s+sistema|compat[ií]vel\s+com\s+hid)|usb\s+(input\s+device|composite\s+device|root\s+hub|generic\s+parent)|dispositivo\s+de\s+entrada\s+usb|hub\s+raiz\s+usb|generic\s+usb\s+hub|standard\s+usb|controlador\s+host\s+usb|enumerador\s+bluetooth|microsoft\s+bluetooth\s+(enumerator|le\s+enumerator)|bluetooth\s+device\s+\(rfcomm|wan\s+miniport|microsoft\s+(kernel|gs\s+wavetable|rras|wi-fi\s+direct\s+virtual)|motherboard\s+resources|programmable\s+interrupt|system\s+timer|high\s+precision\s+event|pci\s+(express\s+root|standard)|acpi\s+|volume\s+manager|generic\s+software\s+device)/i;

/**
 * Collects rich Hardware Specifications & Peripherals on Windows via a single batched PowerShell query.
 */
async function collectWindowsSpecs() {
  const psScript = `
$OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

$os = Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, OSArchitecture, LastBootUpTime
$cs = Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer, Model
$bb = Get-CimInstance Win32_BaseBoard | Select-Object Manufacturer, Product, Version
$bios = Get-CimInstance Win32_BIOS | Select-Object Manufacturer, SMBIOSBIOSVersion
$cpus = @(Get-CimInstance Win32_Processor | Select-Object Name, Manufacturer, NumberOfCores, NumberOfLogicalProcessors, MaxClockSpeed, CurrentClockSpeed, L2CacheSize, L3CacheSize, SocketDesignation)
$rams = @(Get-CimInstance Win32_PhysicalMemory | Select-Object BankLabel, DeviceLocator, Manufacturer, PartNumber, Speed, ConfiguredClockSpeed, Capacity)
$gpus = @(Get-CimInstance Win32_VideoController | Select-Object Name, AdapterCompatibility, DriverVersion, AdapterRAM, CurrentHorizontalResolution, CurrentVerticalResolution, CurrentRefreshRate, PNPDeviceID, VideoModeDescription)
$gpuVramMap = @{}
foreach ($rk in @(Get-ChildItem -LiteralPath 'HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}' -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -match '^\d{4}$' })) {
  $p = Get-ItemProperty -LiteralPath $rk.PSPath -ErrorAction SilentlyContinue
  if ($p -and $p.'DriverDesc' -and $null -ne $p.'HardwareInformation.qwMemorySize') {
    $val = $p.'HardwareInformation.qwMemorySize'
    if ($val -is [byte[]] -and $val.Length -ge 8) {
      $gpuVramMap[[string]$p.'DriverDesc'] = [BitConverter]::ToInt64($val, 0)
    } else {
      $gpuVramMap[[string]$p.'DriverDesc'] = [int64]$val
    }
  }
}
if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) {
  foreach ($line in @(& nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits 2>$null)) {
    $parts = $line -split ','
    if ($parts.Count -ge 2) {
      $gName = $parts[0].Trim()
      $mb = [int64]($parts[1].Trim())
      if ($mb -gt 0) { $gpuVramMap[$gName] = $mb * 1024L * 1024L }
    }
  }
}
$disks = @(Get-PhysicalDisk | Select-Object FriendlyName, Manufacturer, Model, MediaType, BusType, HealthStatus, Size, FirmwareVersion)
if ($disks.Count -eq 0) {
  $disks = @(Get-CimInstance Win32_DiskDrive | Select-Object @{n='FriendlyName';e={$_.Model}}, Manufacturer, Model, MediaType, @{n='BusType';e={$_.InterfaceType}}, @{n='HealthStatus';e={$_.Status}}, Size, FirmwareVersion)
}
$nics = @(Get-NetAdapter | Where-Object { $_.InterfaceDescription -notmatch 'Hyper-V|WSL|Loopback|VirtualBox|VMware|WAN Miniport' } | Select-Object Name, InterfaceDescription, Status, LinkSpeed, MacAddress, PnPDeviceID)

$monitors = New-Object System.Collections.ArrayList
foreach ($m in @(Get-CimInstance -Namespace root\\wmi -ClassName WmiMonitorID)) {
  $mfg = (($m.ManufacturerName | Where-Object { $_ -gt 0 } | ForEach-Object { [char]$_ }) -join '').Trim()
  $ufn = (($m.UserFriendlyName | Where-Object { $_ -gt 0 } | ForEach-Object { [char]$_ }) -join '').Trim()
  $ser = (($m.SerialNumberID | Where-Object { $_ -gt 0 } | ForEach-Object { [char]$_ }) -join '').Trim()
  [void]$monitors.Add(@{
    edidCode = $mfg
    name = if ($ufn) { $ufn } else { "Display $mfg" }
    instanceId = [string]$m.InstanceName
    year = $m.YearOfManufacture
    serial = $ser
  })
}

$pnp = @(Get-CimInstance Win32_PnPEntity | Where-Object {
  $_.Status -eq 'OK' -and $_.PNPClass -in @('Mouse','Keyboard','HIDClass','AudioEndpoint','MEDIA','Bluetooth','Camera','Image','USBDevice','Ports')
} | Select-Object PNPClass, Name, Manufacturer, DeviceID)

@{
  os = $os
  system = $cs
  board = $bb
  bios = $bios
  cpus = $cpus
  rams = $rams
  gpus = $gpus
  gpuVramMap = $gpuVramMap
  disks = $disks
  nics = $nics
  monitors = $monitors
  pnp = $pnp
} | ConvertTo-Json -Depth 5 -Compress
`;

  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', psScript],
    { timeout: 9000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }
  );

  const raw = JSON.parse(stdout.trim());

  const osCaption = String(raw.os?.Caption || 'Microsoft Windows').trim();
  const hostInfo = {
    hostname: os.hostname(),
    platform: 'win32',
    osName: osCaption,
    osVersion: String(raw.os?.Version || os.release()),
    arch: String(raw.os?.OSArchitecture || os.arch()),
    uptimeHours: round1(os.uptime() / 3600),
    systemModel: [raw.system?.Manufacturer, raw.system?.Model]
      .filter((x) => x && !/system manufacturer|system product name|to be filled/i.test(String(x)))
      .join(' ')
      .trim() || null,
    brand: resolveBrand({ name: osCaption, manufacturer: 'Microsoft' })
  };

  const cpus = (Array.isArray(raw.cpus) ? raw.cpus : []).map((c) => {
    const name = String(c.Name || os.cpus()[0]?.model || 'Processor').trim();
    return {
      name,
      manufacturer: String(c.Manufacturer || '').trim(),
      cores: Number(c.NumberOfCores) || null,
      threads: Number(c.NumberOfLogicalProcessors) || os.cpus().length || null,
      maxClockMhz: Number(c.MaxClockSpeed) || null,
      currentClockMhz: Number(c.CurrentClockSpeed) || null,
      l3CacheMb: c.L3CacheSize ? round1(Number(c.L3CacheSize) / 1024) : null,
      socket: String(c.SocketDesignation || '').trim() || null,
      brand: resolveBrand({ name, manufacturer: c.Manufacturer })
    };
  });

  const boardMfg = String(raw.board?.Manufacturer || '').trim();
  const boardProd = String(raw.board?.Product || '').trim();
  const motherboard = {
    manufacturer: boardMfg || null,
    model: boardProd || 'Mainboard',
    version: String(raw.board?.Version || '').trim() || null,
    biosVendor: String(raw.bios?.Manufacturer || '').trim() || null,
    biosVersion: String(raw.bios?.SMBIOSBIOSVersion || '').trim() || null,
    brand: resolveBrand({ name: `${boardMfg} ${boardProd}`, manufacturer: boardMfg })
  };

  const memoryModules = (Array.isArray(raw.rams) ? raw.rams : []).map((m, idx) => {
    const capGb = m.Capacity ? round1(Number(m.Capacity) / (1024 ** 3)) : null;
    const speedMhz = Number(m.ConfiguredClockSpeed || m.Speed) || null;
    const mfg = String(m.Manufacturer || '').replace(/^Unknown$/i, '').trim();
    const part = String(m.PartNumber || '').trim();
    const bank = String(m.BankLabel || '').trim();
    const loc = String(m.DeviceLocator || '').trim();
    const chMatch = bank.match(/CHANNEL\s*([A-D0-9]+)/i);
    const slot = chMatch && loc
      ? `Ch ${chMatch[1].toUpperCase()} · ${loc}`
      : (loc || bank || `DIMM ${idx + 1}`);
    return {
      slot,
      capacityGb: capGb,
      speedMhz,
      manufacturer: mfg || null,
      partNumber: part || null,
      brand: resolveBrand({ name: `${mfg} ${part}`.trim(), manufacturer: mfg })
    };
  });

  const vramLookup = raw.gpuVramMap && typeof raw.gpuVramMap === 'object' ? raw.gpuVramMap : {};
  const gpus = (Array.isArray(raw.gpus) ? raw.gpus : [])
    .filter((g) => g.Name && !/microsoft basic display/i.test(String(g.Name)))
    .map((g) => {
      const name = String(g.Name).trim();
      const trueBytes = Number(vramLookup[name]) || Number(g.AdapterRAM) || 0;
      const vramGb = trueBytes > 0 ? round1(trueBytes / (1024 ** 3)) : null;
      const res = g.CurrentHorizontalResolution && g.CurrentVerticalResolution
        ? `${g.CurrentHorizontalResolution}×${g.CurrentVerticalResolution}`
        : null;
      const hz = g.CurrentRefreshRate ? `${g.CurrentRefreshRate} Hz` : null;
      return {
        name,
        vendor: String(g.AdapterCompatibility || '').trim() || null,
        vramGb,
        driverVersion: String(g.DriverVersion || '').trim() || null,
        activeMode: [res, hz].filter(Boolean).join(' @ ') || null,
        deviceId: String(g.PNPDeviceID || ''),
        brand: resolveBrand({ name, manufacturer: g.AdapterCompatibility, deviceId: g.PNPDeviceID })
      };
    });

  const storage = (Array.isArray(raw.disks) ? raw.disks : []).map((d) => {
    const name = String(d.FriendlyName || d.Model || 'Disk').trim();
    const sizeGb = d.Size ? round1(Number(d.Size) / (1024 ** 3)) : null;
    return {
      name,
      mediaType: String(d.MediaType || '').replace(/^Unspecified$/i, '').trim() || null,
      busType: String(d.BusType || '').trim() || null,
      sizeGb,
      health: String(d.HealthStatus || '').trim() || null,
      firmware: String(d.FirmwareVersion || '').trim() || null,
      brand: resolveBrand({ name, manufacturer: d.Manufacturer })
    };
  });

  // Peripherals grouping & smart deduplication
  const monitors = (Array.isArray(raw.monitors) ? raw.monitors : []).map((m) => {
    const inst = String(m.instanceId || '');
    const brand = resolveBrand({
      name: m.name,
      deviceId: inst.startsWith('DISPLAY\\') ? inst : `DISPLAY\\${m.edidCode || ''}0000`
    });
    const cleanName = brand && m.name && !m.name.toLowerCase().startsWith(brand.name.toLowerCase())
      ? `${brand.name} ${m.name}`
      : (m.name || 'Monitor');
    return {
      category: 'monitor',
      name: cleanName,
      detail: [m.edidCode ? `EDID ${m.edidCode}` : null, m.year ? `${m.year}` : null].filter(Boolean).join(' · ') || 'Display Conectado',
      brand
    };
  });

  const inputMap = new Map();
  const audioMap = new Map();
  const otherUsbMap = new Map();

  for (const item of Array.isArray(raw.pnp) ? raw.pnp : []) {
    const cls = String(item.PNPClass || '');
    const name = String(item.Name || '').trim();
    const mfg = String(item.Manufacturer || '').trim();
    const devId = String(item.DeviceID || '').trim();
    if (!name || NOISE_PNP_PATTERNS.test(name)) continue;

    const brand = resolveBrand({ name, manufacturer: mfg, deviceId: devId });
    const vidPidMatch = devId.match(/VID_([0-9A-F]{4})&PID_([0-9A-F]{4})/i);
    const hwKey = vidPidMatch ? `${vidPidMatch[1]}:${vidPidMatch[2]}`.toLowerCase() : name.toLowerCase();

    if (cls === 'AudioEndpoint' || cls === 'MEDIA') {
      if (/microsoft\s+streaming|wave\s+speaker|hands-free\s+ag/i.test(name)) continue;
      const key = name.toLowerCase();
      if (!audioMap.has(key)) {
        audioMap.set(key, {
          category: 'audio',
          name,
          detail: cls === 'AudioEndpoint' ? 'Endpoint de Áudio Ativo' : 'Controlador de Áudio / DAC',
          brand
        });
      }
      continue;
    }

    if (cls === 'Camera' || cls === 'Image') {
      if (!otherUsbMap.has(hwKey)) {
        otherUsbMap.set(hwKey, {
          category: 'camera',
          name,
          detail: 'Câmera / Captura de Vídeo',
          brand
        });
      }
      continue;
    }

    if (cls === 'Mouse' || cls === 'Keyboard' || cls === 'HIDClass') {
      // Skip generic HID keyboard/mouse duplicates unless they carry a real brand or no specific item exists for that VID:PID
      const isGenericName = /^(hid\s+keyboard\s+device|hid-compliant\s+mouse|teclado\s+padr[aã]o|mouse\s+compat[ií]vel\s+com\s+hid|ps\/2\s+)/i.test(name);
      if (cls === 'HIDClass' && isGenericName && !brand) continue;

      const subType =
        /mouse|viper|deathadder|basilisk|g\s*pro|superlight|mamba|naga|pulsefire|harpoon|scimitar|rival|aerox|glorious\s*model/i.test(name) || cls === 'Mouse'
          ? 'Mouse'
          : (/keyboard|teclado|huntsman|blackwidow|ornata|cynosa|alloy|k\d{2,3}|g\d{3}|keychron|wooting|apex/i.test(name) || cls === 'Keyboard'
              ? 'Teclado'
              : (/controller|gamepad|xbox|dualsense|dualshock|joystick|8bitdo/i.test(name)
                  ? 'Controle / Gamepad'
                  : 'Periférico HID'));

      if (isGenericName && !brand && inputMap.has(hwKey)) continue;

      const displayName = isGenericName && brand
        ? `${brand.name} ${subType} (${vidPidMatch ? vidPidMatch[0].toUpperCase() : 'USB'})`
        : name;

      const existing = inputMap.get(hwKey);
      // Prefer explicit named device over generic "HID-compliant mouse" on the same VID:PID
      if (!existing || (existing.isGeneric && !isGenericName)) {
        inputMap.set(hwKey, {
          category: 'input',
          name: displayName,
          detail: subType,
          brand,
          isGeneric: isGenericName
        });
      }
      continue;
    }

    if ((cls === 'Bluetooth' || cls === 'USBDevice' || cls === 'Ports') && brand) {
      if (/enumerator|rfcomm|protocol|service|transport/i.test(name)) continue;
      if (!otherUsbMap.has(hwKey)) {
        otherUsbMap.set(hwKey, {
          category: cls === 'Bluetooth' ? 'bluetooth' : 'usb',
          name,
          detail: cls === 'Bluetooth' ? 'Dispositivo Bluetooth' : 'Dispositivo USB / Porta',
          brand
        });
      }
    }
  }

  const networkAdapters = (Array.isArray(raw.nics) ? raw.nics : []).map((n) => {
    const desc = String(n.InterfaceDescription || n.Name || 'Network Adapter').trim();
    return {
      category: 'network',
      name: desc,
      detail: [n.Name, n.LinkSpeed, n.Status].filter(Boolean).join(' · '),
      brand: resolveBrand({ name: desc, deviceId: n.PnPDeviceID })
    };
  });

  const cleanInput = [...inputMap.values()].map(({ isGeneric: _g, ...rest }) => rest);

  return {
    host: hostInfo,
    cpus,
    motherboard,
    memoryModules,
    gpus,
    storage,
    peripherals: {
      monitors,
      input: cleanInput,
      audio: [...audioMap.values()],
      network: networkAdapters,
      usb: [...otherUsbMap.values()]
    }
  };
}

/**
 * Collects Hardware Specifications & Peripherals on Linux via `/proc`, `/sys/class/dmi`, `lsusb`, and `lspci`.
 */
async function collectLinuxSpecs() {
  const [osRelease, cpuInfo, boardVendor, boardName, boardVersion, biosVendor, biosVersion] = await Promise.all([
    safeRead('/etc/os-release'),
    safeRead('/proc/cpuinfo'),
    safeRead('/sys/class/dmi/id/board_vendor'),
    safeRead('/sys/class/dmi/id/board_name'),
    safeRead('/sys/class/dmi/id/board_version'),
    safeRead('/sys/class/dmi/id/bios_vendor'),
    safeRead('/sys/class/dmi/id/bios_version')
  ]);

  let prettyOs = 'Linux';
  if (osRelease) {
    const m = osRelease.match(/^PRETTY_NAME="?([^"\n]+)"?/m);
    if (m) prettyOs = m[1].trim();
  }

  let cpuModel = os.cpus()[0]?.model?.trim() || 'Linux Processor';
  let cpuCores = null;
  if (cpuInfo) {
    const m = cpuInfo.match(/^model name\s*:\s*(.+)$/m);
    if (m) cpuModel = m[1].trim();
    const c = cpuInfo.match(/^cpu cores\s*:\s*(\d+)$/m);
    if (c) cpuCores = Number(c[1]);
  }

  const gpus = [];
  const networkAdapters = [];
  try {
    const { stdout: lspciOut } = await execFileAsync('lspci', ['-nn'], { timeout: 2500 });
    for (const line of lspciOut.split('\n')) {
      const idMatch = line.match(/\[([0-9a-fA-F]{4}):([0-9a-fA-F]{4})\]/);
      const devId = idMatch ? `VEN_${idMatch[1]}` : '';
      if (/VGA compatible controller|3D controller|Display controller/i.test(line)) {
        const desc = line.replace(/^[0-9a-fA-F:.]+\s+[^:]+:\s*/, '').trim();
        gpus.push({
          name: desc,
          vendor: null,
          vramGb: null,
          driverVersion: null,
          activeMode: null,
          deviceId: devId,
          brand: resolveBrand({ name: desc, deviceId: devId })
        });
      } else if (/Ethernet controller|Network controller/i.test(line)) {
        const desc = line.replace(/^[0-9a-fA-F:.]+\s+[^:]+:\s*/, '').trim();
        networkAdapters.push({
          category: 'network',
          name: desc,
          detail: 'PCI Network Interface',
          brand: resolveBrand({ name: desc, deviceId: devId })
        });
      }
    }
  } catch {
    // lspci optional
  }

  const storage = [];
  try {
    const blockDirs = await readdir('/sys/block');
    for (const b of blockDirs) {
      if (/^(loop|ram|dm-|zram|sr)/.test(b)) continue;
      const model = (await safeRead(path.join('/sys/block', b, 'device', 'model'))) || b;
      const sectors = Number(await safeRead(path.join('/sys/block', b, 'size')));
      const rotational = await safeRead(path.join('/sys/block', b, 'queue', 'rotational'));
      const sizeGb = Number.isFinite(sectors) && sectors > 0 ? round1((sectors * 512) / (1024 ** 3)) : null;
      storage.push({
        name: model,
        mediaType: rotational === '0' ? 'SSD' : (rotational === '1' ? 'HDD' : null),
        busType: b.startsWith('nvme') ? 'NVMe' : 'Block',
        sizeGb,
        health: null,
        firmware: null,
        brand: resolveBrand({ name: model })
      });
    }
  } catch {
    // /sys/block optional
  }

  const usbDevices = [];
  try {
    const { stdout: lsusbOut } = await execFileAsync('lsusb', [], { timeout: 2500 });
    for (const line of lsusbOut.split('\n')) {
      const m = line.match(/ID\s+([0-9a-fA-F]{4}:[0-9a-fA-F]{4})\s+(.+)$/);
      if (!m) continue;
      const idPair = m[1];
      const desc = m[2].trim();
      if (/root hub|linux foundation/i.test(desc)) continue;
      usbDevices.push({
        category: 'usb',
        name: desc,
        detail: `USB ${idPair}`,
        brand: resolveBrand({ name: desc, deviceId: idPair })
      });
    }
  } catch {
    // lsusb optional
  }

  const totalRamGb = round1(os.totalmem() / (1024 ** 3));

  return {
    host: {
      hostname: os.hostname(),
      platform: process.platform,
      osName: prettyOs,
      osVersion: os.release(),
      arch: os.arch(),
      uptimeHours: round1(os.uptime() / 3600),
      systemModel: null,
      brand: resolveBrand({ name: prettyOs }) || getBrandBySlug('linux', 'Linux')
    },
    cpus: [
      {
        name: cpuModel,
        manufacturer: '',
        cores: cpuCores,
        threads: os.cpus().length,
        maxClockMhz: os.cpus()[0]?.speed || null,
        currentClockMhz: os.cpus()[0]?.speed || null,
        l3CacheMb: null,
        socket: null,
        brand: resolveBrand({ name: cpuModel })
      }
    ],
    motherboard: {
      manufacturer: boardVendor,
      model: boardName || 'Mainboard',
      version: boardVersion,
      biosVendor,
      biosVersion,
      brand: resolveBrand({ name: `${boardVendor || ''} ${boardName || ''}`, manufacturer: boardVendor || '' })
    },
    memoryModules: [
      {
        slot: 'System RAM',
        capacityGb: totalRamGb,
        speedMhz: null,
        manufacturer: null,
        partNumber: null,
        brand: null
      }
    ],
    gpus,
    storage,
    peripherals: {
      monitors: [],
      input: [],
      audio: [],
      network: networkAdapters,
      usb: usbDevices
    }
  };
}

/**
 * Aggregates all unique recognized hardware & peripheral brands with counts and roles.
 * @param {object} specData
 */
export function summarizeRecognizedBrands(specData) {
  /** @type {Map<string, { name: string, slug: string | null, hex: string, displayHex: string, svgPath: string | null, count: number, roles: Set<string>, items: string[] }>} */
  const map = new Map();

  function add(brand, role, itemName) {
    if (!brand || !brand.name) return;
    const key = (brand.slug || brand.name).toLowerCase();
    let entry = map.get(key);
    if (!entry) {
      entry = {
        name: brand.name,
        slug: brand.slug,
        hex: brand.hex,
        displayHex: brand.displayHex,
        svgPath: brand.svgPath,
        count: 0,
        roles: new Set(),
        items: []
      };
      map.set(key, entry);
    }
    entry.count += 1;
    entry.roles.add(role);
    if (itemName && entry.items.length < 4 && !entry.items.includes(itemName)) {
      entry.items.push(itemName);
    }
  }

  if (specData.host?.brand) add(specData.host.brand, 'Sistema', specData.host.osName);
  for (const c of specData.cpus || []) add(c.brand, 'Processador', c.name);
  if (specData.motherboard?.brand) add(specData.motherboard.brand, 'Placa-Mãe', specData.motherboard.model);
  for (const m of specData.memoryModules || []) add(m.brand, 'Memória RAM', `${m.slot} ${m.capacityGb || ''}GB`);
  for (const g of specData.gpus || []) add(g.brand, 'GPU', g.name);
  for (const s of specData.storage || []) add(s.brand, 'Armazenamento', s.name);

  const p = specData.peripherals || {};
  for (const mon of p.monitors || []) add(mon.brand, 'Monitor', mon.name);
  for (const inp of p.input || []) add(inp.brand, inp.detail || 'Periférico', inp.name);
  for (const aud of p.audio || []) add(aud.brand, 'Áudio', aud.name);
  for (const nic of p.network || []) add(nic.brand, 'Rede', nic.name);
  for (const usb of p.usb || []) add(usb.brand, 'USB / Bluetooth', usb.name);

  return [...map.values()]
    .sort((a, b) => (Number(Boolean(b.svgPath)) - Number(Boolean(a.svgPath))) || (b.count - a.count) || a.name.localeCompare(b.name))
    .map((entry) => ({
      name: entry.name,
      slug: entry.slug,
      hex: entry.hex,
      displayHex: entry.displayHex,
      svgPath: entry.svgPath,
      count: entry.count,
      roles: [...entry.roles],
      items: entry.items
    }));
}

/**
 * Creates a cached cross-platform hardware & peripheral inventory reader.
 */
export function createHardwareSpecsCollector() {
  let cached = null;
  let lastAt = 0;
  let inFlight = null;

  return async function getHardwareSpecs(forceRefresh = false) {
    if (!forceRefresh && cached && Date.now() - lastAt < 30000) {
      return cached;
    }
    if (inFlight) return inFlight;

    inFlight = (async () => {
      try {
        const rawSpecs = process.platform === 'win32'
          ? await collectWindowsSpecs()
          : await collectLinuxSpecs();
        const brands = summarizeRecognizedBrands(rawSpecs);
        cached = {
          collectedAt: Date.now(),
          ...rawSpecs,
          brands
        };
        lastAt = Date.now();
      } catch (err) {
        if (!cached) {
          cached = {
            collectedAt: Date.now(),
            error: err?.message || 'specs discovery error',
            host: {
              hostname: os.hostname(),
              platform: process.platform,
              osName: `${os.type()} ${os.release()}`,
              osVersion: os.release(),
              arch: os.arch(),
              uptimeHours: round1(os.uptime() / 3600),
              systemModel: null,
              brand: null
            },
            cpus: [],
            motherboard: null,
            memoryModules: [],
            gpus: [],
            storage: [],
            peripherals: { monitors: [], input: [], audio: [], network: [], usb: [] },
            brands: []
          };
        }
      } finally {
        inFlight = null;
      }
      return cached;
    })();

    return inFlight;
  };
}
