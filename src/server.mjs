import http from 'node:http';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { createSensorCollector } from './sensors.mjs';
import { createAdbBridge, parseSmartphoneUserAgent } from './adb-bridge.mjs';
import { createHardwareSpecsCollector } from './hardware-specs.mjs';
import { launchElevatedLhm } from './lhm-launcher.mjs';
import { resolveBrand, getBrandBySlug } from './brand-resolver.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 16384) {
      throw new Error('Payload too large');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

/**
 * Discovers physical LAN IPv4 addresses on Windows, Linux, and macOS.
 * @returns {Array<{ interface: string, address: string }>}
 */
export function discoverLanAddresses() {
  const nets = os.networkInterfaces();
  const out = [];
  const virtualRegex = /vethernet|wsl|hyper-v|virtualbox|vmware|docker|br-|virbr|loopback|tap|tun|wireguard|tailscale|zerotier/i;

  for (const [name, list] of Object.entries(nets)) {
    if (!Array.isArray(list) || virtualRegex.test(name)) continue;
    for (const addr of list) {
      const fam = typeof addr.family === 'string' ? addr.family : (addr.family === 4 ? 'IPv4' : '');
      if (fam !== 'IPv4' || addr.internal) continue;
      if (addr.address.startsWith('169.254.')) continue;
      out.push({ interface: name, address: addr.address });
    }
  }

  // Prefer physical home/office LAN ranges (192.168.x.x excluding VirtualBox 192.168.56.x, then 10.x.x.x)
  out.sort((a, b) => {
    const score = (ip) => {
      if (ip.startsWith('192.168.56.')) return -1;
      if (ip.startsWith('192.168.')) return 2;
      if (ip.startsWith('10.')) return 1;
      return 0;
    };
    return score(b.address) - score(a.address);
  });

  return out;
}

/**
 * Creates the Mobile Sensor HTTP/SSE server.
 * @param {{
 *   port?: number,
 *   host?: string,
 *   lhmUrl?: string,
 *   pollMs?: number,
 *   collectMetrics?: (() => Promise<object>) & { stop?: () => void },
 *   collectSpecs?: (force?: boolean) => Promise<object>,
 *   adbBridge?: ReturnType<typeof createAdbBridge>,
 *   elevateLhm?: () => Promise<object>,
 *   publicDir?: string
 * }} [options]
 */
