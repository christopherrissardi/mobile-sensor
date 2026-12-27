<div align="center">

# 📱 Mobile Sensor

**Turn any smartphone (Android or iPhone) into a real-time PC hardware telemetry, specifications, and peripheral inventory console over Wi-Fi or USB.**

[![Stack: Svelte 5 + TS](https://img.shields.io/badge/Frontend-Svelte%205%20%2B%20TypeScript-FF3E00?style=for-the-badge&logo=svelte&logoColor=white)](https://svelte.dev/)
[![Styling: Tailwind v4](https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Runtime: Node.js 18+](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

[Overview](#-overview) • [Features](#-features) • [Architecture](#-4-dedicated-sections) • [Requirements](#-requirements) • [Quick Start](#-quick-start) • [License](#-license)

</div>

---

## 📖 Overview

**Mobile Sensor** streams live PC hardware telemetry (~1 Hz via Server-Sent Events) to any smartphone or tablet over **Wi-Fi / LAN (QR Code)** or **USB cable (`adb reverse`)**. Built with **Svelte 5**, **TypeScript**, **Vite**, and **Tailwind CSS v4**, it uses GPU-composited meters (`transform: scaleX/scaleY`) and fine-grained DOM updates so even older phones stay cool and responsive during 24/7 monitoring.

---

## ✨ Features

| Feature | Description |
| :--- | :--- |
| **🪟 Windows 3-Tier Collector** | Combines **LibreHardwareMonitor HTTP (`:8085`)**, an in-memory `LibreHardwareMonitorLib.dll` bridge, and **Windows CIM / Registry / EDID / `nvidia-smi`** with 1-click **UAC elevation** |
| **🐧 Native Linux Collector** | Reads `/sys/class/hwmon`, `/sys/class/thermal`, `/proc/stat`, `/proc/cpuinfo`, `/proc/meminfo`, `/proc/net/dev`, `/sys/class/dmi`, `lspci`, `lsusb`, and `nvidia-smi` |
| **🏷️ Offline Brand Recognition** | Renders official vector SVGs via offline `simple-icons` for CPUs, GPUs, Motherboards, RAM, Drives, Monitors, Peripherals, and Smartphones (zero CDN dependency) |
| **📐 Adaptive Smartphone UI** | Detects phone brand, model, OS, and viewport over Wi-Fi or `adb shell getprop`; adapts from `320px` portrait to landscape and desktop via CSS Container Queries with **Wake Lock** & **PWA** support |

---

## 🧩 4 Dedicated Sections

| Section | Capabilities |
| :--- | :--- |
| **1. Monitor** | Real-time CPU (per-thread bars + 60s Horizon chart), GPU (Core/HotSpot, VRAM, fan RPM/PWM, power draw), RAM/Virtual Memory, Motherboard/Fans, Storage, and Network throughput |
| **2. Sensors** | Searchable, category-filterable sensor matrix (`Temperature`, `Load`, `Frequency`, `Power & Voltage`, `Fans`, `Disk & Network`) with sticky desktop headers and stacked mobile cards |
| **3. Hardware & Peripherals** | Interactive **Recognized Brands** directory + full technical ledger for CPU, Motherboard/BIOS, RAM DIMMs, GPUs, Physical Drives, EDID Monitors, and USB/HID/Audio/Bluetooth devices |
| **4. Smartphone** | Local SVG QR code for instant Wi-Fi pairing, live connected-screen detection, USB `adb reverse` controls (auto-launch, brightness, DPI scale), and PWA installation guide |

---

## 📂 Project Structure

```text
mobile-sensor/
├── client/          # Svelte 5 + TypeScript + Tailwind v4 frontend
├── docs/            # Architecture Decision Records (ADRs) & docs
├── public/          # Static PWA assets, icons, and webmanifest
├── scripts/         # Helper startup scripts (e.g., start-panel.ps1)
├── src/             # Node.js backend, SSE server & Windows/Linux collectors
├── test/            # Test suite
├── DESIGN.md        # UI/UX design system specification
├── PRODUCT.md       # Product specification
├── package.json     # Dependencies and npm scripts
├── LICENSE          # MIT License
└── README.md        # Project documentation
```

---

## 🛠️ Requirements

- **Node.js 18+**
- **Windows (optional, for physical CPU die / Motherboard / SuperIO fan sensors):**
  ```powershell
  winget install LibreHardwareMonitor.LibreHardwareMonitor
  ```
- **Android USB cable mode (optional):**
  ```powershell
  winget install Google.PlatformTools
  ```
- **Smartphone:** Android 8.0+ or iOS 15+ with any modern mobile browser (no APK required).

---

## 🚀 Quick Start

```powershell
# 1. Clone the repository
git clone https://github.com/christopherrissardi/mobile-sensor.git
cd mobile-sensor

# 2. Install dependencies and build the Svelte 5 frontend
npm install
npm run build

# 3. Start the server (listens on 0.0.0.0:8787 for PC, Wi-Fi LAN, and USB ADB)
npm start
```

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

<div align="center">

Made with ☕ by [**Christopher Rissardi**](https://github.com/christopherrissardi)

</div>