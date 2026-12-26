import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { resolveBrand, getBrandBySlug } from './brand-resolver.mjs';

const execFileAsync = promisify(execFile);

function getCandidateAdbPaths() {
  if (process.platform === 'win32') {
    return [
      path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk', 'platform-tools', 'adb.exe'),
      path.join(
        process.env.LOCALAPPDATA || '',
        'Microsoft',
        'WinGet',
        'Packages',
        'Google.PlatformTools_Microsoft.Winget.Source_8wekyb3d8bbwe',
        'platform-tools',
        'adb.exe'
      ),
      'C:\\platform-tools\\adb.exe',
      'C:\\adb\\adb.exe'
    ];
  }
  const home = os.homedir();
  return [
    path.join(home, 'Android', 'Sdk', 'platform-tools', 'adb'),
    path.join(home, 'Library', 'Android', 'sdk', 'platform-tools', 'adb'),
    '/usr/bin/adb',
    '/usr/local/bin/adb',
    '/opt/android-sdk/platform-tools/adb'
  ];
}

/**
 * Resolves `adb` executable cross-platform (Windows, Linux, macOS).
 * @returns {Promise<string | null>}
 */
export async function resolveAdbPath() {
  const finder = process.platform === 'win32' ? 'where.exe' : 'which';
  try {
    const { stdout } = await execFileAsync(finder, ['adb'], { timeout: 2000, windowsHide: true });
    const first = stdout.trim().split(/\r?\n/)[0]?.trim();
    if (first && existsSync(first)) {
      return first;
    }
  } catch {
    // Fall back to standard installation directories
  }
  for (const candidate of getCandidateAdbPaths()) {
    if (candidate && existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

/**
 * Parses smartphone User-Agent / Client-Hint strings from browsers connected via Wi-Fi LAN or USB.
 * Recognizes Android models (Samsung SM-*, Xiaomi/Redmi/POCO, Motorola, Pixel, ASUS, OnePlus, etc.) and iPhones/iPads.
 * @param {string} ua
 * @param {{ viewport?: string }} [meta]
 */
export function parseSmartphoneUserAgent(ua, meta = {}) {
  const raw = String(ua || '');
  if (!raw) return null;

  const isAndroid = /Android/i.test(raw);
  const isIphone = /iPhone/i.test(raw);
  const isIpad = /iPad/i.test(raw);
  const isMobile = isAndroid || isIphone || isIpad || /Mobile/i.test(raw);

  let osName = 'Navegador Desktop';
  let model = 'Cliente Web';
  let brand = null;

  if (isIphone || isIpad) {
    const iosMatch = raw.match(/OS\s+(\d+[_\d]*)/i);
    const ver = iosMatch ? iosMatch[1].replace(/_/g, '.') : '';
    osName = `${isIpad ? 'iPadOS' : 'iOS'} ${ver}`.trim();
    model = isIpad ? 'Apple iPad' : 'Apple iPhone';
    brand = getBrandBySlug('apple', 'Apple');
  } else if (isAndroid) {
    const verMatch = raw.match(/Android\s+([\d.]+)/i);
    osName = `Android ${verMatch ? verMatch[1] : ''}`.trim();
    // Extract Android Build token: e.g. "Android 14; SM-S918B" or "Android 10; K" (UA reduction)
    const modelMatch = raw.match(/Android\s+[\d.]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
    const token = modelMatch ? modelMatch[1].trim() : '';
    if (token && token !== 'K' && token.length > 1) {
      model = token;
      brand = resolveBrand({ name: token });
    } else {
      model = 'Smartphone Android';
    }
    if (!brand) {
      brand = getBrandBySlug('android', 'Android');
    }
  } else {
    if (/Windows/i.test(raw)) osName = 'Windows';
    else if (/Linux/i.test(raw)) osName = 'Linux';
    else if (/Macintosh/i.test(raw)) osName = 'macOS';
    brand = resolveBrand({ name: osName });
  }

  let browser = 'Navegador';
  if (/EdgA?\//i.test(raw)) browser = 'Edge';
  else if (/SamsungBrowser\//i.test(raw)) browser = 'Samsung Internet';
  else if (/OPR\/|Opera/i.test(raw)) browser = 'Opera';
  else if (/Firefox\/|FxiOS\//i.test(raw)) browser = 'Firefox';
  else if (/Chrome\/|CriOS\//i.test(raw)) browser = 'Chrome';
  else if (/Safari\//i.test(raw)) browser = 'Safari';

  return {
    isMobile,
    model,
    osName,
    browser,
    viewport: meta.viewport || null,
    brand
  };
}

/**
 * Creates a resilient cross-platform background ADB reverse watcher & USB smartphone inspector.
 * @param {{ port: number, pollMs?: number }} options
 */
export function createAdbBridge(options) {
  const port = options.port;
  const pollMs = options.pollMs || 4000;

  const state = {
    adbAvailable: false,
    adbPath: null,
    connected: false,
    unauthorized: false,
    deviceId: null,
    reverseActive: false,
    lastError: null,
    deviceInfo: null
  };

  let timer = null;
  let busy = false;
  let lastInspectedDeviceId = null;
  let lastInspectAt = 0;

  async function inspectUsbPhone(adbPath, deviceId) {
    const now = Date.now();
    if (deviceId === lastInspectedDeviceId && state.deviceInfo && now - lastInspectAt < 15000) {
      return state.deviceInfo;
    }
    try {
      const cmd = [
        'getprop ro.product.manufacturer',
        'getprop ro.product.brand',
        'getprop ro.product.model',
        'getprop ro.build.version.release',
        'getprop ro.build.version.sdk',
        'wm size',
        'wm density',
        'dumpsys battery'
      ].join('; echo "---SEP---"; ');

      const { stdout } = await execFileAsync(adbPath, ['-s', deviceId, 'shell', cmd], {
        timeout: 3500,
        windowsHide: true
      });
      const parts = stdout.split('---SEP---').map((s) => s.trim());
      const manufacturer = parts[0] || '';
      const brandProp = parts[1] || '';
      const model = parts[2] || deviceId;
      const androidVer = parts[3] || '';
      const sdkVer = parts[4] || '';
      const sizeRaw = parts[5] || '';
      const densityRaw = parts[6] || '';
      const batteryRaw = parts[7] || '';

      const sizeMatch = sizeRaw.match(/Override size:\s*(\S+)|Physical size:\s*(\S+)/i);
      const densityMatch = densityRaw.match(/Override density:\s*(\d+)|Physical density:\s*(\d+)/i);
      const levelMatch = batteryRaw.match(/level:\s*(\d+)/i);
      const tempMatch = batteryRaw.match(/temperature:\s*(\d+)/i);

      const brand =
        resolveBrand({ name: `${brandProp} ${model}`, manufacturer }) ||
        getBrandBySlug('android', 'Android');

      const displayModel =
        manufacturer && !model.toLowerCase().startsWith(manufacturer.toLowerCase())
          ? `${manufacturer} ${model}`
          : model;

      lastInspectedDeviceId = deviceId;
      lastInspectAt = now;
      return {
        manufacturer: manufacturer || null,
        model: displayModel,
        androidVersion: androidVer || null,
        sdkVersion: sdkVer ? Number(sdkVer) : null,
        resolution: sizeMatch ? (sizeMatch[1] || sizeMatch[2]) : null,
        densityDpi: densityMatch ? Number(densityMatch[1] || densityMatch[2]) : null,
        batteryPct: levelMatch ? Number(levelMatch[1]) : null,
        batteryTempC: tempMatch ? Math.round((Number(tempMatch[1]) / 10) * 10) / 10 : null,
        brand
      };
    } catch {
      return state.deviceInfo;
    }
  }

  async function syncOnce() {
    if (busy) return state;
    busy = true;
    try {
      if (!state.adbPath) {
        state.adbPath = await resolveAdbPath();
        state.adbAvailable = Boolean(state.adbPath);
      }
      if (!state.adbPath) {
        state.connected = false;
        state.unauthorized = false;
        state.deviceId = null;
        state.reverseActive = false;
        state.deviceInfo = null;
        state.lastError = 'adb not found';
        return state;
      }

      const { stdout: devsOut } = await execFileAsync(state.adbPath, ['devices'], {
        timeout: 3000,
        windowsHide: true
      });
      const lines = devsOut
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('List of devices'));

      const authorized = lines.find((l) => /\tdevice$/.test(l) || /\s+device$/.test(l));
      if (!authorized) {
        const isUnauth = lines.some((l) => l.includes('unauthorized'));
        state.connected = false;
        state.unauthorized = isUnauth;
        state.deviceId = null;
        state.reverseActive = false;
        state.deviceInfo = null;
        state.lastError = isUnauth ? 'device unauthorized' : 'no device';
        return state;
      }

      const deviceId = authorized.split(/\s+/)[0];
      state.connected = true;
      state.unauthorized = false;
      state.deviceId = deviceId;

      const { stdout: revOut } = await execFileAsync(state.adbPath, ['-s', deviceId, 'reverse', '--list'], {
        timeout: 2500,
        windowsHide: true
      });
      const targetSpec = `tcp:${port}`;
      if (!revOut.includes(targetSpec)) {
        await execFileAsync(state.adbPath, ['-s', deviceId, 'reverse', targetSpec, targetSpec], {
          timeout: 2500,
          windowsHide: true
        });
      }
      state.reverseActive = true;
      state.lastError = null;
      state.deviceInfo = await inspectUsbPhone(state.adbPath, deviceId);
    } catch (err) {
      state.reverseActive = false;
      state.lastError = err?.message || 'adb sync error';
    } finally {
      busy = false;
    }
    return state;
  }

  async function openInPhoneChrome(url) {
    await syncOnce();
    if (!state.adbPath || !state.connected || !state.deviceId) {
      return { ok: false, error: state.lastError || 'device not connected' };
    }
    try {
      await execFileAsync(
        state.adbPath,
        [
          '-s',
          state.deviceId,
          'shell',
          'am',
          'start',
          '-a',
          'android.intent.action.VIEW',
          '-d',
          url
        ],
        { timeout: 4000, windowsHide: true }
      );
      return { ok: true, deviceId: state.deviceId };
    } catch (err) {
      return { ok: false, error: err?.message || 'failed to launch browser' };
    }
  }

  const ALLOWED_DENSITIES = new Set([240, 280, 320, 380, 440]);
  const ALLOWED_SIZES = new Set(['540x960', '720x1280', '1080x1920']);

  async function setDeviceDisplay({ density, brightness, size } = {}) {
    await syncOnce();
    if (!state.adbPath || !state.connected || !state.deviceId) {
      return { ok: false, error: state.lastError || 'device not connected' };
    }
    const cmds = [];
    if (density === 'reset') {
      cmds.push('wm density reset');
    } else if (density !== undefined && density !== null) {
      const d = Number(density);
      if (!ALLOWED_DENSITIES.has(d)) {
        return { ok: false, error: 'invalid density preset' };
      }
      cmds.push(`wm density ${d}`);
    }
    if (size === 'reset') {
      cmds.push('wm size reset');
    } else if (size !== undefined && size !== null) {
      if (!ALLOWED_SIZES.has(String(size))) {
        return { ok: false, error: 'invalid size preset' };
      }
      cmds.push(`wm size ${size}`);
    }
    if (brightness !== undefined && brightness !== null) {
      const b = Math.max(10, Math.min(255, Math.round(Number(brightness))));
      if (!Number.isFinite(b)) {
        return { ok: false, error: 'invalid brightness' };
      }
      cmds.push(`settings put system screen_brightness ${b}`);
    }
    if (cmds.length === 0) {
      return { ok: false, error: 'no display parameters provided' };
    }
    try {
      await execFileAsync(state.adbPath, ['-s', state.deviceId, 'shell', cmds.join('; ')], {
        timeout: 4000,
        windowsHide: true
      });
      lastInspectAt = 0; // Refresh resolution/density on next sync
      return { ok: true, applied: cmds };
    } catch (err) {
      return { ok: false, error: err?.message || 'failed to apply display settings' };
    }
  }

  function start() {
    if (timer) return;
    syncOnce();
    timer = setInterval(syncOnce, pollMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  return {
    start,
    stop,
    syncOnce,
    openInPhoneChrome,
    setDeviceDisplay,
    getState: () => ({ ...state })
  };
}
