import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSensorNumber,
  parseThroughputMbps,
  parseThroughputMBs,
  parseLhmData,
  createSensorCollector
} from '../src/sensors.mjs';

const LHM_FIXTURE = {
  id: 0,
  Text: 'Sensor',
  Children: [
    {
      id: 1,
      Text: 'DESKTOP-TEST',
      ImageURL: 'images_icon/computer.png',
      Children: [
        {
          id: 2,
          Text: 'Example Mainboard',
          HardwareId: '/lpc/superio',
          ImageURL: 'images_icon/mainboard.png',
          Children: [
            {
              id: 3,
              Text: 'Temperatures',
              Children: [
                { id: 4, Text: 'System', SensorId: '/lpc/superio/temperature/0', Type: 'Temperature', Value: '37,0 °C', RawValue: '37.0 °C' },
                { id: 41, Text: 'VRM MOS', SensorId: '/lpc/superio/temperature/4', Type: 'Temperature', Value: '48,0 °C', RawValue: '48.0 °C' }
              ]
            },
            {
              id: 49,
              Text: 'Voltages',
              Children: [
                { id: 491, Text: '+12V', SensorId: '/lpc/superio/voltage/2', Type: 'Voltage', Value: '11,940 V', RawValue: '11.940 V' }
              ]
            },
            {
              id: 5,
              Text: 'Fans',
              Children: [
                { id: 6, Text: 'CPU Fan', SensorId: '/lpc/superio/fan/0', Type: 'Fan', Value: '1245 RPM', RawValue: '1245 RPM' },
                { id: 7, Text: 'Fan #2', SensorId: '/lpc/superio/fan/1', Type: 'Fan', Value: '0 RPM', RawValue: '0 RPM' }
              ]
            }
          ]
        },
        {
          id: 10,
          Text: 'AMD Ryzen Test CPU',
          HardwareId: '/amdcpu/0',
          ImageURL: 'images_icon/cpu.png',
          Children: [
            {
              id: 11,
              Text: 'Temperatures',
              Children: [
                { id: 12, Text: 'Core (Tctl/Tdie)', SensorId: '/amdcpu/0/temperature/2', Type: 'Temperature', Value: '54,5 °C', RawValue: '54.5 °C', Max: '68,0 °C', RawMax: '68.0 °C' }
              ]
            },
            {
              id: 13,
              Text: 'Load',
              Children: [
                { id: 14, Text: 'CPU Total', SensorId: '/amdcpu/0/load/0', Type: 'Load', Value: '22,4 %', RawValue: '22.4 %' },
                { id: 141, Text: 'CPU Core #1', SensorId: '/amdcpu/0/load/2', Type: 'Load', Value: '18,0 %', RawValue: '18.0 %' },
                { id: 142, Text: 'CPU Core #2', SensorId: '/amdcpu/0/load/3', Type: 'Load', Value: '32,0 %', RawValue: '32.0 %' },
                { id: 143, Text: 'CPU Core #1 Thread #2', SensorId: '/amdcpu/0/load/4', Type: 'Load', Value: '12,0 %', RawValue: '12.0 %' }
              ]
            },
            {
              id: 15,
              Text: 'Clocks',
              Children: [
                { id: 16, Text: 'Core #1', SensorId: '/amdcpu/0/clock/0', Type: 'Clock', Value: '4150 MHz', RawValue: '4150 MHz' }
              ]
            },
            {
              id: 165,
              Text: 'Voltages',
              Children: [
                { id: 166, Text: 'Core (SVI2 TFN)', SensorId: '/amdcpu/0/voltage/0', Type: 'Voltage', Value: '1,285 V', RawValue: '1.285 V' }
              ]
            },
            {
              id: 17,
              Text: 'Powers',
              Children: [
                { id: 18, Text: 'Package', SensorId: '/amdcpu/0/power/0', Type: 'Power', Value: '38,2 W', RawValue: '38.2 W' },
                { id: 181, Text: 'Core #1 (SMU)', SensorId: '/amdcpu/0/power/1', Type: 'Power', Value: '5,4 W', RawValue: '5.4 W' }
              ]
            }
          ]
        },
        {
          id: 19,
          Text: 'Virtual Memory',
          HardwareId: '/vram',
          ImageURL: 'images_icon/ram.png',
          Children: [
            { id: 191, Text: 'Memory', SensorId: '/vram/load/0', Type: 'Load', Value: '60,0 %', RawValue: '60.0 %' },
            { id: 192, Text: 'Memory Used', SensorId: '/vram/data/0', Type: 'Data', Value: '20,0 GB', RawValue: '20.0 GB' },
            { id: 193, Text: 'Memory Available', SensorId: '/vram/data/1', Type: 'Data', Value: '18,0 GB', RawValue: '18.0 GB' }
          ]
        },
        {
          id: 20,
          Text: 'Total Memory',
          HardwareId: '/ram',
          ImageURL: 'images_icon/ram.png',
          Children: [
            { id: 21, Text: 'Memory', SensorId: '/ram/load/0', Type: 'Load', Value: '41,0 %', RawValue: '41.0 %' },
            { id: 22, Text: 'Memory Used', SensorId: '/ram/data/0', Type: 'Data', Value: '13,1 GB', RawValue: '13.1 GB' },
            { id: 23, Text: 'Memory Available', SensorId: '/ram/data/1', Type: 'Data', Value: '18,9 GB', RawValue: '18.9 GB' }
          ]
        },
        {
          id: 30,
          Text: 'NVIDIA GeForce Test',
          HardwareId: '/gpu-nvidia/0',
          ImageURL: 'images_icon/nvidia.png',
          Children: [
            { id: 31, Text: 'GPU Core', SensorId: '/gpu-nvidia/0/temperature/0', Type: 'Temperature', Value: '49,0 °C', RawValue: '49.0 °C', Max: '65,0 °C', RawMax: '65.0 °C' },
            { id: 32, Text: 'GPU Core', SensorId: '/gpu-nvidia/0/load/0', Type: 'Load', Value: '12,0 %', RawValue: '12.0 %' },
            { id: 321, Text: 'GPU Memory Controller', SensorId: '/gpu-nvidia/0/load/1', Type: 'Load', Value: '1,0 %', RawValue: '1.0 %' },
            { id: 322, Text: 'GPU Fan', SensorId: '/gpu-nvidia/0/fan/0', Type: 'Fan', Value: '850 RPM', RawValue: '850 RPM' },
            { id: 33, Text: 'GPU Core', SensorId: '/gpu-nvidia/0/clock/0', Type: 'Clock', Value: '1550 MHz', RawValue: '1550 MHz' },
            { id: 331, Text: 'GPU Memory', SensorId: '/gpu-nvidia/0/clock/1', Type: 'Clock', Value: '5005 MHz', RawValue: '5005 MHz' },
            { id: 332, Text: 'GPU Package', SensorId: '/gpu-nvidia/0/power/0', Type: 'Power', Value: '64,5 W', RawValue: '64.5 W' },
            { id: 34, Text: 'GPU Fan', SensorId: '/gpu-nvidia/0/control/0', Type: 'Control', Value: '30,0 %', RawValue: '30.0 %' },
            { id: 35, Text: 'GPU Memory Used', SensorId: '/gpu-nvidia/0/smalldata/1', Type: 'SmallData', Value: '1800 MB', RawValue: '1800 MB' },
            { id: 36, Text: 'GPU Memory Total', SensorId: '/gpu-nvidia/0/smalldata/2', Type: 'SmallData', Value: '8192 MB', RawValue: '8192 MB' }
          ]
        },
        {
          id: 40,
          Text: 'NVMe SSD 1TB\u0000\u0000\u0000',
          HardwareId: '/nvme/0',
          ImageURL: 'images_icon/hdd.png',
          Children: [
            { id: 41, Text: 'Composite Temperature', SensorId: '/nvme/0/temperature/0', Type: 'Temperature', Value: '41,0 °C', RawValue: '41.0 °C' },
            { id: 42, Text: 'Used Space', SensorId: '/nvme/0/load/0', Type: 'Load', Value: '52,0 %', RawValue: '52.0 %' },
            { id: 43, Text: 'Total Activity', SensorId: '/nvme/0/load/31', Type: 'Load', Value: '3,0 %', RawValue: '3.0 %' },
            { id: 44, Text: 'Life', SensorId: '/nvme/0/level/0', Type: 'Level', Value: '88,0 %', RawValue: '88.0 %' },
            { id: 45, Text: 'Write Rate', SensorId: '/nvme/0/throughput/1', Type: 'Throughput', Value: '2,0 MB/s', RawValue: '2097152 B/s' }
          ]
        },
        {
          id: 49,
          Text: 'Bluetooth Network Connection',
          HardwareId: '/nic/bt0',
          ImageURL: 'images_icon/nic.png',
          Children: [
            { id: 491, Text: 'Download Speed', SensorId: '/nic/bt0/throughput/8', Type: 'Throughput', Value: '0,0 KB/s', RawValue: '0 B/s' },
            { id: 492, Text: 'Upload Speed', SensorId: '/nic/bt0/throughput/7', Type: 'Throughput', Value: '0,0 KB/s', RawValue: '0 B/s' }
          ]
        },
        {
          id: 50,
          Text: 'Ethernet',
          HardwareId: '/nic/eth0',
          ImageURL: 'images_icon/nic.png',
          Children: [
            { id: 51, Text: 'Download Speed', SensorId: '/nic/eth0/throughput/7', Type: 'Throughput', Value: '512,0 KB/s', RawValue: '524288' },
            { id: 52, Text: 'Upload Speed', SensorId: '/nic/eth0/throughput/8', Type: 'Throughput', Value: '1,5 MB/s', RawValue: '1572864' },
            { id: 53, Text: 'Data Downloaded', SensorId: '/nic/eth0/data/3', Type: 'Data', Value: '14,5 GB', RawValue: '14.5 GB' }
          ]
        }
      ]
    }
  ]
};

