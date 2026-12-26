import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createPanelServer } from '../src/server.mjs';

function makeMockBridge() {
  return {
    start() {},
    stop() {},
    getState() {
      return {
        adbAvailable: true,
        connected: true,
        unauthorized: false,
        deviceId: 'test-device',
        reverseActive: true,
        lastError: null,
        deviceInfo: {
          manufacturer: 'Samsung',
          model: 'Samsung SM-S918B',
          androidVersion: '14',
          sdkVersion: 34,
          resolution: '1080x2340',
          densityDpi: 420,
          batteryPct: 92,
          batteryTempC: 31.5,
          brand: { name: 'Samsung', slug: 'samsung', hex: '#1428A0', displayHex: '#858FCE', svgPath: 'M0 0' }
        }
      };
    },
    async openInPhoneChrome() {
      return { ok: true, deviceId: 'test-device' };
    },
    async setDeviceDisplay(body) {
      return { ok: true, applied: [`wm density ${body.density}`] };
    }
  };
}

describe('Panel HTTP/SSE server', () => {
  it('serves Svelte bundle, metrics, specs, phone QR, client recognition, SSE stream, and blocks path traversal', async () => {
    const panel = createPanelServer({
      port: 0,
      host: '127.0.0.1',
      adbBridge: makeMockBridge(),
      elevateLhm: async () => ({ ok: true, connected: true }),
      collectSpecs: async () => ({
        collectedAt: 1700000000000,
        host: { hostname: 'TEST-PC', platform: 'win32', osName: 'Windows 11', osVersion: '10.0', arch: '64-bit', uptimeHours: 4.5, systemModel: null, brand: null },
        cpus: [{ name: 'AMD Ryzen 5 5500', manufacturer: 'AuthenticAMD', cores: 6, threads: 12, maxClockMhz: 4200, currentClockMhz: 3600, l3CacheMb: 16, socket: 'AM4', brand: null }],
        motherboard: { manufacturer: 'Gigabyte', model: 'B450M DS3H V2', version: 'x.x', biosVendor: 'AMI', biosVersion: 'F64', brand: null },
        memoryModules: [{ slot: 'DIMM 1', capacityGb: 16, speedMhz: 3200, manufacturer: 'Kingston', partNumber: 'KF3200', brand: null }],
        gpus: [{ name: 'NVIDIA GeForce GTX 1080', vendor: 'NVIDIA', vramGb: 8, driverVersion: '560.94', activeMode: '1920×1080 @ 144 Hz', deviceId: 'VEN_10DE', brand: null }],
        storage: [{ name: 'NVMe SSD', mediaType: 'SSD', busType: 'NVMe', sizeGb: 500, health: 'Healthy', firmware: '1.0', brand: null }],
        peripherals: { monitors: [], input: [], audio: [], network: [], usb: [] },
        brands: [{ name: 'AMD', slug: 'amd', hex: '#ED1C24', displayHex: '#ED1C24', svgPath: 'M0 0', count: 1, roles: ['Processador'], items: ['AMD Ryzen 5 5500'] }]
      }),
      collectMetrics: async () => ({
        timestamp: 1700000000000,
        source: 'librehardwaremonitor',
        lhmConnected: true,
        elevationRequired: false,
        warnings: [],
        cpu: { name: 'Mock CPU', vendor: 'amd', tempC: 50, tempMaxC: 60, loadPct: 15, maxLoadPct: 24, clockMhz: 3800, avgClockMhz: 3750, busSpeedMhz: 100, powerW: 30, vcoreV: 1.25, socV: 1.05, threads: [{ name: 'T1', loadPct: 15 }], coreClocks: [], corePowers: [] },
        gpu: { name: 'Mock GPU', vendor: 'nvidia', tempC: 45, tempMaxC: 55, hotspotC: 53, loadPct: 10, clockMhz: 1400, memClockMhz: 5005, coreVoltageV: 0.95, fanRpm: 920, fanPct: 25, powerW: 42, powerPct: 23, memCtrlLoadPct: 4, videoLoadPct: 0, vramUsedMb: 1200, vramFreeMb: 6992, vramTotalMb: 8192, vramPct: 14.6, pcieRxMBs: 12, pcieTxMBs: 4 },
        ram: { name: 'RAM', usedGb: 10, availGb: 22, totalGb: 32, loadPct: 31.3, virtual: null },
        disks: [{ name: 'Disk 0', kind: 'nvme', tempC: 36, usedPct: 40, activityPct: 2, freeGb: 300, totalGb: 500, readMBs: 1.2, writeMBs: 0.5, lifePct: 98, powerOnHours: 1200, dataReadGb: 500, dataWrittenGb: 400 }],
        volumes: [{ drive: 'C:', label: 'System', sizeGb: 500, freeGb: 300, usedGb: 200, usedPct: 40 }],
        fans: [{ name: 'CPU Fan', rpm: 1100 }],
        motherboard: { name: 'Board', tempC: 34, temps: [{ name: 'System', tempC: 34 }], voltages: [{ name: '+12V', valV: 12.04 }] },
        network: { name: 'NIC', downMbps: 2.5, upMbps: 0.4, dataDownGb: 1.2, dataUpGb: 0.3 },
        interfaces: [{ name: 'NIC', downMbps: 2.5, upMbps: 0.4, dataDownGb: 1.2, dataUpGb: 0.3 }]
      })
    });

    const addr = await panel.start();
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const homeRes = await fetch(`${base}/`);
      assert.equal(homeRes.status, 200);
      const html = await homeRes.text();
      assert.ok(html.includes('Mobile Sensor'));

      const metricsRes = await fetch(`${base}/api/metrics`);
      assert.equal(metricsRes.status, 200);
      const metrics = await metricsRes.json();
      assert.equal(metrics.cpu.tempC, 50);
      assert.equal(metrics.adb.reverseActive, true);
      assert.equal(metrics.adb.deviceInfo.model, 'Samsung SM-S918B');

      const specsRes = await fetch(`${base}/api/specs`);
      assert.equal(specsRes.status, 200);
      const specs = await specsRes.json();
      assert.equal(specs.host.hostname, 'TEST-PC');
      assert.equal(specs.brands[0].name, 'AMD');

      const helloRes = await fetch(`${base}/api/client-hello`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: 'phone-1',
          userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
          model: 'SM-S928B',
          platform: 'Android',
          platformVersion: '14',
          isMobile: true,
          viewport: '412×915',
          dpr: 3.5,
          orientation: 'portrait'
        })
      });
      assert.equal(helloRes.status, 200);
      const helloJson = await helloRes.json();
      assert.equal(helloJson.client.brand.slug, 'samsung');
      assert.equal(helloJson.client.isMobile, true);

      const phoneRes = await fetch(`${base}/api/phone`);
      assert.equal(phoneRes.status, 200);
      const phoneJson = await phoneRes.json();
      assert.ok(phoneJson.qrSvg.includes('<svg'));
      assert.equal(phoneJson.clients.length, 1);

      const elevateRes = await fetch(`${base}/api/elevate-lhm`, { method: 'POST' });
      assert.equal(elevateRes.status, 200);

      const deviceRes = await fetch(`${base}/api/device`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ density: 280 })
      });
      assert.equal(deviceRes.status, 200);
      const deviceJson = await deviceRes.json();
      assert.equal(deviceJson.ok, true);

      const traversalStatus = await new Promise((resolve, reject) => {
        http.get({ hostname: '127.0.0.1', port: addr.port, path: '/../package.json' }, (r) => {
          r.resume();
          resolve(r.statusCode);
        }).on('error', reject);
      });
      assert.equal(traversalStatus, 403);

      const encodedTraversal = await fetch(`${base}/%2e%2e%5cpackage.json`);
      assert.equal(encodedTraversal.status, 403);

      const ac = new AbortController();
      const sseRes = await fetch(`${base}/api/stream?clientId=phone-1`, { signal: ac.signal });
      assert.equal(sseRes.status, 200);
      const reader = sseRes.body.getReader();
      const firstChunk = await reader.read();
      const text = new TextDecoder().decode(firstChunk.value);
      assert.ok(text.includes('event: metrics'));
      ac.abort();
    } finally {
      await panel.stop();
    }
  });
});
