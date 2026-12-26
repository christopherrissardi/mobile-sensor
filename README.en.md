# Mobile Sensor

[Português](README.md) | **English**

Turn any smartphone (Android or iPhone) into a **real-time PC hardware telemetry, specifications, and peripheral inventory console** (~1 Hz over SSE), connected via **Wi-Fi / LAN (QR Code)** or **USB cable (`adb reverse`)**.

- **Svelte 5 + TypeScript + Vite + Tailwind CSS v4 front-end:** Fine-grained reactive DOM updates with GPU-composited telemetry meters (`transform: scaleX/scaleY`), keeping both modern and older phones cool and responsive in 24/7 use.
- **Cross-platform collector (Windows-first + native Linux):**
  - **Windows:** 3-tier collector combining **LibreHardwareMonitor HTTP (`:8085`)** + **persistent in-memory `LibreHardwareMonitorLib.dll` bridge** + **Windows CIM / Registry / EDID (`WmiMonitorID`) / `nvidia-smi`**, plus a 1-click **UAC Administrator elevation** button in the UI to unlock physical CPU die (`Tctl/Tdie`), `Vcore`, and motherboard `SuperIO` sensors.
  - **Linux:** Native telemetry from `/sys/class/hwmon`, `/sys/class/thermal`, `/proc/stat`, `/proc/cpuinfo`, `/proc/meminfo`, `/proc/net/dev`, `/sys/class/dmi`, `lspci`, `lsusb`, and `nvidia-smi`.
- **Automatic Brand Recognition (offline `simple-icons`):** Identifies CPU, GPU, Motherboard, RAM, SSD/NVMe/HDD, Monitors (EDID), Mouse, Keyboard, Audio/Headsets, Network, and connected Smartphone brands, rendering **official vector SVGs** offline with zero CDN dependencies (so USB-only phones without Wi-Fi render cleanly).
- **Automatic Smartphone Recognition & Screen Adaptation:** Detects connected phone brand, model, OS, viewport, and orientation over Wi-Fi (Client Hints / User-Agent) and USB (`adb shell getprop`), adapting via *CSS Container Queries* from `320 px` portrait phones up to landscape phones and desktop monitors, with **Wake Lock** and full-screen PWA support.

---

## 4 Dedicated Sections

1. **Monitor:** Primary real-time view with CPU (per-thread bars + 60s *Horizon* chart with peak marker), GPU (Core/HotSpot, VRAM, fan RPM/PWM, power draw, and 60s *Horizon* chart), RAM/Virtual Memory, Motherboard/Fans, Storage volumes, and Network throughput.
2. **Sensores:** Searchable and filterable sensor matrix (`Temperatura`, `Carga`, `Frequência`, `Energia & Tensão`, `Ventoinhas`, `Disco & Rede`) with sticky headers on desktop and labeled stacked rows on mobile.
3. **Hardware & Periféricos:** Interactive **Recognized Brands** directory with 1-click filtering + full technical ledger for Processor, Motherboard/BIOS, RAM DIMM slots, GPUs (true 64-bit VRAM), Physical Drives, Monitors (EDID), and USB/HID/Audio/Bluetooth peripherals.
4. **Smartphone:** Local SVG QR code for instant Wi-Fi pairing, real-time recognized screens list, USB `adb reverse` status and remote controls (auto-launch on phone, brightness, DPI scale), smartphone requirements, and step-by-step PWA installation guide.

---

## Requirements

- **Node.js 18+**
- **Windows (for physical CPU die / Motherboard / SuperIO fan sensors):**
  ```powershell
  winget install LibreHardwareMonitor.LibreHardwareMonitor
  ```
  *(The dashboard includes a **Liberar Sensores Admin (UAC)** button that configures HTTP port `8085` and triggers the Windows UAC elevation prompt automatically.)*
- **Optional (only for Android USB cable mode):**
  ```powershell
  winget install Google.PlatformTools
  ```
- **Smartphone:** Any Android 8.0+ or iPhone/iPad (iOS 15+) with a modern mobile browser (Chrome, Safari, Samsung Internet, Firefox, Edge). No APK installation is required.

---

## Quick Start

```powershell
# Install dependencies and build the Svelte 5 front-end
npm install
npm run build

# Start the cross-platform server (listens on 0.0.0.0:8787 for PC + Wi-Fi LAN + USB ADB)
npm start
```

Or on Windows via the full launcher script (also starts elevated LibreHardwareMonitor and opens the dashboard on a USB-connected Android phone):
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-panel.ps1 -Lan
```

---

## API Endpoints

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/` | `GET` | Built Svelte 5 web application (`public/`) |
| `/api/stream` | `GET` | Real-time SSE telemetry and recognized clients stream (~1 Hz) |
| `/api/metrics` | `GET` | Current normalized sensor snapshot |
| `/api/specs` | `GET` | Full hardware, peripheral, and brand inventory (`?refresh=1` forces rescan) |
| `/api/phone` | `GET` | LAN URLs, offline SVG QR Code, USB ADB status, and recognized smartphones |
| `/api/client-hello` | `POST` | Registers connected smartphone model, brand, viewport, and orientation |
| `/api/elevate-lhm` | `POST` | Prompts Windows UAC elevation (`-Verb RunAs`) for LibreHardwareMonitor |
| `/api/open-phone` | `POST` | Launches the dashboard in the Android browser over USB ADB |
| `/api/device` | `POST` | Adjusts brightness, DPI scale, or resolution on a USB-connected Android device |

---

## Validation & Tests

```powershell
npm run check   # Svelte 5 + TypeScript type checks
npm run build   # Vite production build -> public/
npm test        # Automated test suite (sensors, brands, specs, and HTTP/SSE server)
```

For details on the cross-platform architecture and the future native binary packaging roadmap (Rust / C# .NET 8+), see [ADR 0001](docs/adr/0001-cross-platform-telemetry-architecture.md).

## License

[MIT](LICENSE)
