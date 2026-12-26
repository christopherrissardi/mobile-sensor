import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolveBrand } from './brand-resolver.mjs';
import { createLhmDllBridge } from './lhm-launcher.mjs';
import { createLinuxSensorCollector } from './linux-sensors.mjs';

const execFileAsync = promisify(execFile);

const DEFAULT_LHM_URL = 'http://127.0.0.1:8085/data.json';

/**
 * Parses numeric values from LibreHardwareMonitor strings (handles '.' or ',' decimals and units).
 * @param {unknown} raw
 * @returns {number | null}
 */
export function parseSensorNumber(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw !== 'string') {
    return null;
  }
  const cleaned = raw.trim().replace(/\s+/g, '');
  const match = cleaned.match(/-?\d+(?:[.,]\d+)?/);
  if (!match) {
    return null;
  }
  const num = Number(match[0].replace(',', '.'));
  return Number.isFinite(num) ? num : null;
}

/**
 * Parses LHM throughput values normalizing to MB/s regardless of B/s, KB/s, MB/s, or GB/s.
 * @param {unknown} raw
 * @returns {number | null}
 */
export function parseThroughputMBs(raw) {
  if (typeof raw !== 'string') {
    const n = parseSensorNumber(raw);
    return n === null ? null : n / (1024 * 1024);
  }
  const val = parseSensorNumber(raw);
  if (val === null) {
    return null;
  }
  const lower = raw.toLowerCase();
  if (lower.includes('gb/s')) return val * 1024;
  if (lower.includes('mb/s')) return val;
  if (lower.includes('kb/s')) return val / 1024;
  if (lower.includes('b/s')) return val / (1024 * 1024);
  return val;
}

/**
 * Parses LHM throughput values normalizing to Mbps regardless of KB/s, MB/s, B/s, or GB/s.
 * @param {unknown} raw
 * @returns {number | null}
 */
export function parseThroughputMbps(raw) {
  const mbs = parseThroughputMBs(raw);
  return mbs === null ? null : mbs * 8;
}

function classifyHardware(node) {
  const img = String(node.ImageURL || '').toLowerCase();
  const hwId = String(node.HardwareId || '').toLowerCase();
  if (img.includes('cpu.png') || hwId.includes('cpu')) return 'cpu';
  if (
    img.includes('nvidia.png') ||
    img.includes('ati.png') ||
    img.includes('intel.png') ||
    hwId.includes('gpu')
  ) {
    return 'gpu';
  }
  if (hwId === '/ram' || (img.includes('ram.png') && hwId !== '/vram' && !/virtual/i.test(String(node.Text || '')))) {
    return 'ram';
  }
  if (img.includes('hdd.png') || hwId.includes('nvme') || hwId.includes('hdd') || hwId.includes('ssd') || hwId.includes('storage')) {
    return 'storage';
  }
  if (img.includes('nic.png') || hwId.includes('nic')) return 'network';
  if (img.includes('mainboard.png') || img.includes('chip.png') || hwId.includes('lpc') || hwId.includes('mainboard')) {
    return 'mainboard';
  }
  return 'other';
}

function collectSensors(node, out = []) {
  if (!node || typeof node !== 'object') {
    return out;
  }
  if (node.SensorId && node.Type) {
    out.push({
      id: String(node.SensorId),
      name: String(node.Text || ''),
      type: String(node.Type),
      value: parseSensorNumber(node.RawValue ?? node.Value),
      rawText: String(node.Value || ''),
      min: parseSensorNumber(node.RawMin ?? node.Min),
      max: parseSensorNumber(node.RawMax ?? node.Max)
    });
  }
  if (Array.isArray(node.Children)) {
    for (const child of node.Children) {
      collectSensors(child, out);
    }
  }
  return out;
}

