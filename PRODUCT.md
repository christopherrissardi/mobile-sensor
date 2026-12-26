# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Svelte 5 + TypeScript + Vite + Tailwind CSS v4 + simple-icons + lucide-svelte + qrcode on the front-end; cross-platform Node.js (Windows first-class via LibreHardwareMonitor HTTP/DLL + CIM/PnP + nvidia-smi, Linux via sysfs hwmon/thermal/procfs/dmi/usb + nvidia-smi, cross-platform ADB bridge) on the back-end.

## Users

PC builders, gamers, workstation operators, and hardware enthusiasts on Windows and Linux who repurpose any smartphone (modern or older Android/iOS browser over Wi-Fi LAN or Android over USB `adb reverse`) or secondary screen as a dedicated real-time hardware telemetry and system inventory display.

## Product Purpose

Turns any smartphone or browser on the local network or USB cable into a zero-APK, low-latency (~1 Hz SSE) PC hardware monitor, sensor inspector, hardware/peripheral brand inventory, and guided mobile display companion. Success means every connected hardware sensor, component specification, peripheral brand, and connected smartphone is automatically discovered and legible at a glance on any phone viewport or orientation.

## Positioning

Zero-APK cross-platform PC sensor and hardware inventory station (Windows first-class with 1-click UAC LibreHardwareMonitor elevation + DLL/CIM hybrid collector, plus native Linux `hwmon`/`procfs` support) that automatically resolves official vector brand marks (`simple-icons`) across internal PC components, connected peripherals, and paired smartphones over both Wi-Fi LAN and self-healing USB `adb reverse`.

## Operating Context

Runs continuously beside a desktop monitor or inside a PC case mount on a smartphone screen (portrait or landscape, compact 320–430 px mobile viewports up to tablet/desktop preview) in dim or mixed-light rooms, connected either via Wi-Fi LAN (`0.0.0.0:8787` with QR code pairing so the phone can stay on a wall charger) or via USB cable (`adb reverse tcp:8787 tcp:8787`).

## Capabilities and Constraints

- Live ~1s Server-Sent Events (`/api/stream`) and snapshot REST API (`/api/metrics`, `/api/specs`, `/api/phone`, `/api/elevate-lhm`, `/api/device`, `/api/open-phone`).
- Windows physical die/SuperIO sensors (CPU `Tctl/Tdie` °C, Vcore, Package W, motherboard VRM/system temperatures, fan RPMs) require Windows Administrator elevation (`PawnIO` driver); when un-elevated, the backend still collects per-thread CPU loads, GPU telemetry, RAM, storage, network throughput, and full hardware/peripheral inventory while offering 1-click UAC elevation for LibreHardwareMonitor.
- Linux systems read `/sys/class/hwmon`, `/sys/class/thermal`, `/proc/stat`, `/proc/meminfo`, `/proc/net/dev`, `/sys/class/dmi/id`, `/sys/bus/usb/devices`, and `nvidia-smi` natively.
- Single cohesive professional monitoring design system (all legacy multi-theme skins removed) that adapts automatically to any smartphone screen size and orientation.
- Offline-first assets: brand SVGs (`simple-icons`), UI icons, fonts, and QR generation must work locally without external CDN calls so USB-only (`adb reverse` with Wi-Fi off) phones render identically.

## Evidence on Hand

- Verified live hardware on host machine: `AMD Ryzen 5 5500` (12 logical threads), `Gigabyte Technology Co., Ltd. B450M DS3H V2` motherboard, `NVIDIA GeForce GTX 1080` (8 GB VRAM), `31.9 GB` RAM, logical drives `C:`, `D:`, `G:`, Razer USB peripherals, `LibreHardwareMonitor v0.9.6` + `PawnIO v2.2.0`, and Android `adb.exe`.
- No fabricated hardware numbers: unavailable sensors (e.g., un-elevated SuperIO sensors before UAC approval) must clearly display unavailable state (`--`) and actionable elevation guidance rather than synthetic readings.

## Product Principles

1. **Truthful telemetry over decoration:** Every number, brand mark, and device state comes from live hardware discovery; missing privilege or disconnected sensors explain why and how to unlock them.
2. **Phone-first viewport discipline:** Every view adapts cleanly from small portrait/landscape smartphones to desktop monitors without horizontal overflow or clipped controls.
3. **Offline LAN & USB resilience:** Zero external runtime CDN dependencies for icons, QR codes, or styling so USB-tethered phones without internet work reliably.
4. **Cross-platform by design, Windows-complete in depth:** Clean collector abstraction supporting Windows (`LHM HTTP` + `LHM DLL` + `CIM/PnP` + `nvidia-smi`) and Linux (`hwmon` + `procfs` + `sysfs` + `nvidia-smi`).
