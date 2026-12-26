import { readdir, readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { resolveBrand } from './brand-resolver.mjs';

const execFileAsync = promisify(execFile);

function round1(v) {
  return v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 10) / 10;
}

function round2(v) {
  return v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 100) / 100;
}

async function safeRead(filePath) {
  try {
    return (await readFile(filePath, 'utf8')).trim();
  } catch {
    return null;
  }
}

/**
 * Stateful Linux native sensor collector using `/sys/class/hwmon`, `/proc/stat`,
 * `/proc/cpuinfo`, `/proc/meminfo`, `/proc/net/dev`, and `df -kP`.
 */
export function createLinuxSensorCollector() {
  /** @type {Map<string, { idle: number, total: number }>} */
  let prevCpu = new Map();
  /** @type {{ at: number, interfaces: Map<string, { rx: number, tx: number }> } | null} */
  let prevNet = null;
  let lastVolumesAt = 0;
  let cachedVolumes = [];

  async function sampleProcCpu() {
    const statRaw = await safeRead('/proc/stat');
    const cpuInfoRaw = await safeRead('/proc/cpuinfo');

    let model = 'Linux Processor';
    const coreClocks = [];
    if (cpuInfoRaw) {
      const blocks = cpuInfoRaw.split(/\n\n+/);
      blocks.forEach((blk, idx) => {
        const nameMatch = blk.match(/^model name\s*:\s*(.+)$/m);
        if (nameMatch && model === 'Linux Processor') {
          model = nameMatch[1].trim();
        }
        const mhzMatch = blk.match(/^cpu MHz\s*:\s*([\d.]+)$/m);
        if (mhzMatch) {
          coreClocks.push({
            name: `C${idx + 1}`,
            mhz: Math.round(Number(mhzMatch[1]))
          });
        }
      });
    }

    let totalLoadPct = null;
    const threads = [];
    if (statRaw) {
      const nextMap = new Map();
      for (const line of statRaw.split('\n')) {
        const m = line.match(/^(cpu\d*)\s+(.+)$/);
        if (!m) continue;
        const key = m[1];
        const nums = m[2].trim().split(/\s+/).map(Number);
        const idle = (nums[3] || 0) + (nums[4] || 0);
        const total = nums.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
        nextMap.set(key, { idle, total });

        const prev = prevCpu.get(key);
        if (prev && total > prev.total) {
          const pct = round1(((total - prev.total - (idle - prev.idle)) / (total - prev.total)) * 100);
          if (key === 'cpu') {
            totalLoadPct = pct;
          } else {
            const idx = Number(key.replace('cpu', '')) + 1;
            threads.push({ name: `T${idx}`, loadPct: pct });
          }
        }
      }
      prevCpu = nextMap;
    }

    const maxLoadPct = threads.length > 0
      ? Math.max(...threads.map((t) => t.loadPct ?? 0))
      : totalLoadPct;
    const clockMhz = coreClocks.length > 0
      ? Math.max(...coreClocks.map((c) => c.mhz))
      : null;
    const avgClockMhz = coreClocks.length > 0
      ? Math.round(coreClocks.reduce((acc, c) => acc + c.mhz, 0) / coreClocks.length)
      : null;

    return {
      model,
      totalLoadPct,
      maxLoadPct,
      clockMhz,
      avgClockMhz,
      threads,
      coreClocks
    };
  }

  async function readHwmon() {
    const result = {
      cpuTempC: null,
      cpuTempMaxC: null,
      cpuPowerW: null,
      cpuVcoreV: null,
      gpu: null,
      disks: [],
      fans: [],
      mbTemps: [],
      mbVoltages: []
    };

    let entries = [];
    try {
      entries = await readdir('/sys/class/hwmon');
    } catch {
      return result;
    }

    for (const dir of entries) {
      const base = path.join('/sys/class/hwmon', dir);
      const chipName = ((await safeRead(path.join(base, 'name'))) || '').toLowerCase();
      let files = [];
      try {
        files = await readdir(base);
      } catch {
        continue;
      }

      const temps = [];
      for (const f of files.filter((x) => /^temp\d+_input$/.test(x))) {
        const prefix = f.replace('_input', '');
        const raw = Number(await safeRead(path.join(base, f)));
        if (!Number.isFinite(raw) || raw <= 0) continue;
        const tempC = round1(raw / 1000);
        if (tempC === null || tempC > 135) continue;
        const label = (await safeRead(path.join(base, `${prefix}_label`))) || prefix;
        const maxRaw = Number(await safeRead(path.join(base, `${prefix}_max`)));
        const maxC = Number.isFinite(maxRaw) && maxRaw > 0 && maxRaw < 150000 ? round1(maxRaw / 1000) : null;
        temps.push({ label, tempC, maxC });
      }

      for (const f of files.filter((x) => /^fan\d+_input$/.test(x))) {
        const prefix = f.replace('_input', '');
        const rpm = Number(await safeRead(path.join(base, f)));
        if (Number.isFinite(rpm) && rpm > 0) {
          const label = (await safeRead(path.join(base, `${prefix}_label`))) || `${chipName || 'Sys'} ${prefix}`;
          result.fans.push({ name: label, rpm: Math.round(rpm) });
        }
      }

      if (/k10temp|zenpower|coretemp|cpu_thermal|acpitz/.test(chipName)) {
        const primary =
          temps.find((t) => /tctl|tdie|package/i.test(t.label)) ||
          temps[0];
        if (primary && (result.cpuTempC === null || /k10temp|zenpower|coretemp/.test(chipName))) {
          result.cpuTempC = primary.tempC;
          result.cpuTempMaxC = primary.maxC;
        }
        const pwrRaw = Number(
          (await safeRead(path.join(base, 'power1_average'))) ||
          (await safeRead(path.join(base, 'power1_input')))
        );
        if (Number.isFinite(pwrRaw) && pwrRaw > 0) {
          result.cpuPowerW = round1(pwrRaw / 1_000_000);
        }
      } else if (/amdgpu|radeon|nouveau|i915|xe/.test(chipName)) {
        const edge = temps.find((t) => /edge|gpu/i.test(t.label)) || temps[0];
        const hotspot = temps.find((t) => /junction|hotspot|mem/i.test(t.label));
        const pwrRaw = Number(
          (await safeRead(path.join(base, 'power1_average'))) ||
          (await safeRead(path.join(base, 'power1_input')))
        );
        const gpuName = chipName.includes('amdgpu') ? 'AMD Radeon GPU' : (chipName.includes('i915') || chipName.includes('xe') ? 'Intel Graphics' : 'Linux GPU');
        result.gpu = {
          name: gpuName,
          vendor: chipName.includes('amd') || chipName.includes('radeon') ? 'amd' : (chipName.includes('i915') || chipName.includes('xe') ? 'intel' : 'generic'),
          brand: resolveBrand({ name: gpuName }),
          tempC: edge ? edge.tempC : null,
          tempMaxC: edge ? edge.maxC : null,
          hotspotC: hotspot ? hotspot.tempC : null,
          loadPct: null,
          clockMhz: null,
          memClockMhz: null,
          coreVoltageV: null,
          fanRpm: null,
          fanPct: null,
          powerW: Number.isFinite(pwrRaw) && pwrRaw > 0 ? round1(pwrRaw / 1_000_000) : null,
          powerPct: null,
          memCtrlLoadPct: null,
          videoLoadPct: null,
          vramUsedMb: null,
          vramFreeMb: null,
          vramTotalMb: null,
          vramPct: null,
          pcieRxMBs: null,
          pcieTxMBs: null
        };
      } else if (/nvme|drivetemp/.test(chipName)) {
        const primary = temps.find((t) => /composite/i.test(t.label)) || temps[0];
        const model = (await safeRead(path.join(base, 'device', 'model'))) || chipName.toUpperCase();
        result.disks.push({
          name: model,
          brand: resolveBrand({ name: model }),
          kind: chipName.includes('nvme') ? 'nvme' : 'hdd',
          tempC: primary ? primary.tempC : null,
          usedPct: null,
          activityPct: null,
          freeGb: null,
          totalGb: null,
          readMBs: null,
          writeMBs: null,
          lifePct: null,
          powerOnHours: null,
          dataReadGb: null,
          dataWrittenGb: null
        });
      } else {
        for (const t of temps) {
          result.mbTemps.push({ name: `${chipName} ${t.label}`.trim(), tempC: t.tempC });
        }
        for (const f of files.filter((x) => /^in\d+_input$/.test(x))) {
          const prefix = f.replace('_input', '');
          const mv = Number(await safeRead(path.join(base, f)));
          if (Number.isFinite(mv) && mv > 0) {
            const label = (await safeRead(path.join(base, `${prefix}_label`))) || prefix;
            result.mbVoltages.push({ name: label, valV: round2(mv / 1000) });
          }
        }
      }
    }

    return result;
  }

  async function readMemInfo() {
    const raw = await safeRead('/proc/meminfo');
    if (!raw) return null;
    const getKb = (key) => {
      const m = raw.match(new RegExp(`^${key}:\\s+(\\d+)`, 'm'));
      return m ? Number(m[1]) : null;
    };
    const totalKb = getKb('MemTotal');
    const availKb = getKb('MemAvailable') ?? getKb('MemFree');
    const swapTotalKb = getKb('SwapTotal');
    const swapFreeKb = getKb('SwapFree');
    if (!totalKb) return null;

    const totalGb = round1(totalKb / (1024 * 1024));
    const availGb = round1((availKb || 0) / (1024 * 1024));
    const usedGb = round1(Math.max(0, totalGb - availGb));
    const loadPct = totalGb > 0 ? round1((usedGb / totalGb) * 100) : null;

    let virtual = null;
    if (swapTotalKb && swapTotalKb > 0) {
      const swapTotalGb = round1(swapTotalKb / (1024 * 1024));
      const swapUsedGb = round1(Math.max(0, swapTotalKb - (swapFreeKb || 0)) / (1024 * 1024));
      virtual = {
        usedGb: round1(usedGb + swapUsedGb),
        totalGb: round1(totalGb + swapTotalGb),
        loadPct: round1(((usedGb + swapUsedGb) / (totalGb + swapTotalGb)) * 100)
      };
    }

    return {
      name: 'System Memory',
      usedGb,
      availGb,
      totalGb,
      loadPct,
      virtual
    };
  }

  async function readNetDev() {
    const raw = await safeRead('/proc/net/dev');
    if (!raw) return { network: null, interfaces: [] };
    const now = Date.now();
    const dtSec = prevNet ? Math.max(0.2, (now - prevNet.at) / 1000) : 0;
    const nextMap = new Map();
    const interfaces = [];
    let best = null;
    let bestScore = -1;

    for (const line of raw.split('\n').slice(2)) {
      const m = line.trim().match(/^([^:]+):\s*(.+)$/);
      if (!m) continue;
      const iface = m[1].trim();
      if (iface === 'lo' || /^(veth|docker|br-|virbr)/.test(iface)) continue;
      const cols = m[2].trim().split(/\s+/).map(Number);
      const rx = cols[0] || 0;
      const tx = cols[8] || 0;
      nextMap.set(iface, { rx, tx });

      const prev = prevNet?.interfaces.get(iface);
      const downMbps = prev && dtSec > 0 ? round1((Math.max(0, rx - prev.rx) * 8) / (dtSec * 1024 * 1024)) : 0;
      const upMbps = prev && dtSec > 0 ? round1((Math.max(0, tx - prev.tx) * 8) / (dtSec * 1024 * 1024)) : 0;
      const dataDownGb = round2(rx / (1024 ** 3));
      const dataUpGb = round2(tx / (1024 ** 3));

      const item = { name: iface, downMbps, upMbps, dataDownGb, dataUpGb };
      interfaces.push(item);

      const score = (downMbps || 0) + (upMbps || 0) + ((dataDownGb || 0) > 0 ? 0.01 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { ...item, utilizationPct: null };
      }
    }

    prevNet = { at: now, interfaces: nextMap };
    return { network: best, interfaces };
  }

  async function readVolumes() {
    if (Date.now() - lastVolumesAt < 10000 && cachedVolumes.length > 0) {
      return cachedVolumes;
    }
    try {
      const { stdout } = await execFileAsync('df', ['-kP'], { timeout: 2500 });
      const vols = [];
      for (const line of stdout.trim().split('\n').slice(1)) {
        const cols = line.trim().split(/\s+/);
        if (cols.length < 6 || !cols[0].startsWith('/dev/')) continue;
        if (/^\/(snap|boot\/efi|run)/.test(cols[5])) continue;
        const sizeGb = round1(Number(cols[1]) / (1024 * 1024)) || 0;
        const usedGb = round1(Number(cols[2]) / (1024 * 1024)) || 0;
        const freeGb = round1(Number(cols[3]) / (1024 * 1024)) || 0;
        if (sizeGb <= 0.5) continue;
        vols.push({
          drive: cols[5],
          label: path.basename(cols[0]),
          sizeGb,
          freeGb,
          usedGb,
          usedPct: sizeGb > 0 ? round1((usedGb / sizeGb) * 100) : null
        });
      }
      cachedVolumes = vols;
      lastVolumesAt = Date.now();
    } catch {
      // Ignore df failure
    }
    return cachedVolumes;
  }

  return async function collectLinuxMetrics(readNvidiaSmi) {
    const [cpuProc, hwmon, ram, net, volumes, boardVendor, boardName] = await Promise.all([
      sampleProcCpu(),
      readHwmon(),
      readMemInfo(),
      readNetDev(),
      readVolumes(),
      safeRead('/sys/class/dmi/id/board_vendor'),
      safeRead('/sys/class/dmi/id/board_name')
    ]);

    const nvidiaGpu = await readNvidiaSmi();
    const gpu = nvidiaGpu || hwmon.gpu;
    const mbFullName = [boardVendor, boardName].filter(Boolean).join(' ').trim() || 'Linux Mainboard';

    return {
      source: 'linux-hwmon',
      lhmConnected: true,
      elevationRequired: false,
      warnings: [],
      cpu: {
        name: cpuProc.model,
        vendor: /amd|ryzen|epyc/i.test(cpuProc.model) ? 'amd' : (/intel/i.test(cpuProc.model) ? 'intel' : 'generic'),
        brand: resolveBrand({ name: cpuProc.model }),
        tempC: hwmon.cpuTempC,
        tempMaxC: hwmon.cpuTempMaxC,
        loadPct: cpuProc.totalLoadPct,
        maxLoadPct: cpuProc.maxLoadPct,
        clockMhz: cpuProc.clockMhz,
        avgClockMhz: cpuProc.avgClockMhz,
        busSpeedMhz: null,
        powerW: hwmon.cpuPowerW,
        vcoreV: hwmon.cpuVcoreV,
        socV: null,
        threads: cpuProc.threads,
        coreClocks: cpuProc.coreClocks,
        corePowers: []
      },
      gpu,
      ram,
      disks: hwmon.disks,
      volumes,
      fans: hwmon.fans,
      motherboard: {
        name: mbFullName,
        brand: resolveBrand({ name: boardName || '', manufacturer: boardVendor || '' }),
        tempC: hwmon.mbTemps[0]?.tempC ?? null,
        temps: hwmon.mbTemps,
        voltages: hwmon.mbVoltages
      },
      network: net.network,
      interfaces: net.interfaces
    };
  };
}