function collectHardwareNodes(node, out = []) {
  if (!node || typeof node !== 'object') {
    return out;
  }
  const hasHardwareHint = Boolean(node.HardwareId) || (
    typeof node.ImageURL === 'string' &&
    /\/(cpu|nvidia|ati|intel|hdd|ram|nic|mainboard|chip|fan)\.png$/i.test(node.ImageURL) &&
    !node.SensorId
  );
  if (hasHardwareHint) {
    out.push({
      name: String(node.Text || 'Hardware').replace(/\0/g, '').trim(),
      hwId: String(node.HardwareId || '').toLowerCase(),
      kind: classifyHardware(node),
      sensors: collectSensors(node, [])
    });
    return out;
  }
  if (Array.isArray(node.Children)) {
    for (const child of node.Children) {
      collectHardwareNodes(child, out);
    }
  }
  return out;
}

function pickFirstSensor(sensors, type, namePatterns, fallbackFirst = false) {
  const typed = sensors.filter((s) => s.type === type && s.value !== null);
  for (const pattern of namePatterns) {
    const found = typed.find((s) => pattern.test(s.name));
    if (found) return found;
  }
  return fallbackFirst ? (typed[0] || null) : null;
}

function maxSensorValue(sensors, type, namePattern = null) {
  const typed = sensors.filter((s) => s.type === type && s.value !== null && s.value > 0 && (!namePattern || namePattern.test(s.name)));
  if (typed.length === 0) return null;
  return Math.max(...typed.map((s) => s.value));
}

function detectVendor(name, hwId) {
  const txt = `${name || ''} ${hwId || ''}`.toLowerCase();
  if (txt.includes('amd') || txt.includes('ryzen') || txt.includes('radeon') || txt.includes('ati')) return 'amd';
  if (txt.includes('nvidia') || txt.includes('geforce') || txt.includes('rtx') || txt.includes('gtx')) return 'nvidia';
  if (txt.includes('intel')) return 'intel';
  return 'generic';
}

function round1(v) {
  return v === null || v === undefined ? null : Math.round(v * 10) / 10;
}

function round2(v) {
  return v === null || v === undefined ? null : Math.round(v * 100) / 100;
}

/**
 * Normalizes LibreHardwareMonitor `/data.json` (or `LibreHardwareMonitorLib.dll` JSON) into clean hardware metrics.
 * @param {object} tree
 */
