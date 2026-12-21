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
        deviceId: 'test-device',
        reverseActive: true,
        lastError: null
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
  it('serves HTML, metrics API, theme updates, SSE stream, and rejects path traversal', async () => {
    const panel = createPanelServer({
      port: 0,
      host: '127.0.0.1',
      adbBridge: makeMockBridge(),
      collectMetrics: async () => ({
        timestamp: 1700000000000,
        source: 'librehardwaremonitor',
        lhmConnected: true,
        warnings: [],
        cpu: { name: 'Mock CPU', tempC: 50, tempMaxC: 60, loadPct: 15, clockMhz: 3800, powerW: 30 },
        gpu: { name: 'Mock GPU', tempC: 45, tempMaxC: 55, loadPct: 10, clockMhz: 1400, fanPct: 25, vramUsedMb: 1200, vramTotalMb: 8192, vramPct: 14.6 },
        ram: { name: 'RAM', usedGb: 10, totalGb: 32, loadPct: 31.3 },
        disks: [{ name: 'Disk 0', tempC: 36, usedPct: 40, activityPct: 2 }],
        volumes: [{ drive: 'C:', label: 'System', sizeGb: 500, freeGb: 300, usedGb: 200, usedPct: 40 }],
        fans: [{ name: 'CPU Fan', rpm: 1100 }],
        motherboard: { name: 'Board', tempC: 34 },
        network: { name: 'NIC', downMbps: 2.5, upMbps: 0.4 }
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

      const themeRes = await fetch(`${base}/api/theme`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: 'nvidia', orientation: 'portrait', accent: 'green', bg: 'carbon', fontScale: 'compact' })
      });
      assert.equal(themeRes.status, 200);
      const themeJson = await themeRes.json();
      assert.equal(themeJson.ui.theme, 'nvidia');
      assert.equal(themeJson.ui.orientation, 'portrait');
      assert.equal(themeJson.ui.accent, 'green');
      assert.equal(themeJson.ui.bg, 'carbon');
      assert.equal(themeJson.ui.fontScale, 'compact');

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
      const sseRes = await fetch(`${base}/api/stream`, { signal: ac.signal });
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