describe('parseSensorNumber', () => {
  it('parses localized commas, units, and raw numbers', () => {
    assert.equal(parseSensorNumber('54,5 °C'), 54.5);
    assert.equal(parseSensorNumber('1800 MB'), 1800);
    assert.equal(parseSensorNumber(42.3), 42.3);
    assert.equal(parseSensorNumber('--'), null);
  });
});

describe('parseThroughputMbps', () => {
  it('normalizes KB/s and MB/s into Mbps and MB/s', () => {
    assert.equal(parseThroughputMbps('512,0 KB/s'), 4);
    assert.equal(parseThroughputMbps('1,5 MB/s'), 12);
    assert.equal(parseThroughputMBs('512,0 KB/s'), 0.5);
  });
});

describe('parseLhmData', () => {
  it('extracts CPU, GPU, RAM, Disks, Fans, Motherboard, and Network dynamically', () => {
    const parsed = parseLhmData(LHM_FIXTURE);
    assert.equal(parsed.cpu.name, 'AMD Ryzen Test CPU');
    assert.equal(parsed.cpu.vendor, 'amd');
    assert.equal(parsed.cpu.tempC, 54.5);
    assert.equal(parsed.cpu.tempMaxC, 68);
    assert.equal(parsed.cpu.loadPct, 22.4);
    assert.equal(parsed.cpu.clockMhz, 4150);
    assert.equal(parsed.cpu.powerW, 38.2);
    assert.equal(parsed.cpu.vcoreV, 1.29);
    assert.equal(parsed.cpu.threads.length, 3);
    assert.equal(parsed.cpu.threads[2].name, 'C1T2');
    assert.equal(parsed.cpu.corePowers[0].watts, 5.4);

    assert.equal(parsed.gpu.name, 'NVIDIA GeForce Test');
    assert.equal(parsed.gpu.vendor, 'nvidia');
    assert.equal(parsed.gpu.tempC, 49);
    assert.equal(parsed.gpu.memClockMhz, 5005);
    assert.equal(parsed.gpu.powerW, 64.5);
    assert.equal(parsed.gpu.vramUsedMb, 1800);
    assert.equal(parsed.gpu.vramTotalMb, 8192);
    assert.equal(parsed.gpu.vramPct, 22);

    assert.equal(parsed.ram.usedGb, 13.1);
    assert.equal(parsed.ram.totalGb, 32);
    assert.equal(parsed.ram.loadPct, 41);
    assert.equal(parsed.ram.virtual.usedGb, 20);

    assert.equal(parsed.disks.length, 1);
    assert.equal(parsed.disks[0].name, 'NVMe SSD 1TB');
    assert.equal(parsed.disks[0].kind, 'nvme');
    assert.equal(parsed.disks[0].tempC, 41);
    assert.equal(parsed.disks[0].usedPct, 52);
    assert.equal(parsed.disks[0].lifePct, 88);
    assert.equal(parsed.disks[0].writeMBs, 2);

    assert.equal(parsed.fans.length, 2);
    assert.equal(parsed.fans[0].rpm, 1245);
    assert.equal(parsed.fans[1].rpm, 850);
    assert.equal(parsed.motherboard.tempC, 37);
    assert.equal(parsed.motherboard.temps.length, 2);
    assert.equal(parsed.motherboard.voltages[0].valV, 11.94);
    assert.equal(parsed.network.name, 'Ethernet');
    assert.equal(parsed.network.downMbps, 4);
    assert.equal(parsed.network.upMbps, 12);
    assert.equal(parsed.network.dataDownGb, 14.5);
  });
});

describe('createSensorCollector', () => {
  it('uses LibreHardwareMonitor when reachable and falls back cleanly when unreachable', async () => {
    const liveCollector = createSensorCollector({
      fetchImpl: async () => ({ ok: true, json: async () => LHM_FIXTURE })
    });
    const live = await liveCollector();
    assert.equal(live.lhmConnected, true);
    assert.equal(live.cpu.tempC, 54.5);

    const fallbackCollector = createSensorCollector({
      fetchImpl: async () => {
        throw new Error('ECONNREFUSED');
      }
    });
    const fb = await fallbackCollector();
    assert.equal(fb.lhmConnected, false);
    assert.equal(fb.source, 'fallback');
    assert.ok(fb.warnings.length > 0);
    assert.ok(fb.ram.totalGb > 0);
  });
});