export function parseLhmData(tree) {
  const hwNodes = collectHardwareNodes(tree, []);

  const cpuNode = hwNodes.find((n) => n.kind === 'cpu');
  const gpuNode = hwNodes.find((n) => n.kind === 'gpu');
  const ramNode = hwNodes.find((n) => n.kind === 'ram');
  const vramNode = hwNodes.find((n) => n.hwId === '/vram' || /virtual\s*memory/i.test(n.name));
  const storageNodes = hwNodes.filter((n) => n.kind === 'storage');
  const networkNodes = hwNodes.filter((n) => n.kind === 'network');
  const boardNodes = hwNodes.filter((n) => n.kind === 'mainboard');

  let cpu = null;
  if (cpuNode) {
    const tempS = pickFirstSensor(cpuNode.sensors, 'Temperature', [/package|tctl|tdie/i, /core\s*max|ccd/i, /core/i], true);
    const loadS = pickFirstSensor(cpuNode.sensors, 'Load', [/cpu\s*total|total/i]);
    const maxLoadS = pickFirstSensor(cpuNode.sensors, 'Load', [/cpu\s*core\s*max/i]);
    const avgClockS = pickFirstSensor(cpuNode.sensors, 'Clock', [/cores\s*\(average\)/i]);
    const busClockS = pickFirstSensor(cpuNode.sensors, 'Clock', [/bus\s*speed/i]);
    const clockS = maxSensorValue(cpuNode.sensors, 'Clock', /^core\s*#\d+$/i) ?? maxSensorValue(cpuNode.sensors, 'Clock', /core/i);
    const powerS = pickFirstSensor(cpuNode.sensors, 'Power', [/package/i, /cores/i]);
    const vcoreS = pickFirstSensor(cpuNode.sensors, 'Voltage', [/core\s*\(svi2|vcore|core\s*voltage/i]);
    const socVS = pickFirstSensor(cpuNode.sensors, 'Voltage', [/soc\s*\(svi2|soc/i]);

    const threads = cpuNode.sensors
      .filter((s) => s.type === 'Load' && s.value !== null && /^cpu\s*core\s*#\d+(?:\s*thread\s*#\d+)?$/i.test(s.name))
      .map((s) => ({
        name: s.name
          .replace(/^cpu\s*core\s*#(\d+)\s*thread\s*#(\d+)$/i, 'C$1T$2')
          .replace(/^cpu\s*core\s*#/i, 'T'),
        loadPct: round1(s.value)
      }));

    const coreClocks = cpuNode.sensors
      .filter((s) => s.type === 'Clock' && s.value !== null && s.value > 0 && /^core\s*#\d+$/i.test(s.name))
      .map((s) => ({ name: s.name.replace(/^core\s*/i, 'C'), mhz: Math.round(s.value) }));

    const corePowers = cpuNode.sensors
      .filter((s) => s.type === 'Power' && s.value !== null && s.value > 0 && /^core\s*#\d+/i.test(s.name))
      .map((s) => ({ name: s.name.replace(/\s*\([^)]*\)/g, '').replace(/^core\s*/i, 'C'), watts: round1(s.value) }));

    const avgVal = avgClockS && avgClockS.value > 0 ? Math.round(avgClockS.value) : null;
    const pwrVal = powerS && powerS.value > 0 ? round1(powerS.value) : null;

    cpu = {
      name: cpuNode.name,
      vendor: detectVendor(cpuNode.name, cpuNode.hwId),
      brand: resolveBrand({ name: cpuNode.name }),
      tempC: round1(tempS && tempS.value > 0 ? tempS.value : null),
      tempMaxC: round1(tempS && tempS.max > 0 ? tempS.max : null),
      loadPct: round1(loadS ? loadS.value : null),
      maxLoadPct: round1(maxLoadS ? maxLoadS.value : null),
      clockMhz: clockS !== null ? Math.round(clockS) : null,
      avgClockMhz: avgVal,
      busSpeedMhz: busClockS && busClockS.value > 0 ? round1(busClockS.value) : null,
      powerW: pwrVal,
      vcoreV: round2(vcoreS ? vcoreS.value : null),
      socV: round2(socVS ? socVS.value : null),
      threads,
      coreClocks,
      corePowers
    };
  }

  let gpu = null;
  if (gpuNode) {
    const tempS = pickFirstSensor(gpuNode.sensors, 'Temperature', [/gpu\s*core|core/i, /edge/i], true);
    const hotspotS = pickFirstSensor(gpuNode.sensors, 'Temperature', [/hot\s*spot|junction/i]);
    const loadS = pickFirstSensor(gpuNode.sensors, 'Load', [/gpu\s*core|core/i, /3d/i]);
    const clockS = pickFirstSensor(gpuNode.sensors, 'Clock', [/gpu\s*core|core/i]);
    const memClockS = pickFirstSensor(gpuNode.sensors, 'Clock', [/gpu\s*memory/i]);
    const voltS = pickFirstSensor(gpuNode.sensors, 'Voltage', [/gpu\s*core/i]);
    const fanRpmS = pickFirstSensor(gpuNode.sensors, 'Fan', [/^gpu(?:\s*fan)?$/i, /fan/i], true);
    const fanPctS = pickFirstSensor(gpuNode.sensors, 'Control', [/^gpu\s*fan$/i, /fan/i]);
    const powerS = pickFirstSensor(gpuNode.sensors, 'Power', [/gpu\s*package|power|total/i]);
    const powerPctS = pickFirstSensor(gpuNode.sensors, 'Load', [/gpu\s*power|board\s*power/i]);
    const memCtrlS = pickFirstSensor(gpuNode.sensors, 'Load', [/gpu\s*memory\s*controller/i]);
    const videoLoadS = pickFirstSensor(gpuNode.sensors, 'Load', [/gpu\s*video\s*engine|video\s*decode/i]);
    const vramUsedS = pickFirstSensor(gpuNode.sensors, 'SmallData', [/gpu\s*memory\s*used|d3d\s*dedicated\s*memory\s*used/i]);
    const vramFreeS = pickFirstSensor(gpuNode.sensors, 'SmallData', [/gpu\s*memory\s*free/i]);
    const vramTotalS = pickFirstSensor(gpuNode.sensors, 'SmallData', [/gpu\s*memory\s*total/i]);
    const vramLoadS = pickFirstSensor(gpuNode.sensors, 'Load', [/^gpu\s*memory$/i]);
    const pcieRxS = pickFirstSensor(gpuNode.sensors, 'Throughput', [/pcie\s*rx/i]);
    const pcieTxS = pickFirstSensor(gpuNode.sensors, 'Throughput', [/pcie\s*tx/i]);

    const usedMb = vramUsedS ? Math.round(vramUsedS.value) : null;
    const freeMb = vramFreeS ? Math.round(vramFreeS.value) : null;
    const totalMb = vramTotalS ? Math.round(vramTotalS.value) : null;
    let vramPct = round1(vramLoadS ? vramLoadS.value : null);
    if (vramPct === null && usedMb !== null && totalMb) {
      vramPct = round1((usedMb / totalMb) * 100);
    }

    gpu = {
      name: gpuNode.name,
      vendor: detectVendor(gpuNode.name, gpuNode.hwId),
      brand: resolveBrand({ name: gpuNode.name }),
      tempC: round1(tempS ? tempS.value : null),
      tempMaxC: round1(tempS ? tempS.max : null),
      hotspotC: round1(hotspotS ? hotspotS.value : null),
      loadPct: round1(loadS ? loadS.value : null),
      clockMhz: clockS ? Math.round(clockS.value) : null,
      memClockMhz: memClockS ? Math.round(memClockS.value) : null,
      coreVoltageV: round2(voltS ? voltS.value : null),
      fanRpm: fanRpmS ? Math.round(fanRpmS.value) : null,
      fanPct: round1(fanPctS ? fanPctS.value : null),
      powerW: round1(powerS ? powerS.value : null),
      powerPct: round1(powerPctS ? powerPctS.value : null),
      memCtrlLoadPct: round1(memCtrlS ? memCtrlS.value : null),
      videoLoadPct: round1(videoLoadS ? videoLoadS.value : null),
      vramUsedMb: usedMb,
      vramFreeMb: freeMb,
      vramTotalMb: totalMb,
      vramPct,
      pcieRxMBs: pcieRxS ? round1(parseThroughputMBs(pcieRxS.rawText) ?? 0) : null,
      pcieTxMBs: pcieTxS ? round1(parseThroughputMBs(pcieTxS.rawText) ?? 0) : null
    };
  }

  let ram = null;
  if (ramNode) {
    const usedS = pickFirstSensor(ramNode.sensors, 'Data', [/memory\s*used|^used$/i]);
    const availS = pickFirstSensor(ramNode.sensors, 'Data', [/memory\s*available|^available$/i]);
    const loadS = pickFirstSensor(ramNode.sensors, 'Load', [/^memory$/i, /physical/i], true);
    const usedGb = usedS ? round1(usedS.value) : null;
    const availGb = availS ? round1(availS.value) : null;
    const totalGb = usedGb !== null && availGb !== null ? round1(usedGb + availGb) : null;
    let loadPct = round1(loadS ? loadS.value : null);
    if (loadPct === null && usedGb !== null && totalGb) {
      loadPct = round1((usedGb / totalGb) * 100);
    }

    let virtual = null;
    if (vramNode) {
      const vUsed = pickFirstSensor(vramNode.sensors, 'Data', [/memory\s*used/i]);
      const vAvail = pickFirstSensor(vramNode.sensors, 'Data', [/memory\s*available/i]);
      const vLoad = pickFirstSensor(vramNode.sensors, 'Load', [/^memory$/i], true);
      const vu = vUsed ? round1(vUsed.value) : null;
      const va = vAvail ? round1(vAvail.value) : null;
      virtual = {
        usedGb: vu,
        totalGb: vu !== null && va !== null ? round1(vu + va) : null,
        loadPct: round1(vLoad ? vLoad.value : null)
      };
    }

    ram = {
      name: ramNode.name,
      usedGb,
      availGb,
      totalGb,
      loadPct,
      virtual
    };
  }

  const disks = storageNodes.map((node) => {
    const tempS = pickFirstSensor(node.sensors, 'Temperature', [/composite|temperature/i], true);
    const usedS = pickFirstSensor(node.sensors, 'Load', [/used\s*space/i]);
    const actS = pickFirstSensor(node.sensors, 'Load', [/total\s*activity|activity/i]);
    const freeS = pickFirstSensor(node.sensors, 'Data', [/free\s*space/i]);
    const totalS = pickFirstSensor(node.sensors, 'Data', [/total\s*space/i]);
    const readS = pickFirstSensor(node.sensors, 'Throughput', [/read\s*rate/i]);
    const writeS = pickFirstSensor(node.sensors, 'Throughput', [/write\s*rate/i]);
    const lifeS = pickFirstSensor(node.sensors, 'Level', [/life/i]);
    const hoursS = pickFirstSensor(node.sensors, 'Factor', [/power\s*on\s*hours/i]);
    const dataReadS = pickFirstSensor(node.sensors, 'Data', [/data\s*read/i]);
    const dataWriteS = pickFirstSensor(node.sensors, 'Data', [/data\s*written/i]);

    return {
      name: node.name,
      brand: resolveBrand({ name: node.name }),
      kind: node.hwId.includes('nvme') ? 'nvme' : 'hdd',
      tempC: round1(tempS ? tempS.value : null),
      usedPct: round1(usedS ? usedS.value : null),
      activityPct: round1(actS ? actS.value : null),
      freeGb: freeS ? round1(freeS.value) : null,
      totalGb: totalS ? round1(totalS.value) : null,
      readMBs: readS ? round1(parseThroughputMBs(readS.rawText) ?? 0) : null,
      writeMBs: writeS ? round1(parseThroughputMBs(writeS.rawText) ?? 0) : null,
      lifePct: lifeS ? Math.round(lifeS.value) : null,
      powerOnHours: hoursS ? Math.round(hoursS.value) : null,
      dataReadGb: dataReadS ? Math.round(dataReadS.value) : null,
      dataWrittenGb: dataWriteS ? Math.round(dataWriteS.value) : null
    };
  });

  const fans = [];
  for (const node of [...boardNodes, ...hwNodes.filter((n) => n.kind === 'other')]) {
    for (const s of node.sensors) {
      if (s.type === 'Fan' && s.value !== null && s.value > 0) {
        fans.push({ name: s.name, rpm: Math.round(s.value) });
      }
    }
  }
  if (gpu && gpu.fanRpm !== null && gpu.fanRpm > 0) {
    fans.push({ name: 'GPU Fan', rpm: gpu.fanRpm });
  }

  let motherboard = null;
  for (const node of boardNodes) {
    const tempS = pickFirstSensor(node.sensors, 'Temperature', [/system|motherboard|chipset|vrm|temperature\s*#?1/i], true);
    const temps = node.sensors
      .filter((s) => s.type === 'Temperature' && s.value !== null && s.value > 0 && s.value < 130)
      .map((s) => ({ name: s.name, tempC: round1(s.value) }));
    const voltages = node.sensors
      .filter((s) => s.type === 'Voltage' && s.value !== null && /^(cpu\s*)?vcore|^\+?(3\.3|5|12)v|^dimm|^dram|^vcc(io|sa)|^cmos|^avcc|^3vcc|^vcore\s*soc/i.test(s.name))
      .map((s) => ({ name: s.name, valV: round2(s.value) }));
    if (tempS || node.name) {
      motherboard = {
        name: node.name,
        brand: resolveBrand({ name: node.name }),
        tempC: round1(tempS ? tempS.value : null),
        temps,
        voltages
      };
      if (tempS || temps.length > 0) break;
    }
  }

  let network = null;
  let bestScore = -1;
  const interfaces = [];
  const isVirtualNic = (name) => /bluetooth|wsl|hyper-v|virtual|loopback|local area connection\*/i.test(name);
  for (const node of networkNodes) {
    const dlS = pickFirstSensor(node.sensors, 'Throughput', [/download/i]);
    const ulS = pickFirstSensor(node.sensors, 'Throughput', [/upload/i]);
    const utilS = pickFirstSensor(node.sensors, 'Load', [/network\s*utilization/i]);
    const dataDlS = pickFirstSensor(node.sensors, 'Data', [/data\s*downloaded/i]);
    const dataUlS = pickFirstSensor(node.sensors, 'Data', [/data\s*uploaded/i]);
    const dlMbps = dlS ? round1(parseThroughputMbps(dlS.rawText) ?? (dlS.value * 8)) : 0;
    const ulMbps = ulS ? round1(parseThroughputMbps(ulS.rawText) ?? (ulS.value * 8)) : 0;
    const dataDownGb = dataDlS ? round2(dataDlS.value) : null;
    const dataUpGb = dataUlS ? round2(dataUlS.value) : null;
    const utilizationPct = utilS ? round1(utilS.value) : null;

    if (!isVirtualNic(node.name) || (dataDownGb && dataDownGb > 0) || (dlMbps && dlMbps > 0)) {
      interfaces.push({ name: node.name, downMbps: dlMbps, upMbps: ulMbps, dataDownGb, dataUpGb });
    }

    const traffic = (dlMbps || 0) + (ulMbps || 0) + ((dataDownGb || 0) > 0 ? 0.005 : 0);
    const score = traffic + (isVirtualNic(node.name) ? -1 : 0.01);
    if (score > bestScore || network === null) {
      bestScore = score;
      network = {
        name: node.name,
        downMbps: dlMbps,
        upMbps: ulMbps,
        utilizationPct,
        dataDownGb,
        dataUpGb
      };
    }
  }

  return { cpu, gpu, ram, disks, fans, motherboard, network, interfaces };
}

function createCpuLoadSampler() {
  let prev = null;
  return function sampleCpuLoad() {
    const cpus = os.cpus();
    if (!cpus || cpus.length === 0) return { model: 'CPU', loadPct: null, speedMhz: null };
    let idle = 0;
    let total = 0;
    let maxSpeed = 0;
    for (const c of cpus) {
      idle += c.times.idle;
      total += c.times.user + c.times.nice + c.times.sys + c.times.irq + c.times.idle;
      if (c.speed > maxSpeed) maxSpeed = c.speed;
    }
    let loadPct = null;
    if (prev && total > prev.total) {
      const idleDelta = idle - prev.idle;
      const totalDelta = total - prev.total;
      loadPct = round1(((totalDelta - idleDelta) / totalDelta) * 100);
    }
    prev = { idle, total };
    return {
      model: cpus[0].model.trim(),
      loadPct,
      speedMhz: maxSpeed > 0 ? Math.round(maxSpeed) : null
    };
  };
}

async function readNvidiaSmi() {
  try {
    const { stdout } = await execFileAsync(
      'nvidia-smi',
      [
        '--query-gpu=name,temperature.gpu,utilization.gpu,clocks.gr,clocks.mem,fan.speed,power.draw,memory.used,memory.total',
        '--format=csv,noheader,nounits'
      ],
      { timeout: 2500, windowsHide: true }
    );
    const line = stdout.trim().split(/\r?\n/)[0];
    if (!line) return null;
    const parts = line.split(',').map((s) => s.trim());
    if (parts.length < 9) return null;
    const usedMb = parseSensorNumber(parts[7]);
    const totalMb = parseSensorNumber(parts[8]);
    const name = parts[0];
    return {
      name,
      vendor: detectVendor(name, ''),
      brand: resolveBrand({ name }),
      tempC: round1(parseSensorNumber(parts[1])),
      tempMaxC: null,
      hotspotC: null,
      loadPct: round1(parseSensorNumber(parts[2])),
      clockMhz: parseSensorNumber(parts[3]) !== null ? Math.round(parseSensorNumber(parts[3])) : null,
      memClockMhz: parseSensorNumber(parts[4]) !== null ? Math.round(parseSensorNumber(parts[4])) : null,
      coreVoltageV: null,
      fanRpm: null,
      fanPct: round1(parseSensorNumber(parts[5])),
      powerW: round1(parseSensorNumber(parts[6])),
      powerPct: null,
      memCtrlLoadPct: null,
      videoLoadPct: null,
      vramUsedMb: usedMb !== null ? Math.round(usedMb) : null,
      vramFreeMb: usedMb !== null && totalMb !== null ? Math.max(0, Math.round(totalMb - usedMb)) : null,
      vramTotalMb: totalMb !== null ? Math.round(totalMb) : null,
      vramPct: usedMb !== null && totalMb ? round1((usedMb / totalMb) * 100) : null,
      pcieRxMBs: null,
      pcieTxMBs: null
    };
  } catch {
    return null;
  }
}

function createWindowsLogicalVolumeReader() {
  let lastAt = 0;
  let cached = [];
  let inFlight = null;

  return async function readVolumes() {
    if (process.platform !== 'win32') return [];
    const now = Date.now();
    if (now - lastAt < 10000 && cached.length > 0) {
      return cached;
    }
    if (inFlight) return inFlight;

    inFlight = (async () => {
      try {
        const ps = "Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Select-Object DeviceID, VolumeName, @{n='SizeGB';e={[math]::Round($_.Size/1GB,1)}}, @{n='FreeGB';e={[math]::Round($_.FreeSpace/1GB,1)}} | ConvertTo-Json -Compress";
        const { stdout } = await execFileAsync(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-Command', ps],
          { timeout: 4000, windowsHide: true }
        );
        const raw = stdout.trim();
        if (!raw) return cached;
        const parsed = JSON.parse(raw);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        cached = arr.map((d) => {
          const sizeGb = Number(d.SizeGB) || 0;
          const freeGb = Number(d.FreeGB) || 0;
          const usedGb = round1(Math.max(0, sizeGb - freeGb));
          const usedPct = sizeGb > 0 ? round1((usedGb / sizeGb) * 100) : null;
          return {
            drive: String(d.DeviceID || ''),
            label: String(d.VolumeName || ''),
            sizeGb,
            freeGb,
            usedGb,
            usedPct
          };
        });
        lastAt = Date.now();
      } catch {
        // Keep last valid snapshot
      } finally {
        inFlight = null;
      }
      return cached;
    })();

    return inFlight;
  };
}

/**
 * Creates a cross-platform live sensor collector:
 * - Windows: LibreHardwareMonitor HTTP (:8085) -> persistent LibreHardwareMonitorLib.dll bridge -> nvidia-smi + OS
 * - Linux: native `/sys/class/hwmon` + `/proc` + `nvidia-smi`
 * @param {{ lhmUrl?: string, fetchImpl?: typeof fetch, enableDllBridge?: boolean }} [options]
 */
export function createSensorCollector(options = {}) {
  const lhmUrl = options.lhmUrl || DEFAULT_LHM_URL;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const enableDllBridge = options.enableDllBridge ?? (process.platform === 'win32' && !options.fetchImpl);

  const sampleCpu = createCpuLoadSampler();
  const readVolumes = createWindowsLogicalVolumeReader();
  const dllBridge = enableDllBridge ? createLhmDllBridge() : null;
  const collectLinux = process.platform === 'linux' && !options.fetchImpl ? createLinuxSensorCollector() : null;

  async function collectMetrics() {
    if (collectLinux) {
      const linuxSnap = await collectLinux(readNvidiaSmi);
      return {
        timestamp: Date.now(),
        platform: process.platform,
        ...linuxSnap
      };
    }

    const warnings = [];
    const cpuSample = sampleCpu();
    const volumes = await readVolumes();
    let lhm = null;
    let source = 'fallback';
    let elevationRequired = false;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1200);
      const res = await fetchImpl(lhmUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const json = await res.json();
        lhm = parseLhmData(json);
        source = 'librehardwaremonitor';
      } else {
        warnings.push(`LibreHardwareMonitor HTTP ${res.status}`);
      }
    } catch {
      // LHM HTTP (:8085) offline — check persistent in-memory LibreHardwareMonitorLib.dll bridge
      if (dllBridge) {
        const dllSnap = dllBridge.getSnapshot();
        if (dllSnap.tree) {
          lhm = parseLhmData(dllSnap.tree);
          source = dllSnap.isElevated ? 'lhm-dll-elevated' : 'lhm-dll-hybrid';
          if (!dllSnap.isElevated) {
            elevationRequired = true;
            warnings.push(
              'Temperaturas físicas de CPU e Placa-Mãe bloqueadas pelo Windows (UAC). Clique em "Ativar Sensores Admin" para liberar.'
            );
          }
        }
      }
      if (!lhm) {
        elevationRequired = process.platform === 'win32';
        warnings.push('LibreHardwareMonitor offline (porta 8085) — usando coletor GPU/OS');
      }
    }

    const totalMemGb = round1(os.totalmem() / (1024 ** 3));
    const freeMemGb = round1(os.freemem() / (1024 ** 3));
    const usedMemGb = round1(totalMemGb - freeMemGb);
    const osRam = {
      name: 'System Memory',
      usedGb: usedMemGb,
      availGb: freeMemGb,
      totalGb: totalMemGb,
      loadPct: totalMemGb > 0 ? round1((usedMemGb / totalMemGb) * 100) : null,
      virtual: null
    };

    let cpu = lhm?.cpu || {
      name: cpuSample.model,
      vendor: detectVendor(cpuSample.model, ''),
      brand: resolveBrand({ name: cpuSample.model }),
      tempC: null,
      tempMaxC: null,
      loadPct: cpuSample.loadPct,
      maxLoadPct: null,
      clockMhz: cpuSample.speedMhz,
      avgClockMhz: cpuSample.speedMhz,
      busSpeedMhz: null,
      powerW: null,
      vcoreV: null,
      socV: null,
      threads: [],
      coreClocks: [],
      corePowers: []
    };
    if (cpu && cpu.loadPct === null) {
      cpu = { ...cpu, loadPct: cpuSample.loadPct };
    }
    if (cpu && cpu.clockMhz === null && cpuSample.speedMhz) {
      cpu = { ...cpu, clockMhz: cpuSample.speedMhz };
    }
    if (cpu && cpu.tempC === null && source === 'librehardwaremonitor') {
      elevationRequired = true;
      warnings.push('Temp. da CPU ausente (execute o LibreHardwareMonitor como Administrador)');
    }

    // Merge nvidia-smi fields if LHM/DLL missed powerW or VRAM
    const smiGpu = (!lhm?.gpu || lhm.gpu.powerW === null || lhm.gpu.vramUsedMb === null)
      ? await readNvidiaSmi()
      : null;
    const gpu = lhm?.gpu
      ? {
          ...lhm.gpu,
          powerW: lhm.gpu.powerW ?? smiGpu?.powerW ?? null,
          vramUsedMb: lhm.gpu.vramUsedMb ?? smiGpu?.vramUsedMb ?? null,
          vramFreeMb: lhm.gpu.vramFreeMb ?? smiGpu?.vramFreeMb ?? null,
          vramTotalMb: lhm.gpu.vramTotalMb ?? smiGpu?.vramTotalMb ?? null,
          vramPct: lhm.gpu.vramPct ?? smiGpu?.vramPct ?? null
        }
      : smiGpu;

    const ram = lhm?.ram && lhm.ram.usedGb !== null ? lhm.ram : osRam;
    const disks = lhm?.disks || [];
    const fans = lhm?.fans || [];
    const motherboard = lhm?.motherboard || null;
    const network = lhm?.network || null;
    const interfaces = lhm?.interfaces || [];

    return {
      timestamp: Date.now(),
      platform: process.platform,
      source,
      lhmConnected: source === 'librehardwaremonitor' || source === 'lhm-dll-elevated',
      elevationRequired,
      warnings,
      cpu,
      gpu,
      ram,
      disks,
      volumes,
      fans,
      motherboard,
      network,
      interfaces
    };
  }

  collectMetrics.stop = () => {
    if (dllBridge) dllBridge.stop();
  };

  return collectMetrics;
}
