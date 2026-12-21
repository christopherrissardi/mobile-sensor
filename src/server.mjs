import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSensorCollector } from './sensors.mjs';
import { createAdbBridge } from './adb-bridge.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

const VALID_THEMES = new Set(['amd', 'nvidia', 'turing', 'aida']);
const VALID_ORIENTATIONS = new Set(['auto', 'landscape', 'portrait']);
const VALID_ACCENTS = new Set(['auto', 'red', 'green', 'cyan', 'amber', 'violet', 'ice']);
const VALID_BACKGROUNDS = new Set(['oled', 'carbon', 'navy']);
const VALID_SCALES = new Set(['compact', 'normal', 'large']);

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
    if (total > 8192) {
      throw new Error('Payload too large');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

/**
 * Creates the Mobile Sensor HTTP/SSE server without starting network listeners automatically.
 * @param {{
 *   port?: number,
 *   host?: string,
 *   lhmUrl?: string,
 *   pollMs?: number,
 *   collectMetrics?: () => Promise<object>,
 *   adbBridge?: ReturnType<typeof createAdbBridge>,
 *   publicDir?: string
 * }} [options]
 */
export function createPanelServer(options = {}) {
  const port = Number(options.port ?? process.env.PORT ?? 8787);
  const host = options.host || process.env.HOST || '127.0.0.1';
  const pollMs = options.pollMs || 1000;
  const publicDir = options.publicDir ? path.resolve(options.publicDir) : PUBLIC_DIR;
  const collectMetrics = options.collectMetrics || createSensorCollector({ lhmUrl: options.lhmUrl });
  const adbBridge = options.adbBridge || createAdbBridge({ port });

  const uiState = {
    theme: 'amd',
    orientation: 'auto',
    accent: 'auto',
    bg: 'oled',
    fontScale: 'normal'
  };

  /** @type {Set<http.ServerResponse>} */
  const sseClients = new Set();
  let latestSnapshot = null;
  let pollTimer = null;
  let polling = false;

  function buildPayload() {
    return {
      ...latestSnapshot,
      ui: { ...uiState },
      adb: adbBridge.getState()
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

      if (req.method === 'GET' && pathname === '/api/state') {
        return sendJson(res, 200, {
          ui: { ...uiState },
          adb: adbBridge.getState()
        });
      }

      if (req.method === 'POST' && pathname === '/api/theme') {
        const body = await readJsonBody(req);
        if (body.theme && VALID_THEMES.has(body.theme)) {
          uiState.theme = body.theme;
        }
        if (body.orientation && VALID_ORIENTATIONS.has(body.orientation)) {
          uiState.orientation = body.orientation;
        }
        if (body.accent && VALID_ACCENTS.has(body.accent)) {
          uiState.accent = body.accent;
        }
        if (body.bg && VALID_BACKGROUNDS.has(body.bg)) {
          uiState.bg = body.bg;
        }
        if (body.fontScale && VALID_SCALES.has(body.fontScale)) {
          uiState.fontScale = body.fontScale;
        }
        broadcastSse('ui', { ...uiState });
        return sendJson(res, 200, { ok: true, ui: { ...uiState } });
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
        const result = await adbBridge.openInPhoneChrome(`http://127.0.0.1:${port}/`);
        return sendJson(res, result.ok ? 200 : 503, result);
      }

      if (req.method === 'GET' && pathname === '/api/stream') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive'
        });
        res.write(`retry: 2000\n`);
        sseClients.add(res);
        if (!latestSnapshot) {
          await refreshMetrics();
        }
        res.write(`event: metrics\ndata: ${JSON.stringify(buildPayload())}\n\n`);
        req.on('close', () => {
          sseClients.delete(res);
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
          'Cache-Control': 'no-store'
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
    for (const client of sseClients) {
      client.end();
    }
    sseClients.clear();
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }

  return { server, start, stop, refreshMetrics, getUiState: () => ({ ...uiState }) };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const panel = createPanelServer();
  panel.start().then((addr) => {
    const port = typeof addr === 'object' && addr ? addr.port : 8787;
    console.log(`[mobile-sensor] Listening on http://${host}:${port}`);
    console.log('[mobile-sensor] Watching ADB USB reverse and sensors...');
  });
}
