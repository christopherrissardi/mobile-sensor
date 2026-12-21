# Mobile Sensor

[Português](README.md) | **English**

Turn any spare Android smartphone into a **real-time PC hardware & temperature display** (inspired by Turing Smart Screen and AIDA64 SensorPanel) — running straight in your phone's browser over **Wi-Fi (LAN)** or **USB (`adb reverse`)**.

- **Zero Android APK required** — runs in any mobile browser (compatible down to **Android 8+ / Chrome 68+**).
- **Zero `npm` dependencies** — pure Node.js (`node:http`) backend + vanilla HTML/CSS/JS frontend.
- **100% auto-detected hardware** — CPU, GPU, RAM, drives, motherboard thermals, voltages, fans, and network adapters are discovered automatically from your PC.

---

## How It Works

```text
[ Windows PC ]
  LibreHardwareMonitor (:8085/data.json) ──► Node.js SSE Bridge (:8787)
  (Auto-fallback: nvidia-smi + OS stats)          │
                                                  ├──► Wi-Fi LAN (http://<PC-IP>:8787)  [Recommended]
                                                  └──► USB Cable (adb reverse tcp:8787)
                                                  ▼
[ Android Phone Browser ]
  Live ~1s telemetry stream · 4 switchable themes · Dedicated full-screen layout
```

---

## Features

### 3 Dedicated Views
1. **Main Panel (`Painel`):** Sized to fit 100% inside a phone screen (both landscape and portrait) with zero endless scrolling.
2. **Sensors Sheet (`Sensores`):** Scrollable deep telemetry covering per-thread CPU load (up to 24 threads), per-core clocks & wattage, GPU Hot Spot, VRAM clock, PCIe Rx/Tx throughput, SSD SMART health (`Life %`), disk Read/Write MB/s, Windows drive partitions, motherboard VRM/Chipset temperatures, rail voltages (`Vcore`, `+12V`, `+5V`, `+3.3V`, `DIMM`), fan RPMs, and per-interface network traffic.
3. **Settings (`Ajustes`):** Separate customization panel for themes, backgrounds, accent palettes, font scale, orientation, and optional ADB screen controls (DPI scale, resolution presets, and brightness).

### 4 Distinct Theme Layouts
| Theme | Layout & Focus |
| :--- | :--- |
| **AMD Ryzen Red** | Wide top CPU hero banner + borderless AMD mark + live per-thread bar graph + 4 bottom cards |
| **NVIDIA GeForce** | Full-height left GPU tower with temperature ring & VRAM bar + right-side CPU/RAM/Disk/System stack |
| **Turing Dual Gauge** | Dual side-by-side circular SVG rings (CPU & GPU) + 3-column bottom summary strip |
| **AIDA64 Bench** | Ring-free 2×2 technical telemetry grid with live 60-second CPU & GPU sparklines |

*Hardware brand marks (**AMD**, **NVIDIA**, **Intel**) switch automatically based on the detected CPU and GPU vendors.*

---

## Requirements (Windows)

1. **[Node.js 18+](https://nodejs.org/)**
2. **[LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor)** *(recommended for CPU temperatures, SSDs, motherboard VRM/voltages, and fan RPM)*:
   ```powershell
   winget install LibreHardwareMonitor.LibreHardwareMonitor
   ```
   > The launcher script automatically enables LibreHardwareMonitor's built-in HTTP server (`127.0.0.1:8085`). Make sure LibreHardwareMonitor runs with Administrator privileges so hardware kernel drivers can read CPU and SuperIO sensors.
3. *(Optional)* **[Android SDK Platform-Tools (`adb`)](https://developer.android.com/tools/releases/platform-tools)** *(only needed for USB `adb reverse` mode, auto-launching the phone browser, or remote DPI/brightness controls)*:
   ```powershell
   winget install Google.PlatformTools
   ```

---

## Quick Start

### 1. Clone the repository
```powershell
git clone https://github.com/christopherrissardi/mobile-sensor.git
cd mobile-sensor
```

### 2. Start in Wi-Fi LAN mode *(Recommended)*
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-panel.ps1 -Lan
```
- Starts **LibreHardwareMonitor** (if installed) and launches the Node server on `0.0.0.0:8787`.
- Detects your PC's local LAN IP and prints the URL (e.g., `http://192.168.x.x:8787/`).
- If a USB-debugging Android device is attached, automatically opens that URL on the phone; otherwise, open the printed URL manually in your phone's browser.

> **Power tip for 24/7 use:** Standard motherboard USB ports typically supply only `500–900 mA`, which may not keep a phone charged with the screen continuously on. Using **Wi-Fi LAN mode (`-Lan`)** lets you plug the phone into a dedicated wall USB charger while still receiving live sensor updates without dropping the connection if a data cable shifts.

### 3. Alternative: USB-only mode (`adb reverse`)
If you do not want to use Wi-Fi on the phone:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-panel.ps1
```
- Forwards `tcp:8787` over USB (`adb reverse tcp:8787 tcp:8787`) and opens `http://127.0.0.1:8787/` on the phone.
- Includes a background ADB watcher that automatically restores `adb reverse` if the USB cable briefly reconnects.

### 4. Make it look like a dedicated display
- Tap **`FS`** in the top bar for fullscreen mode, or use Android Chrome's **`⋮` → Add to Home screen** to launch without the browser address bar.
- Tap **`▲`** to collapse the top navigation bar.

---

## Configuration & Endpoints

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/` | `GET` | Main sensor web app |
| `/api/metrics` | `GET` | Latest normalized JSON sensor snapshot |
| `/api/stream` | `GET` | Server-Sent Events (`SSE`) live stream (~1s interval) |
| `/api/theme` | `POST` | Live-sync `theme`, `bg`, `accent`, `fontScale`, or `orientation` across connected clients |
| `/api/device` | `POST` | Apply optional ADB display tweaks (`density`, `size`, `brightness`) |

Environment variables: `PORT` (default `8787`) and `HOST` (default `127.0.0.1`, or `0.0.0.0` with `-Lan`).

---

## Running Tests

```powershell
npm test
```

## License

[MIT](LICENSE)
