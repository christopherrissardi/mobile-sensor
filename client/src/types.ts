export interface BrandInfo {
  name: string;
  slug: string | null;
  hex: string;
  displayHex: string;
  svgPath: string | null;
}

export interface ThreadLoad {
  name: string;
  loadPct: number | null;
}

export interface CoreClock {
  name: string;
  mhz: number;
}

export interface CorePower {
  name: string;
  watts: number;
}

export interface CpuMetrics {
  name: string;
  vendor: string;
  brand?: BrandInfo | null;
  tempC: number | null;
  tempMaxC: number | null;
  loadPct: number | null;
  maxLoadPct: number | null;
  clockMhz: number | null;
  avgClockMhz: number | null;
  busSpeedMhz: number | null;
  powerW: number | null;
  vcoreV: number | null;
  socV: number | null;
  threads: ThreadLoad[];
  coreClocks: CoreClock[];
  corePowers: CorePower[];
}

export interface GpuMetrics {
  name: string;
  vendor: string;
  brand?: BrandInfo | null;
  tempC: number | null;
  tempMaxC: number | null;
  hotspotC: number | null;
  loadPct: number | null;
  clockMhz: number | null;
  memClockMhz: number | null;
  coreVoltageV: number | null;
  fanRpm: number | null;
  fanPct: number | null;
  powerW: number | null;
  powerPct: number | null;
  memCtrlLoadPct: number | null;
  videoLoadPct: number | null;
  vramUsedMb: number | null;
  vramFreeMb: number | null;
  vramTotalMb: number | null;
  vramPct: number | null;
  pcieRxMBs: number | null;
  pcieTxMBs: number | null;
}

export interface RamMetrics {
  name: string;
  usedGb: number | null;
  availGb: number | null;
  totalGb: number | null;
  loadPct: number | null;
  virtual: {
    usedGb: number | null;
    totalGb: number | null;
    loadPct: number | null;
  } | null;
}

export interface DiskMetrics {
  name: string;
  brand?: BrandInfo | null;
  kind: string;
  tempC: number | null;
  usedPct: number | null;
  activityPct: number | null;
  freeGb: number | null;
  totalGb: number | null;
  readMBs: number | null;
  writeMBs: number | null;
  lifePct: number | null;
  powerOnHours: number | null;
  dataReadGb: number | null;
  dataWrittenGb: number | null;
}

export interface VolumeMetrics {
  drive: string;
  label: string;
  sizeGb: number;
  freeGb: number;
  usedGb: number;
  usedPct: number | null;
}

export interface FanMetrics {
  name: string;
  rpm: number;
}

export interface MotherboardMetrics {
  name: string;
  brand?: BrandInfo | null;
  tempC: number | null;
  temps: Array<{ name: string; tempC: number }>;
  voltages: Array<{ name: string; valV: number }>;
}

export interface NetworkInterfaceMetrics {
  name: string;
  downMbps: number | null;
  upMbps: number | null;
  utilizationPct?: number | null;
  dataDownGb: number | null;
  dataUpGb: number | null;
}

export interface UsbPhoneInfo {
  manufacturer: string | null;
  model: string;
  androidVersion: string | null;
  sdkVersion: number | null;
  resolution: string | null;
  densityDpi: number | null;
  batteryPct: number | null;
  batteryTempC: number | null;
  brand: BrandInfo | null;
}

export interface AdbState {
  adbAvailable: boolean;
  adbPath: string | null;
  connected: boolean;
  unauthorized?: boolean;
  deviceId: string | null;
  reverseActive: boolean;
  lastError: string | null;
  deviceInfo?: UsbPhoneInfo | null;
}

export interface ConnectedClientInfo {
  id: string;
  ip: string;
  transport: string;
  isMobile: boolean;
  model: string;
  osName: string;
  browser: string;
  viewport: string | null;
  screen: string | null;
  dpr: number;
  orientation: string | null;
  brand: BrandInfo | null;
  activeStream: boolean;
  lastSeenAt: number;
}

export interface MetricsPayload {
  timestamp: number;
  platform?: string;
  source: string;
  lhmConnected: boolean;
  elevationRequired?: boolean;
  warnings: string[];
  cpu: CpuMetrics | null;
  gpu: GpuMetrics | null;
  ram: RamMetrics | null;
  disks: DiskMetrics[];
  volumes: VolumeMetrics[];
  fans: FanMetrics[];
  motherboard: MotherboardMetrics | null;
  network: NetworkInterfaceMetrics | null;
  interfaces: NetworkInterfaceMetrics[];
  adb: AdbState;
  clients?: ConnectedClientInfo[];
}

export interface PeripheralItem {
  category: string;
  name: string;
  detail: string;
  brand: BrandInfo | null;
}

export interface RecognizedBrandSummary extends BrandInfo {
  count: number;
  roles: string[];
  items: string[];
}

export interface HardwareSpecsPayload {
  collectedAt: number;
  error?: string;
  host: {
    hostname: string;
    platform: string;
    osName: string;
    osVersion: string;
    arch: string;
    uptimeHours: number | null;
    systemModel: string | null;
    brand: BrandInfo | null;
  };
  cpus: Array<{
    name: string;
    manufacturer: string;
    cores: number | null;
    threads: number | null;
    maxClockMhz: number | null;
    currentClockMhz: number | null;
    l3CacheMb: number | null;
    socket: string | null;
    brand: BrandInfo | null;
  }>;
  motherboard: {
    manufacturer: string | null;
    model: string;
    version: string | null;
    biosVendor: string | null;
    biosVersion: string | null;
    brand: BrandInfo | null;
  } | null;
  memoryModules: Array<{
    slot: string;
    capacityGb: number | null;
    speedMhz: number | null;
    manufacturer: string | null;
    partNumber: string | null;
    brand: BrandInfo | null;
  }>;
  gpus: Array<{
    name: string;
    vendor: string | null;
    vramGb: number | null;
    driverVersion: string | null;
    activeMode: string | null;
    deviceId: string;
    brand: BrandInfo | null;
  }>;
  storage: Array<{
    name: string;
    mediaType: string | null;
    busType: string | null;
    sizeGb: number | null;
    health: string | null;
    firmware: string | null;
    brand: BrandInfo | null;
  }>;
  peripherals: {
    monitors: PeripheralItem[];
    input: PeripheralItem[];
    audio: PeripheralItem[];
    network: PeripheralItem[];
    usb: PeripheralItem[];
  };
  brands: RecognizedBrandSummary[];
}

export interface PhoneStatusPayload {
  port: number;
  host: string;
  lanAvailable: boolean;
  primaryUrl: string;
  usbUrl: string;
  lanUrls: Array<{ interface: string; ip: string; url: string }>;
  qrSvg: string;
  adb: AdbState;
  clients: ConnectedClientInfo[];
}
