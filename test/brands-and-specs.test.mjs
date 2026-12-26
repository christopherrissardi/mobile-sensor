import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveBrand, ensureDarkSurfaceContrast } from '../src/brand-resolver.mjs';
import { parseSmartphoneUserAgent } from '../src/adb-bridge.mjs';
import { summarizeRecognizedBrands } from '../src/hardware-specs.mjs';

describe('resolveBrand & Simple Icons SVG resolution', () => {
  it('resolves CPU, GPU, Motherboard, Monitor EDID, and USB VID hardware brands with official SVGs', () => {
    const amd = resolveBrand({ name: 'AMD Ryzen 5 5500' });
    assert.equal(amd?.slug, 'amd');
    assert.ok(amd?.svgPath && amd.svgPath.length > 20);

    const nvidia = resolveBrand({ name: 'NVIDIA GeForce GTX 1080', deviceId: 'PCI\\VEN_10DE&DEV_1B80' });
    assert.equal(nvidia?.slug, 'nvidia');
    assert.ok(nvidia?.svgPath);

    const gigabyte = resolveBrand({ manufacturer: 'Gigabyte Technology Co., Ltd.', name: 'B450M DS3H V2' });
    assert.equal(gigabyte?.slug, 'gigabyte');
    assert.ok(gigabyte?.svgPath);

    const razerByVid = resolveBrand({ name: 'HID-compliant mouse', deviceId: 'HID\\VID_1532&PID_0084' });
    assert.equal(razerByVid?.slug, 'razer');
    assert.ok(razerByVid?.svgPath);

    const lgByEdid = resolveBrand({ name: 'FHD', deviceId: 'DISPLAY\\GSM5C85\\5&22dd8a13' });
    assert.equal(lgByEdid?.slug, 'lg');
    assert.ok(lgByEdid?.svgPath);

    // Very dark brand hex (#000000 Apple/Sony) must be lifted for dark-surface contrast
    const apple = resolveBrand({ name: 'Apple iPhone 15' });
    assert.equal(apple?.slug, 'apple');
    assert.notEqual(apple?.displayHex, '#000000');
    assert.equal(ensureDarkSurfaceContrast('#000000'), '#E2E8F0');
  });
});

describe('parseSmartphoneUserAgent', () => {
  it('detects Android brands and iOS devices from User-Agent strings', () => {
    const s24 = parseSmartphoneUserAgent(
      'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
      { viewport: '412×915' }
    );
    assert.equal(s24?.isMobile, true);
    assert.equal(s24?.brand?.slug, 'samsung');
    assert.equal(s24?.viewport, '412×915');

    const iphone = parseSmartphoneUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
    );
    assert.equal(iphone?.isMobile, true);
    assert.equal(iphone?.brand?.slug, 'apple');
    assert.equal(iphone?.osName, 'iOS 17.5');
  });
});

describe('summarizeRecognizedBrands', () => {
  it('aggregates unique brands with counts and roles', () => {
    const amd = resolveBrand({ name: 'AMD Ryzen 5 5500' });
    const razer = resolveBrand({ name: 'Razer DeathAdder' });
    const summary = summarizeRecognizedBrands({
      host: { osName: 'Windows 11', brand: null },
      cpus: [{ name: 'AMD Ryzen 5 5500', brand: amd }],
      motherboard: null,
      memoryModules: [],
      gpus: [],
      storage: [],
      peripherals: {
        monitors: [],
        input: [
          { category: 'input', name: 'Razer DeathAdder', detail: 'Mouse', brand: razer },
          { category: 'input', name: 'Razer Huntsman', detail: 'Teclado', brand: razer }
        ],
        audio: [],
        network: [],
        usb: []
      }
    });

    assert.equal(summary.length, 2);
    const razerSummary = summary.find((b) => b.slug === 'razer');
    assert.equal(razerSummary?.count, 2);
    assert.deepEqual(razerSummary?.roles, ['Mouse', 'Teclado']);
  });
});
