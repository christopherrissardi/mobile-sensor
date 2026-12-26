import * as simpleIcons from 'simple-icons';

/**
 * @typedef {{
 *   name: string,
 *   slug: string | null,
 *   hex: string,
 *   displayHex: string,
 *   svgPath: string | null
 * }} BrandInfo
 */

/** @type {Map<string, { title: string, slug: string, hex: string, path: string }>} */
const ICON_BY_SLUG = new Map();
/** @type {Map<string, { title: string, slug: string, hex: string, path: string }>} */
const ICON_BY_NORM_TITLE = new Map();

function normalizeToken(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

for (const val of Object.values(simpleIcons)) {
  if (val && typeof val === 'object' && 'slug' in val && 'path' in val && 'hex' in val) {
    const icon = /** @type {{ title: string, slug: string, hex: string, path: string }} */ (val);
    ICON_BY_SLUG.set(icon.slug.toLowerCase(), icon);
    ICON_BY_NORM_TITLE.set(normalizeToken(icon.title), icon);
  }
}

/**
 * Clean 24x24 vector marks for major hardware/OS brands absent from `simple-icons` v14.
 */
const SUPPLEMENTAL_ICONS = [
  {
    slug: 'gigabyte',
    title: 'GIGABYTE',
    hex: 'FF6600',
    path: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10h-9v3.5h5.2A6.5 6.5 0 1 1 12 5.5c1.93 0 3.67.84 4.86 2.18l2.58-2.26A9.96 9.96 0 0 0 12 2z'
  },
  {
    slug: 'windows',
    title: 'Windows',
    hex: '00A4EF',
    path: 'M2 3.5 11 2.2v9H2v-7.7zm10.5-1.5L22 0.7v10.5h-9.5V2zM2 12.8h9v9L2 20.5v-7.7zm10.5 0H22v10.5l-9.5-1.3v-9.2z'
  },
  {
    slug: 'microsoft',
    title: 'Microsoft',
    hex: '00A4EF',
    path: 'M2 2h9.5v9.5H2V2zm10.5 0H22v9.5h-9.5V2zM2 12.5h9.5V22H2v-9.5zm10.5 0H22V22h-9.5v-9.5z'
  },
  {
    slug: 'xbox',
    title: 'Xbox',
    hex: '107C10',
    path: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm4.6 3.7c1.4 1.8 1.9 4.5.4 7.8-1.3-2.1-3-4.1-5-5.7 1.6-1.3 3.3-2 4.6-2.1zm-9.2 0c1.3.1 3 .8 4.6 2.1-2 1.6-3.7 3.6-5 5.7-1.5-3.3-1-6 .4-7.8zM12 11.4c2.3 2 4.3 4.4 5.2 6.8a7.9 7.9 0 0 1-10.4 0c.9-2.4 2.9-4.8 5.2-6.8z'
  },
  {
    slug: 'realtek',
    title: 'Realtek',
    hex: '0099CC',
    path: 'M4 4h9.5a5.5 5.5 0 0 1 3.9 9.4L21 20h-4.2l-3.2-5.6H8V20H4V4zm4 3.4v3.8h5.2a1.9 1.9 0 0 0 0-3.8H8z'
  },
  {
    slug: 'kingston',
    title: 'Kingston',
    hex: 'E4002B',
    path: 'M5 3h4v7.2L15.4 3H20l-6.8 7.8L20.5 21h-4.7l-5.3-7.6L9 15v6H5V3z'
  },
  {
    slug: 'crucial',
    title: 'Crucial',
    hex: '0077C8',
    path: 'M12 2a10 10 0 1 0 7.4 16.7l-2.6-2.3A6.5 6.5 0 1 1 16.8 7.6l2.6-2.3A9.96 9.96 0 0 0 12 2z'
  },
  {
    slug: 'asrock',
    title: 'ASRock',
    hex: '6CBE45',
    path: 'M9.5 4 2 20h3.8l1.6-3.6h6.4L15.4 20H22L14.5 4h-5zm1.1 4.2 2 4.6H8.6l2-4.6z'
  },
  {
    slug: 'adata',
    title: 'ADATA',
    hex: '0080C6',
    path: 'M12 3 3 21h4.2l1.8-4h6l1.8 4H21L12 3zm0 5.4 1.9 4.6h-3.8L12 8.4z'
  },
  {
    slug: 'skhynix',
    title: 'SK hynix',
    hex: 'EA002C',
    path: 'M4 4h4v6.2h8V4h4v16h-4v-6.4H8V20H4V4z'
  },
  {
    slug: 'aoc',
    title: 'AOC',
    hex: '0099D8',
    path: 'M7 5 2 19h3.2l1-3h3.6l1 3H14L9 5H7zm1 4.2 1.1 3.8H6.9L8 9.2zM18 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z'
  },
  {
    slug: 'benq',
    title: 'BenQ',
    hex: '6F2C91',
    path: 'M4 5h8.5a4.2 4.2 0 0 1 2.8 7.3A4.5 4.5 0 0 1 13 20H4V5zm3.6 3v3h4.4a1.5 1.5 0 0 0 0-3H7.6zm0 5.8v3.2h5a1.6 1.6 0 0 0 0-3.2h-5z'
  },
  {
    slug: 'philips',
    title: 'Philips',
    hex: '0B5ED7',
    path: 'M6 4h6.5a5.5 5.5 0 0 1 0 11H10v5H6V4zm4 3.4v4.2h2.4a2.1 2.1 0 0 0 0-4.2H10z'
  },
  {
    slug: 'nintendo',
    title: 'Nintendo',
    hex: 'E60012',
    path: 'M7 5h10a5 5 0 0 1 0 10H7A5 5 0 0 1 7 5zm0 2.6a2.4 2.4 0 1 0 0 4.8h10a2.4 2.4 0 1 0 0-4.8H7z'
  }
];

for (const sup of SUPPLEMENTAL_ICONS) {
  if (!ICON_BY_SLUG.has(sup.slug)) {
    ICON_BY_SLUG.set(sup.slug, sup);
    ICON_BY_NORM_TITLE.set(normalizeToken(sup.title), sup);
  }
}

/**
 * Ensures brand hex color maintains >= 4.5:1 visibility against dark slate (#111723).
 * Very dark official brand marks (e.g. #000000 Apple/Sony/SteelSeries or deep navy Samsung #1428A0)
 * are lifted toward a legible tinted light hue while preserving brand character.
 * @param {string} rawHex
 * @returns {string}
 */
export function ensureDarkSurfaceContrast(rawHex) {
  const clean = String(rawHex || '').replace(/^#/, '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#cbd5e1';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

  if (lum >= 0.14) {
    return `#${clean.toUpperCase()}`;
  }
  if (lum < 0.015) {
    return '#E2E8F0';
  }
  // Lift dark saturated brand colors (like Samsung #1428A0 or Intel deep blue) proportionally
  const boost = (c) => Math.min(255, Math.round(c + (255 - c) * 0.48));
  const hex2 = (n) => n.toString(16).padStart(2, '0').toUpperCase();
  return `#${hex2(boost(r))}${hex2(boost(g))}${hex2(boost(b))}`;
}

/**
 * USB Vendor IDs (VID_xxxx) and PCI Vendor IDs (VEN_xxxx) mapped to canonical brand metadata.
 * Covers major PC hardware, peripheral, audio, display, storage, networking, and smartphone vendors.
 */
const HARDWARE_ID_MAP = new Map([
  // CPUs, GPUs, Chipsets, Motherboards
  ['1022', { name: 'AMD', slug: 'amd' }],
  ['1002', { name: 'AMD', slug: 'amd' }],
  ['0438', { name: 'AMD', slug: 'amd' }],
  ['10de', { name: 'NVIDIA', slug: 'nvidia' }],
  ['0955', { name: 'NVIDIA', slug: 'nvidia' }],
  ['8086', { name: 'Intel', slug: 'intel' }],
  ['8087', { name: 'Intel', slug: 'intel' }],
  ['1458', { name: 'GIGABYTE', slug: 'gigabyte' }],
  ['0414', { name: 'GIGABYTE', slug: 'gigabyte' }],
  ['1044', { name: 'GIGABYTE', slug: 'gigabyte' }],
  ['1043', { name: 'ASUS', slug: 'asus' }],
  ['0b05', { name: 'ASUS', slug: 'asus' }],
  ['1462', { name: 'MSI', slug: 'msi' }],
  ['0db0', { name: 'MSI', slug: 'msi' }],
  ['1849', { name: 'ASRock', slug: 'asrock' }],
  ['3842', { name: 'EVGA', slug: 'evga' }],
  ['19da', { name: 'ZOTAC', slug: 'zotac' }],
  ['1da2', { name: 'Sapphire', slug: null, hex: '#38BDF8' }],
  ['1682', { name: 'XFX', slug: null, hex: '#EF4444' }],
  ['148c', { name: 'PowerColor', slug: null, hex: '#EF4444' }],
  ['154b', { name: 'PNY', slug: null, hex: '#38BDF8' }],
  ['15d9', { name: 'Supermicro', slug: 'supermicro' }],
  ['32ac', { name: 'Framework', slug: 'framework' }],

  // Peripherals, Gaming, Streaming, Cooling
  ['1532', { name: 'Razer', slug: 'razer' }],
  ['046d', { name: 'Logitech', slug: 'logitech' }],
  ['1b1c', { name: 'Corsair', slug: 'corsair' }],
  ['1038', { name: 'SteelSeries', slug: 'steelseries' }],
  ['0fd9', { name: 'Elgato', slug: 'elgato' }],
  ['2516', { name: 'Cooler Master', slug: 'coolermaster' }],
  ['1e71', { name: 'NZXT', slug: 'nzxt' }],
  ['264a', { name: 'Thermaltake', slug: null, hex: '#EF4444' }],
  ['3434', { name: 'Keychron', slug: 'keychron' }],
  ['31e3', { name: 'Wooting', slug: 'wooting' }],
  ['28de', { name: 'Valve', slug: 'valve' }],
  ['2dc8', { name: '8BitDo', slug: '8bitdo' }],
  ['057e', { name: 'Nintendo', slug: 'nintendo' }],
  ['045e', { name: 'Microsoft', slug: 'microsoft' }],

  // Memory & Storage
  ['0951', { name: 'Kingston', slug: 'kingston' }],
  ['144d', { name: 'Samsung', slug: 'samsung' }],
  ['04e8', { name: 'Samsung', slug: 'samsung' }],
  ['1058', { name: 'Western Digital', slug: 'westerndigital' }],
  ['15b7', { name: 'Western Digital', slug: 'westerndigital' }],
  ['0781', { name: 'SanDisk', slug: 'sandisk' }],
  ['0bc2', { name: 'Seagate', slug: 'seagate' }],
  ['1344', { name: 'Micron / Crucial', slug: 'crucial' }],
  ['0634', { name: 'Crucial', slug: 'crucial' }],
  ['1c5c', { name: 'SK hynix', slug: 'skhynix' }],
  ['125f', { name: 'ADATA', slug: 'adata' }],
  ['8564', { name: 'Transcend', slug: 'transcend' }],
  ['1179', { name: 'Toshiba / Kioxia', slug: 'toshiba' }],
  ['1987', { name: 'Phison', slug: null, hex: '#38BDF8' }],

  // Audio, Studio & Media
  ['054c', { name: 'Sony', slug: 'sony' }],
  ['05a7', { name: 'Bose', slug: 'bose' }],
  ['1395', { name: 'Sennheiser', slug: 'sennheiser' }],
  ['0909', { name: 'Audio-Technica', slug: 'audiotechnica' }],
  ['14ed', { name: 'Shure', slug: 'shure' }],
  ['19f7', { name: 'Rode', slug: 'rode' }],
  ['1235', { name: 'Focusrite', slug: 'focusrite' }],
  ['0499', { name: 'Yamaha', slug: 'yamaha' }],
  ['041e', { name: 'Creative', slug: 'creativetechnology' }],
  ['0bda', { name: 'Realtek', slug: 'realtek' }],
  ['10ec', { name: 'Realtek', slug: 'realtek' }],

  // Monitors & PC OEMs
  ['043e', { name: 'LG', slug: 'lg' }],
  ['413c', { name: 'Dell', slug: 'dell' }],
  ['03f0', { name: 'HP', slug: 'hp' }],
  ['17ef', { name: 'Lenovo', slug: 'lenovo' }],
  ['0502', { name: 'Acer', slug: 'acer' }],
  ['04a5', { name: 'BenQ', slug: 'benq' }],
  ['0543', { name: 'ViewSonic', slug: 'viewsonic' }],
  ['0471', { name: 'Philips', slug: 'philips' }],

  // Networking & Wireless
  ['2357', { name: 'TP-Link', slug: 'tplink' }],
  ['0846', { name: 'NETGEAR', slug: 'netgear' }],
  ['2001', { name: 'D-Link', slug: 'dlink' }],
  ['14e4', { name: 'Broadcom', slug: 'broadcom' }],
  ['0a5c', { name: 'Broadcom', slug: 'broadcom' }],
  ['05c6', { name: 'Qualcomm', slug: 'qualcomm' }],
  ['168c', { name: 'Qualcomm', slug: 'qualcomm' }],
  ['0e8d', { name: 'MediaTek', slug: 'mediatek' }],
  ['14c3', { name: 'MediaTek', slug: 'mediatek' }],

  // Smartphones & Mobile Vendors
  ['05ac', { name: 'Apple', slug: 'apple' }],
  ['2717', { name: 'Xiaomi', slug: 'xiaomi' }],
  ['22b8', { name: 'Motorola', slug: 'motorola' }],
  ['18d1', { name: 'Google', slug: 'google' }],
  ['2a70', { name: 'OnePlus', slug: 'oneplus' }],
  ['22d9', { name: 'OPPO', slug: 'oppo' }],
  ['2d95', { name: 'vivo', slug: 'vivo' }],
  ['12d1', { name: 'Huawei', slug: 'huawei' }],
  ['0421', { name: 'Nokia', slug: 'nokia' }]
]);

/**
 * EDID 3-letter PnP Monitor Manufacturer Codes (e.g. MONITOR\GSM5B7F -> LG).
 */
const MONITOR_PNP_MAP = new Map([
  ['GSM', { name: 'LG', slug: 'lg' }],
  ['LGD', { name: 'LG', slug: 'lg' }],
  ['SAM', { name: 'Samsung', slug: 'samsung' }],
  ['SDC', { name: 'Samsung', slug: 'samsung' }],
  ['DEL', { name: 'Dell', slug: 'dell' }],
  ['HWP', { name: 'HP', slug: 'hp' }],
  ['HPN', { name: 'HP', slug: 'hp' }],
  ['LEN', { name: 'Lenovo', slug: 'lenovo' }],
  ['ACR', { name: 'Acer', slug: 'acer' }],
  ['ACI', { name: 'ASUS', slug: 'asus' }],
  ['AUS', { name: 'ASUS', slug: 'asus' }],
  ['AOC', { name: 'AOC', slug: 'aoc' }],
  ['BNQ', { name: 'BenQ', slug: 'benq' }],
  ['VSC', { name: 'ViewSonic', slug: 'viewsonic' }],
  ['PHL', { name: 'Philips', slug: 'philips' }],
  ['MSI', { name: 'MSI', slug: 'msi' }],
  ['GBT', { name: 'GIGABYTE', slug: 'gigabyte' }],
  ['SNY', { name: 'Sony', slug: 'sony' }],
  ['APP', { name: 'Apple', slug: 'apple' }],
  ['BOE', { name: 'BOE', slug: 'boe' }],
  ['AUO', { name: 'AUO', slug: null, hex: '#38BDF8' }],
  ['CMN', { name: 'InnoLux', slug: null, hex: '#38BDF8' }]
]);

/**
 * Ordered keyword rules matching brand names in device titles, manufacturers, or model prefixes.
 * More specific sub-brands (e.g. Republic of Gamers, HyperX, Alienware, Redmi/POCO) run before parent brands.
 * @type {Array<{ pattern: RegExp, name: string, slug: string | null, hex?: string }>}
 */
const KEYWORD_RULES = [
  { pattern: /\b(rog|republic\s*of\s*gamers)\b/i, name: 'ASUS ROG', slug: 'republicofgamers' },
  { pattern: /\balienware\b/i, name: 'Alienware', slug: 'alienware' },
  { pattern: /\bhyperx\b/i, name: 'HyperX', slug: 'hyperx' },
  { pattern: /\baorus\b/i, name: 'GIGABYTE AORUS', slug: 'gigabyte' },
  { pattern: /\b(amd|ryzen|radeon|threadripper|epyc|advanced\s*micro\s*devices)\b/i, name: 'AMD', slug: 'amd' },
  { pattern: /\b(nvidia|geforce|quadro|rtx|gtx|tesla)\b/i, name: 'NVIDIA', slug: 'nvidia' },
  { pattern: /\b(intel|core\s*i[3579]|core\s*ultra|xeon|arc\s*a\d{3}|iris\s*xe)\b/i, name: 'Intel', slug: 'intel' },
  { pattern: /\bgigabyte\b/i, name: 'GIGABYTE', slug: 'gigabyte' },
  { pattern: /\b(asus|asustek)\b/i, name: 'ASUS', slug: 'asus' },
  { pattern: /\b(msi|micro-star)\b/i, name: 'MSI', slug: 'msi' },
  { pattern: /\basrock\b/i, name: 'ASRock', slug: 'asrock' },
  { pattern: /\bevga\b/i, name: 'EVGA', slug: 'evga' },
  { pattern: /\bzotac\b/i, name: 'ZOTAC', slug: 'zotac' },
  { pattern: /\bbio-?star\b/i, name: 'BIOSTAR', slug: null, hex: '#F59E0B' },
  { pattern: /\bsapphire\b/i, name: 'Sapphire', slug: null, hex: '#38BDF8' },
  { pattern: /\bpowercolor\b/i, name: 'PowerColor', slug: null, hex: '#EF4444' },
  { pattern: /\bxfx\b/i, name: 'XFX', slug: null, hex: '#EF4444' },
  { pattern: /\bpny\b/i, name: 'PNY', slug: null, hex: '#38BDF8' },
  { pattern: /\brazer\b/i, name: 'Razer', slug: 'razer' },
  { pattern: /\b(logitech|logi)\b/i, name: 'Logitech', slug: 'logitech' },
  { pattern: /\bcorsair\b/i, name: 'Corsair', slug: 'corsair' },
  { pattern: /\bsteelseries\b/i, name: 'SteelSeries', slug: 'steelseries' },
  { pattern: /\belgato\b/i, name: 'Elgato', slug: 'elgato' },
  { pattern: /\bredragon\b/i, name: 'Redragon', slug: null, hex: '#EF4444' },
  { pattern: /\bkeychron\b/i, name: 'Keychron', slug: 'keychron' },
  { pattern: /\bwooting\b/i, name: 'Wooting', slug: 'wooting' },
  { pattern: /\b8bitdo\b/i, name: '8BitDo', slug: '8bitdo' },
  { pattern: /\bcooler\s*master\b/i, name: 'Cooler Master', slug: 'coolermaster' },
  { pattern: /\bnzxt\b/i, name: 'NZXT', slug: 'nzxt' },
  { pattern: /\bthermaltake\b/i, name: 'Thermaltake', slug: null, hex: '#EF4444' },
  { pattern: /\bnoctua\b/i, name: 'Noctua', slug: null, hex: '#D97706' },
  { pattern: /\bbe\s*quiet!?\b/i, name: 'be quiet!', slug: null, hex: '#F97316' },
  { pattern: /\blian\s*li\b/i, name: 'Lian Li', slug: null, hex: '#94A3B8' },
  { pattern: /\bdeepcool\b/i, name: 'DeepCool', slug: null, hex: '#10B981' },
  { pattern: /\bkingston\b/i, name: 'Kingston', slug: 'kingston' },
  { pattern: /\b(samsung|galaxy|sm-[a-z]\d{3})/i, name: 'Samsung', slug: 'samsung' },
  { pattern: /\b(western\s*digital|wdc|\bwd\s*(?:black|blue|green|red|gold|sn\d+))\b/i, name: 'Western Digital', slug: 'westerndigital' },
  { pattern: /\bsandisk\b/i, name: 'SanDisk', slug: 'sandisk' },
  { pattern: /\b(seagate|barracuda|firecuda|ironwolf|^st\d{3,5}[a-z]{2})/i, name: 'Seagate', slug: 'seagate' },
  { pattern: /\b(crucial|^ct\d{3,5})/i, name: 'Crucial', slug: 'crucial' },
  { pattern: /\bmicron\b/i, name: 'Micron', slug: 'micron' },
  { pattern: /\b(sk\s*hynix|hynix)\b/i, name: 'SK hynix', slug: 'skhynix' },
  { pattern: /\b(adata|xpg)\b/i, name: 'ADATA', slug: 'adata' },
  { pattern: /\btranscend\b/i, name: 'Transcend', slug: 'transcend' },
  { pattern: /\b(kioxia|toshiba)\b/i, name: 'Toshiba / Kioxia', slug: 'toshiba' },
  { pattern: /\bg\.?skill\b/i, name: 'G.Skill', slug: null, hex: '#EF4444' },
  { pattern: /\bteam\s*group\b/i, name: 'TeamGroup', slug: null, hex: '#38BDF8' },
  { pattern: /\blexar\b/i, name: 'Lexar', slug: null, hex: '#38BDF8' },
  { pattern: /\bsynology\b/i, name: 'Synology', slug: 'synology' },
  { pattern: /\bqnap\b/i, name: 'QNAP', slug: 'qnap' },
  { pattern: /\brealtek\b/i, name: 'Realtek', slug: 'realtek' },
  { pattern: /\b(tp-?link|archer\s*t)\b/i, name: 'TP-Link', slug: 'tplink' },
  { pattern: /\bubiquiti\b/i, name: 'Ubiquiti', slug: 'ubiquiti' },
  { pattern: /\bnetgear\b/i, name: 'NETGEAR', slug: 'netgear' },
  { pattern: /\bd-?link\b/i, name: 'D-Link', slug: 'dlink' },
  { pattern: /\bcisco\b/i, name: 'Cisco', slug: 'cisco' },
  { pattern: /\bmikrotik\b/i, name: 'MikroTik', slug: 'mikrotik' },
  { pattern: /\bqualcomm|atheros|snapdragon\b/i, name: 'Qualcomm', slug: 'qualcomm' },
  { pattern: /\bmediatek|dimensity|mt\d{4}\b/i, name: 'MediaTek', slug: 'mediatek' },
  { pattern: /\bbroadcom\b/i, name: 'Broadcom', slug: 'broadcom' },
  { pattern: /\b(sony|playstation|dualshock|dualsense|xperia|wh-1000x|wf-1000x)\b/i, name: 'Sony', slug: 'sony' },
  { pattern: /\b(xbox)\b/i, name: 'Xbox', slug: 'xbox' },
  { pattern: /\bnintendo\b/i, name: 'Nintendo', slug: 'nintendo' },
  { pattern: /\bvalve|steam\s*deck\b/i, name: 'Valve', slug: 'valve' },
  { pattern: /\b(jbl)\b/i, name: 'JBL', slug: 'jbl' },
  { pattern: /\b(amazon|echo\s*dot|alexa)\b/i, name: 'Amazon', slug: 'amazon' },
  { pattern: /\bbose\b/i, name: 'Bose', slug: 'bose' },
  { pattern: /\bsennheiser\b/i, name: 'Sennheiser', slug: 'sennheiser' },
  { pattern: /\baudio-?technica\b/i, name: 'Audio-Technica', slug: 'audiotechnica' },
  { pattern: /\bshure\b/i, name: 'Shure', slug: 'shure' },
  { pattern: /\b(rode|røde)\b/i, name: 'Rode', slug: 'rode' },
  { pattern: /\bfocusrite|scarlett\b/i, name: 'Focusrite', slug: 'focusrite' },
  { pattern: /\bbehringer\b/i, name: 'Behringer', slug: 'behringer' },
  { pattern: /\byamaha\b/i, name: 'Yamaha', slug: 'yamaha' },
  { pattern: /\bedifier\b/i, name: 'Edifier', slug: null, hex: '#E2E8F0' },
  { pattern: /\bfifine\b/i, name: 'FIFINE', slug: null, hex: '#EF4444' },
  { pattern: /\bcreative\s*(?:labs|technology|sound\s*blaster)\b/i, name: 'Creative', slug: 'creativetechnology' },
  { pattern: /\b(lg\s*electronics|\blg\b|ultragear|ultrawide)\b/i, name: 'LG', slug: 'lg' },
  { pattern: /\bdell\b/i, name: 'Dell', slug: 'dell' },
  { pattern: /\b(hewlett-?packard|\bhp\b|omen)\b/i, name: 'HP', slug: 'hp' },
  { pattern: /\b(lenovo|thinkpad|legion)\b/i, name: 'Lenovo', slug: 'lenovo' },
  { pattern: /\b(acer|predator|nitro)\b/i, name: 'Acer', slug: 'acer' },
  { pattern: /\b(benq|zowie)\b/i, name: 'BenQ', slug: 'benq' },
  { pattern: /\baoc\b/i, name: 'AOC', slug: 'aoc' },
  { pattern: /\bviewsonic\b/i, name: 'ViewSonic', slug: 'viewsonic' },
  { pattern: /\bphilips\b/i, name: 'Philips', slug: 'philips' },
  { pattern: /\b(apple|iphone|ipad|macbook|airpods|macos)\b/i, name: 'Apple', slug: 'apple' },
  { pattern: /\b(xiaomi|redmi|poco)\b/i, name: 'Xiaomi', slug: 'xiaomi' },
  { pattern: /\b(motorola|moto\s*[gexz]\d*)\b/i, name: 'Motorola', slug: 'motorola' },
  { pattern: /\b(pixel\s*\d|google)\b/i, name: 'Google', slug: 'google' },
  { pattern: /\boneplus\b/i, name: 'OnePlus', slug: 'oneplus' },
  { pattern: /\bnothing\s*phone\b/i, name: 'Nothing', slug: 'nothing' },
  { pattern: /\brealme\b/i, name: 'realme', slug: 'realme' },
  { pattern: /\boppo\b/i, name: 'OPPO', slug: 'oppo' },
  { pattern: /\bvivo\b/i, name: 'vivo', slug: 'vivo' },
  { pattern: /\bhuawei\b/i, name: 'Huawei', slug: 'huawei' },
  { pattern: /\bhonor\b/i, name: 'HONOR', slug: 'honor' },
  { pattern: /\bnokia\b/i, name: 'Nokia', slug: 'nokia' },
  { pattern: /\bframework\b/i, name: 'Framework', slug: 'framework' },
  { pattern: /\bsystem76\b/i, name: 'System76', slug: 'system76' },
  { pattern: /\bubuntu\b/i, name: 'Ubuntu', slug: 'ubuntu' },
  { pattern: /\bdebian\b/i, name: 'Debian', slug: 'debian' },
  { pattern: /\bfedora\b/i, name: 'Fedora', slug: 'fedora' },
  { pattern: /\barch\s*linux\b/i, name: 'Arch Linux', slug: 'archlinux' },
  { pattern: /\blinux\b/i, name: 'Linux', slug: 'linux' },
  { pattern: /\bandroid\b/i, name: 'Android', slug: 'android' },
  { pattern: /\bwindows\b/i, name: 'Windows', slug: 'windows' },
  { pattern: /\bmicrosoft\b/i, name: 'Microsoft', slug: 'microsoft' },
  { pattern: /\bbluetooth\b/i, name: 'Bluetooth', slug: 'bluetooth' }
];

const GENERIC_MANUFACTURERS = /^(standard\s+|generic\s+|dispositivos\s+padr|tipos\s+de\s+monitor|controlador\s+|microsoft$|compatible\s+|\(standard)/i;

function buildBrandResult(name, slug, fallbackHex = '#94A3B8') {
  const icon = slug ? ICON_BY_SLUG.get(slug.toLowerCase()) : null;
  if (icon) {
    const rawHex = `#${icon.hex.toUpperCase()}`;
    return {
      name: name || icon.title,
      slug: icon.slug,
      hex: rawHex,
      displayHex: ensureDarkSurfaceContrast(rawHex),
      svgPath: icon.path
    };
  }
  return {
    name,
    slug: null,
    hex: fallbackHex,
    displayHex: ensureDarkSurfaceContrast(fallbackHex),
    svgPath: null
  };
}

/**
 * Resolves brand identity and official Simple Icons SVG vector path from any combination
 * of device name, manufacturer string, and PnP / USB / PCI / EDID hardware ID.
 * @param {{ name?: string, manufacturer?: string, deviceId?: string }} input
 * @returns {BrandInfo | null}
 */
export function resolveBrand(input = {}) {
  const name = String(input.name || '').trim();
  const manufacturer = String(input.manufacturer || '').trim();
  const deviceId = String(input.deviceId || '').trim();

  // 1. Specific keyword match on product name first (catches "ROG", "HyperX", "Razer", "Xbox", etc.)
  for (const rule of KEYWORD_RULES) {
    if (name && rule.pattern.test(name)) {
      // Skip generic OS words like "Microsoft" or "Bluetooth" if only checking product name unless no hardware ID overrides
      if (rule.slug !== 'microsoft' && rule.slug !== 'bluetooth') {
        return buildBrandResult(rule.name, rule.slug, rule.hex);
      }
    }
  }

  // 2. Monitor EDID 3-letter PnP ID (e.g., MONITOR\GSM5B7F\... or DISPLAY\SAM0F12\...)
  const monMatch = deviceId.match(/^(?:MONITOR|DISPLAY)\\([A-Z]{3})[0-9A-F]{4}/i);
  if (monMatch) {
    const code = monMatch[1].toUpperCase();
    const mapped = MONITOR_PNP_MAP.get(code);
    if (mapped) {
      return buildBrandResult(mapped.name, mapped.slug, mapped.hex);
    }
  }

  // 3. USB VID_xxxx or PCI VEN_xxxx or Linux lsusb xxxx:yyyy
  const vidMatch =
    deviceId.match(/(?:VID_|VEN_)([0-9A-F]{4})/i) ||
    deviceId.match(/\b([0-9A-F]{4}):[0-9A-F]{4}\b/i);
  if (vidMatch) {
    const vid = vidMatch[1].toLowerCase();
    const mapped = HARDWARE_ID_MAP.get(vid);
    if (mapped) {
      return buildBrandResult(mapped.name, mapped.slug, mapped.hex);
    }
  }

  // 4. Manufacturer string match (ignoring Windows generic "(Standard system devices)")
  if (manufacturer && !GENERIC_MANUFACTURERS.test(manufacturer)) {
    for (const rule of KEYWORD_RULES) {
      if (rule.pattern.test(manufacturer)) {
        return buildBrandResult(rule.name, rule.slug, rule.hex);
      }
    }
    // Direct dynamic lookup against all 3,300+ Simple Icons titles!
    const cleanedMfg = manufacturer
      .replace(/\b(inc\.?|corp\.?|corporation|co\.?,?\s*ltd\.?|limited|gmbh|technology|technologies|electronics|international|computer|semiconductor)\b/gi, '')
      .trim();
    const normMfg = normalizeToken(cleanedMfg);
    if (normMfg.length >= 2) {
      const exactIcon = ICON_BY_NORM_TITLE.get(normMfg) || ICON_BY_SLUG.get(normMfg);
      if (exactIcon) {
        return buildBrandResult(exactIcon.title, exactIcon.slug);
      }
    }
  }

  // 5. Fallback keyword scan across combined text (including Microsoft / Bluetooth)
  const combined = `${name} ${manufacturer}`.trim();
  for (const rule of KEYWORD_RULES) {
    if (combined && rule.pattern.test(combined)) {
      return buildBrandResult(rule.name, rule.slug, rule.hex);
    }
  }

  // 6. First-word dynamic lookup against Simple Icons catalog
  const firstWord = normalizeToken(name.split(/[\s\-_/]+/)[0] || '');
  if (firstWord.length >= 3 && !['usb', 'hid', 'pci', 'hd', 'high', 'generic', 'standard', 'audio', 'video', 'system', 'total', 'virtual'].includes(firstWord)) {
    const dynIcon = ICON_BY_SLUG.get(firstWord) || ICON_BY_NORM_TITLE.get(firstWord);
    if (dynIcon) {
      return buildBrandResult(dynIcon.title, dynIcon.slug);
    }
  }

  return null;
}

/**
 * Resolves a specific brand directly by Simple Icons slug (e.g. 'android', 'apple', 'linux').
 * @param {string} slug
 * @param {string} [fallbackName]
 * @returns {BrandInfo}
 */
export function getBrandBySlug(slug, fallbackName = slug) {
  return buildBrandResult(fallbackName, slug);
}
