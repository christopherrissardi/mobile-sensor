import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const CANDIDATE_ADB_PATHS = [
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

/**
 * Resolves `adb.exe` from PATH or standard Windows SDK / WinGet locations.
 * @returns {Promise<string | null>}
 */
export async function resolveAdbPath() {
  try {
    const { stdout } = await execFileAsync('where.exe', ['adb'], { timeout: 2000, windowsHide: true });
    const first = stdout.trim().split(/\r?\n/)[0]?.trim();
    if (first && existsSync(first)) {
      return first;
    }
  } catch {
    // Fall back to standard installation locations
  }
  for (const candidate of CANDIDATE_ADB_PATHS) {
    if (candidate && existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

/**
 * Creates a resilient background ADB reverse watcher that restores `adb reverse`
 * automatically whenever a USB device connects or recovers from a cable drop.
 * @param {{ port: number, pollMs?: number }} options
 */
export function createAdbBridge(options) {
  const port = options.port;
  const pollMs = options.pollMs || 4000;

  const state = {
    adbAvailable: false,
    adbPath: null,
    connected: false,
    deviceId: null,
    reverseActive: false,
    lastError: null
  };

  let timer = null;
  let busy = false;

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
        state.deviceId = null;
        state.reverseActive = false;
        state.lastError = 'adb.exe not found';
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
        state.connected = false;
        state.deviceId = null;
        state.reverseActive = false;
        state.lastError = lines.some((l) => l.includes('unauthorized')) ? 'device unauthorized' : 'no device';
        return state;
      }

      const deviceId = authorized.split(/\s+/)[0];
      state.connected = true;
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