export function createPanelServer(options = {}) {
  const port = Number(options.port ?? process.env.PORT ?? 8787);
  const host = options.host || process.env.HOST || '0.0.0.0';
  const pollMs = options.pollMs || 1000;
  const publicDir = options.publicDir ? path.resolve(options.publicDir) : PUBLIC_DIR;
  const collectMetrics = options.collectMetrics || createSensorCollector({ lhmUrl: options.lhmUrl });
  const collectSpecs = options.collectSpecs || createHardwareSpecsCollector();
  const adbBridge = options.adbBridge || createAdbBridge({ port });
  const elevateLhm = options.elevateLhm || (() => launchElevatedLhm({ lhmUrl: options.lhmUrl }));

  /** @type {Set<http.ServerResponse>} */
  const sseClients = new Set();
  /** @type {Map<string, object>} */
  const connectedDevices = new Map();

  let latestSnapshot = null;
  let pollTimer = null;
  let polling = false;
  let cachedQrUrl = '';
  let cachedQrSvg = '';

  function pruneStaleDevices() {
    const cutoff = Date.now() - 45000;
    for (const [id, dev] of connectedDevices.entries()) {
      if (!dev.activeStream && dev.lastSeenAt < cutoff) {
        connectedDevices.delete(id);
      }
    }
  }

  function getConnectedDevicesList() {
    pruneStaleDevices();
    return [...connectedDevices.values()].sort((a, b) => {
      return Number(Boolean(b.isMobile)) - Number(Boolean(a.isMobile)) || (b.lastSeenAt - a.lastSeenAt);
    });
  }

  function getListeningPort() {
    const addr = server.address();
    return typeof addr === 'object' && addr ? addr.port : port;
  }

  async function buildPhoneStatus() {
    const actualPort = getListeningPort();
    const lanAddrs = discoverLanAddresses();
    const lanUrls = lanAddrs.map((item) => ({
      interface: item.interface,
      ip: item.address,
      url: `http://${item.address}:${actualPort}/`
    }));
    const primaryUrl = lanUrls[0]?.url || `http://127.0.0.1:${actualPort}/`;
    const usbUrl = `http://127.0.0.1:${actualPort}/`;

    if (primaryUrl !== cachedQrUrl || !cachedQrSvg) {
      try {
        cachedQrSvg = await QRCode.toString(primaryUrl, {
          type: 'svg',
          margin: 1,
          color: { dark: '#0B0F17', light: '#F8FAFC' }
        });
        cachedQrUrl = primaryUrl;
      } catch {
        cachedQrSvg = '';
      }
    }

    return {
      port: actualPort,
      host,
      lanAvailable: host === '0.0.0.0' || host === '::',
      primaryUrl,
      usbUrl,
      lanUrls,
      qrSvg: cachedQrSvg,
      adb: adbBridge.getState(),
      clients: getConnectedDevicesList()
    };
  }

  function buildPayload() {
    return {
      ...latestSnapshot,
      adb: adbBridge.getState(),
      clients: getConnectedDevicesList()
    };
  }

  function broadcastSse(eventName, payload) {
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      if (!client.writableEnded) {
        client.write(frame);
      } else {
        sseClients.delete(client);
      }
    }
  }

  async function refreshMetrics() {
    if (polling) return;
    polling = true;
    try {
      latestSnapshot = await collectMetrics();
      if (sseClients.size > 0) {
        broadcastSse('metrics', buildPayload());
      }
    } finally {
      polling = false;
    }
  }

  function extractClientIp(req) {
    const raw = String(req.socket?.remoteAddress || '127.0.0.1');
    return raw.replace(/^::ffff:/, '');
  }

  const server = http.createServer(async (req, res) => {
    try {
      const rawUrl = req.url || '/';
      if (rawUrl.includes('..') || decodeURIComponent(rawUrl).includes('..')) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Forbidden');
      }
      const parsedUrl = new URL(rawUrl, `http://${req.headers.host || '127.0.0.1'}`);
      const pathname = parsedUrl.pathname;

      if (req.method === 'GET' && pathname === '/api/metrics') {
        if (!latestSnapshot) {
          await refreshMetrics();
        }
        return sendJson(res, 200, buildPayload());
      }

      if (req.method === 'GET' && pathname === '/api/specs') {
        const force = parsedUrl.searchParams.get('refresh') === '1';
        const specs = await collectSpecs(force);
        return sendJson(res, 200, specs);
      }

      if (req.method === 'GET' && pathname === '/api/phone') {
        const status = await buildPhoneStatus();
        return sendJson(res, 200, status);
      }

      if (req.method === 'GET' && pathname === '/api/state') {
        return sendJson(res, 200, {
          adb: adbBridge.getState(),
          clients: getConnectedDevicesList()
        });
      }

      if (req.method === 'POST' && pathname === '/api/client-hello') {
        const body = await readJsonBody(req);
        const ip = extractClientIp(req);
        const clientId = String(body.clientId || `${ip}-${req.headers['user-agent'] || 'web'}`).slice(0, 96);
        const uaParsed = parseSmartphoneUserAgent(String(body.userAgent || req.headers['user-agent'] || ''), {
          viewport: body.viewport ? String(body.viewport) : null
        });

        const hintModel = String(body.model || '').trim();
        const hintPlatform = String(body.platform || '').trim();
        const hintPlatformVer = String(body.platformVersion || '').trim();
        const isTouchMobile = Boolean(body.isMobile ?? uaParsed?.isMobile);

        let model = hintModel || uaParsed?.model || 'Navegador Conectado';
        let brand = hintModel ? resolveBrand({ name: hintModel }) : (uaParsed?.brand || null);
        if (!brand && isTouchMobile) {
          if (/iOS|iPhone|iPad/i.test(`${hintPlatform} ${uaParsed?.osName || ''}`)) {
            brand = getBrandBySlug('apple', 'Apple');
          } else {
            brand = getBrandBySlug('android', 'Android');
          }
        }

        let osLabel = uaParsed?.osName || hintPlatform || 'Web';
        if (hintPlatform && hintPlatformVer) {
          if (/^windows$/i.test(hintPlatform)) {
            const major = parseInt(hintPlatformVer.split('.')[0] || '0', 10);
            osLabel = major >= 13 ? 'Windows 11' : (major >= 1 ? 'Windows 10' : 'Windows');
          } else {
            osLabel = `${hintPlatform} ${hintPlatformVer}`;
          }
        }

        const isLocalUsb = ip === '127.0.0.1' || ip === '::1';
        const transport = isLocalUsb
          ? (isTouchMobile ? 'USB (ADB Reverse)' : 'Localhost (PC)')
          : 'Wi-Fi / LAN';

        const prev = connectedDevices.get(clientId);
        const record = {
          id: clientId,
          ip,
          transport,
          isMobile: isTouchMobile,
          model,
          osName: osLabel,
          browser: uaParsed?.browser || 'Browser',
          viewport: body.viewport ? String(body.viewport) : null,
          screen: body.screen ? String(body.screen) : null,
          dpr: Number(body.dpr) || 1,
          orientation: body.orientation ? String(body.orientation) : null,
          brand,
          activeStream: prev?.activeStream ?? false,
          lastSeenAt: Date.now()
        };
        connectedDevices.set(clientId, record);
        broadcastSse('clients', { clients: getConnectedDevicesList(), adb: adbBridge.getState() });
        return sendJson(res, 200, { ok: true, client: record });
      }

      if (req.method === 'POST' && pathname === '/api/elevate-lhm') {
        const result = await elevateLhm();
        if (result.ok) {
          await refreshMetrics();
        }
        return sendJson(res, result.ok ? 200 : 503, {
          ...result,
          lhmConnected: Boolean(latestSnapshot?.lhmConnected),
          source: latestSnapshot?.source || 'fallback'
        });
      }

      if (req.method === 'POST' && pathname === '/api/device') {
        const body = await readJsonBody(req);
        if (typeof adbBridge.setDeviceDisplay !== 'function') {
          return sendJson(res, 501, { ok: false, error: 'device display control unsupported' });
        }
        const result = await adbBridge.setDeviceDisplay(body);
        return sendJson(res, result.ok ? 200 : 503, result);
      }

      if (req.method === 'POST' && pathname === '/api/open-phone') {
        const actualPort = getListeningPort();
        const adbState = adbBridge.getState();
        const lanAddrs = discoverLanAddresses();
        const targetUrl = adbState.reverseActive || lanAddrs.length === 0
          ? `http://127.0.0.1:${actualPort}/`
          : `http://${lanAddrs[0].address}:${actualPort}/`;
        const result = await adbBridge.openInPhoneChrome(targetUrl);
        return sendJson(res, result.ok ? 200 : 503, { ...result, url: targetUrl });
      }

      if (req.method === 'GET' && pathname === '/api/stream') {
        const clientId = parsedUrl.searchParams.get('clientId');
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive'
        });
        res.write('retry: 2000\n');
        sseClients.add(res);

        if (clientId && connectedDevices.has(clientId)) {
          const rec = connectedDevices.get(clientId);
          rec.activeStream = true;
          rec.lastSeenAt = Date.now();
        }

        if (!latestSnapshot) {
          await refreshMetrics();
        }
        res.write(`event: metrics\ndata: ${JSON.stringify(buildPayload())}\n\n`);

        req.on('close', () => {
          sseClients.delete(res);
          if (clientId && connectedDevices.has(clientId)) {
            const rec = connectedDevices.get(clientId);
            rec.activeStream = false;
            rec.lastSeenAt = Date.now();
          }
        });
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return sendJson(res, 405, { error: 'Method Not Allowed' });
      }

      const decodedPath = decodeURIComponent(pathname);
      const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
      const resolvedPath = path.resolve(publicDir, relPath);
      if (!resolvedPath.startsWith(publicDir + path.sep) && resolvedPath !== path.join(publicDir, 'index.html')) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Forbidden');
      }

      try {
        const data = await readFile(resolvedPath);
        const ext = path.extname(resolvedPath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=3600'
        });
        return res.end(req.method === 'HEAD' ? undefined : data);
      } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not Found');
      }
    } catch (err) {
      return sendJson(res, 400, { error: err?.message || 'Bad Request' });
    }
  });

  async function start() {
    await refreshMetrics();
    adbBridge.start();
    pollTimer = setInterval(refreshMetrics, pollMs);
    if (typeof pollTimer.unref === 'function') {
      pollTimer.unref();
    }
    await new Promise((resolve) => server.listen(port, host, resolve));
    return server.address();
  }

  async function stop() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    adbBridge.stop();
    if (typeof collectMetrics.stop === 'function') {
      collectMetrics.stop();
    }
    for (const client of sseClients) {
      client.end();
    }
    sseClients.clear();
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }

  return { server, start, stop, refreshMetrics };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const panel = createPanelServer();
  panel.start().then((addr) => {
    const port = typeof addr === 'object' && addr ? addr.port : 8787;
    const lan = discoverLanAddresses();
    console.log(`[mobile-sensor] Local preview: http://127.0.0.1:${port}/`);
    if (lan.length > 0) {
      console.log(`[mobile-sensor] Wi-Fi LAN URL: http://${lan[0].address}:${port}/ (${lan[0].interface})`);
    }
    console.log('[mobile-sensor] Watching ADB USB reverse, hardware specs, and live sensors...');
  });
}
