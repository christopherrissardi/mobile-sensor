# ADR 0001: Cross-Platform Telemetry Engine & Future Native Backend Roadmap

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

Mobile Sensor turns any smartphone into a real-time (~1 Hz) PC hardware telemetry and hardware/peripheral specification display over Wi-Fi LAN or USB (`adb reverse`).

Two requirements shape the architecture:
1. **Front-end runtime efficiency across all smartphones:** Phones recycled as dedicated PC displays range from older Android 8/9 devices to modern 120 Hz OLED flagships and iPhones. Continuous 1 Hz telemetry updates can cause battery drain and thermal throttling if a heavy Virtual DOM reconciles full component trees every second.
2. **Cross-platform sensor & hardware discovery (Windows primary + Linux):**
   - On **Windows**, physical die temperatures (AMD SMU `Tctl/Tdie`, Intel `Package`), voltages (`Vcore`, `+12V`), and motherboard SuperIO fan RPMs require kernel driver access (`PawnIO` via `LibreHardwareMonitor`) running with an Administrator token, while GPU (`nvidia-smi` / `LibreHardwareMonitorLib.dll`), thread loads, RAM, storage, network, and PnP/CIM hardware specs can be queried even without elevation.
   - On **Linux**, kernel drivers expose sensors directly through `/sys/class/hwmon`, `/sys/class/thermal`, `/proc/stat`, `/proc/meminfo`, `/proc/net/dev`, `/sys/class/dmi/id`, and `/sys/bus/usb/devices` without third-party GUI daemons.

## Decision

### 1. Front-End: Svelte 5 + TypeScript + Vite + Tailwind CSS v4
- **Svelte 5 (Runes)** compiles components into direct surgical DOM mutations without a Virtual DOM, keeping bundle weight minimal (~25–35 KB gzipped) and CPU frame time near zero during 1 Hz SSE streams.
- **Server-side Brand SVG Resolution (`simple-icons`):** Instead of shipping 3,300+ brand SVGs (~6 MB) to the mobile client, the backend resolves hardware, peripheral, and smartphone brands against the complete `simple-icons` catalog and transmits only `{ name, slug, hex, displayHex, svgPath }` for discovered devices.

### 2. Current Back-End: Modular Cross-Platform Node.js Collector
- **Windows Strategy (3-tier):**
  1. `LibreHardwareMonitor` HTTP JSON (`127.0.0.1:8085/data.json`) with 1-click UAC elevation (`Start-Process -Verb RunAs` + automatic `.config` provisioning).
  2. Persistent/direct `LibreHardwareMonitorLib.dll` bridge via PowerShell `.NET` + `nvidia-smi` + Windows CIM/PnP (`Win32_BaseBoard`, `Win32_Processor`, `Win32_PhysicalMemory`, `Get-PhysicalDisk`, `Win32_VideoController`, `Win32_PnPEntity`) so thread loads, GPU fan RPM/VRAM clocks, network throughput, hardware specs, and peripheral brands work even when port `8085` is offline.
- **Linux Strategy:** Native `sysfs`/`procfs` collector (`/sys/class/hwmon`, `/sys/class/thermal`, `/proc/stat`, `/proc/meminfo`, `/proc/net/dev`, `/sys/class/dmi/id`, `/sys/bus/usb/devices`, `nvidia-smi`).

### 3. Future Native Back-End Refactoring Recommendation
When packaging Mobile Sensor as a standalone single-binary desktop tray daemon without requiring Node.js installed on end-user PCs, two paths were evaluated:
- **Option A — Rust (`axum` + `sysinfo`/`hwmon` on Linux + `LibreHardwareMonitor` sidecar/COM or `windows-rs` on Windows):** Best single-binary cross-platform footprint (~6–10 MB RAM, native Linux + Windows builds), ideal for open-source distribution across Windows and Linux.
- **Option B — C# / .NET 8+ Worker Service (`ASP.NET Core Minimal API` + `LibreHardwareMonitorLib` NuGet):** Best pure-Windows integration because `LibreHardwareMonitorLib` runs natively in-process in C# (<1 ms per poll, installable as a Windows Service running as `LocalSystem` so UAC is approved once at install time), while also compiling for Linux (`net8.0`) reading `/sys/class/hwmon`.

The HTTP/SSE contract (`/api/metrics`, `/api/specs`, `/api/phone`, `/api/stream`) is kept runtime-agnostic so the Svelte 5 front-end requires zero changes during future backend migration to Rust or .NET 8+.

## Consequences

- Immediate support for both **Windows** (rich LHM + DLL + CIM + PnP + UAC launcher) and **Linux** (`hwmon` + `procfs` + `dmi` + `usb`) using the existing Node.js runtime.
- Zero external CDN requests at runtime: phones connected exclusively via USB `adb reverse` render all official brand SVG icons and Wi-Fi QR codes offline.
