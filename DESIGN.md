---
name: Mobile Sensor
description: Precision hardware telemetry, brand-marked component inventory, and smartphone companion console
colors:
  cobalt-sky: "#38BDF8"
  cobalt-action: "#0369A1"
  cobalt-action-hover: "#075985"
  nominal-emerald: "#10B981"
  thermal-amber: "#F59E0B"
  critical-vermilion: "#EF4444"
  surface-0: "#0B0F17"
  surface-1: "#111723"
  surface-2: "#161E2E"
  surface-3: "#1E293B"
  border-subtle: "#1E293B"
  border-line: "#263348"
  border-strong: "#374967"
  ink-primary: "#F1F5F9"
  ink-secondary: "#A6B7CE"
  ink-muted: "#8296B2"
typography:
  display:
    fontFamily: "'Cascadia Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Consolas, monospace"
    fontSize: "1.85rem"
    fontWeight: 700
    lineHeight: 1
  headline:
    fontFamily: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "'Cascadia Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.3
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
components:
  button-primary:
    backgroundColor: "{colors.cobalt-action}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "7px 13px"
  button-primary-hover:
    backgroundColor: "{colors.cobalt-action-hover}"
  button-secondary:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "7px 13px"
  pane-surface:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "14px"
---

# Design System: Mobile Sensor

## Overview

**Creative North Star: "The Hardware Calibration & Component Passport Console"**

Mobile Sensor treats a repurposed smartphone or secondary display as a calibrated engineering telemetry instrument sitting beside a PC monitor or inside a case mount in dim or mixed-light rooms. Rather than decorating numbers with gaming neon halos, multi-skin themes, or heavy card-within-card nesting, the interface organizes live 1 Hz measurements and verified component specifications through stepped anodized slate surfaces, 1px hairline field rules, and official vector brand marks.

Every visual element carries operational truth: colour signals selection or thermal/privilege state, monospace numerals hold fixed tabular alignment across ticks, and hardware progress meters animate strictly on GPU-composited `transform` layers so older smartphones stay cool during 24/7 operation.

**Key Characteristics:**
- Four-step anodized graphite-navy to cool-slate tonal surface hierarchy (`#0B0F17` through `#1E293B`) with crisp 1px structural borders (`#263348`).
- Official single-color luminance-safe brand SVGs (`simple-icons` + geometric hardware marks) paired directly with discovered components, peripherals, and smartphones.
- Fixed `rem` typographic scale combining a clean system UI grotesk for labels with `tabular-nums` monospace strictly for live telemetry and hardware identifiers.
- Signature 60-second Thermal & Load Horizon Strip with threshold baseline and peak-hold marker inside primary processor and graphics modules.

## Colors

Cool anodized slate neutrals carry structure while high-clarity cobalt, emerald, amber, and vermilion reserve saturation exclusively for active selection and real hardware states.

### Primary
- **Cobalt Sky** (`#38BDF8`): Active tab indicator, focus rings, nominal load meters, and interactive brand filter selection.
- **Cobalt Action** (`#0369A1`) / **Cobalt Action Hover** (`#075985`): Primary action buttons (copying LAN URLs, launching panels on USB Android devices) maintaining 5.67:1 WCAG AA contrast with `#F8FAFC` text.

### Secondary
- **Nominal Emerald** (`#10B981`): Healthy thermal range (<70 °C), active LAN/USB stream badges, and live download indicators.
- **Thermal Amber** (`#F59E0B`): Elevated temperatures (70–82 °C) and actionable Windows UAC privilege prompts when kernel sensors are locked.
- **Critical Vermilion** (`#EF4444`): Thermal ceiling alerts (>=83 °C), saturated storage (>88%), and disconnected stream states.

### Neutral
- **Anodized Ground** (`#0B0F17`): Root canvas, chart wells, QR code framing contrast, and meter tracks.
- **Slate Work Plane** (`#111723`): Primary module surface (`.pane`).
- **Elevated Header Plane** (`#161E2E`): Sticky application shell bar and pane headers (`.pane-head`).
- **Control Slate** (`#1E293B`): Default interactive buttons, neutral pills, and subtle internal hairlines.
- **Structural Hairline** (`#263348`) & **Strong Hairline** (`#374967`): Outer pane borders, table header rules, and interactive control strokes.
- **Ice Slate Ink** (`#F1F5F9`), **Cool Secondary Ink** (`#A6B7CE`), & **Muted Telemetry Ink** (`#8296B2`): Cool-tinted foreground text hierarchy maintaining >=4.5:1 WCAG AA contrast across every surface plane.

### Named Rules
**The Tinted-Ink Rule.** Secondary and muted text are always tinted from the cool slate hue (`#A6B7CE`, `#8296B2`), never untinted gray (`#808080`), preserving legibility on dark anodized backgrounds.
**The Luminance-Clamped Brand Rule.** Official brand marks with near-black hex codes (such as Apple, Sony, or SteelSeries `#000000`) automatically lift to `#E2E8F0` so no brand icon disappears into a dark pane.

## Typography

**Display Font:** `'Cascadia Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Consolas, monospace`
**Body Font:** `'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif`
**Label/Mono Font:** `'Cascadia Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Consolas, monospace`

**Character:** Familiar, zero-latency system UI sans-serif keeps Portuguese labels effortless to scan at arm's length, while crisp tabular monospace anchors every moving number so digits never jitter horizontally during 1 Hz SSE updates.

### Hierarchy
- **Display** (700, `1.85rem`, line-height `1`): Primary live CPU and GPU headline temperature or load readout.
- **Headline** (600, `0.95rem`, line-height `1.35`, tracking `-0.02em`): Primary module headers (`AMD Ryzen 5 5500`, `NVIDIA GeForce GTX 1080`, `Matriz Completa de Sensores`).
- **Title** (600, `0.875rem`, line-height `1.35`, tracking `-0.02em`): Navigation tabs, secondary pane titles, and mobile stacked sensor row headers.
- **Body** (400–500, `0.8125rem`, line-height `1.45`): Specification ledger terms/values, responsive sensor table cells, and setup instructions.
- **Label** (600, `0.75rem`, line-height `1.3`): Status pills, horizon chart peak annotations, and compact badges.

### Named Rules
**The Tabular Measurement Rule.** Monospace (`font-variant-numeric: tabular-nums`) is used exclusively for sensor numbers, frequencies, capacities, IP URLs, and hardware bus identifiers—never as a decorative display costume on prose headings.
**The No-Eyebrow Rule.** Never place small tracked uppercase kicker labels above headings; module titles stand on their own alongside a peer brand icon and status badge.

## Layout

The workspace (`max-inline-size: 92rem`) uses CSS Container Queries (`container: workspace / inline-size`) rather than rigid viewport-only assumptions, respecting `env(safe-area-inset-*)` on notched smartphones in both orientations:
- **Compact Portrait Phones (<`36rem` / 320–575 px):** Single-column vertical stack (`1fr`, `0.75rem` gap); all 4 top navigation tabs remain visible in a single non-wrapping row (`Monitor`, `Sensores`, `Hardware`, `Smartphone`); sensor tables automatically transform into stacked labeled rows (`@container sensortable (inline-size < 36rem)`).
- **Landscape Smartphones & Tablets (`36rem`–`65.99rem` / 576–1055 px):** Balanced 2-column telemetry cockpit (`repeat(2, minmax(0, 1fr))`) placing CPU and GPU side by side above 2×2 system strips.
- **Desktop Workstations (>=`66rem` / 1056 px+):** 12-column grid where primary CPU/GPU panes span 6 columns each and Memory, Motherboard, Storage, and Network panes span 3 columns each.

## Elevation & Depth

Depth is expressed strictly through the **four-step tonal surface ramp** (`#0B0F17` recessed wells -> `#111723` work panes -> `#161E2E` headers/navigation -> `#1E293B` controls) paired with 1px structural borders (`#263348`). Drop shadows, glassmorphism `backdrop-filter` blurs, and neon glow halos are absent by design.

### Named Rules
**The Single-Elevation Declaration Rule.** Every container declares boundaries once via `1px solid` structural hairlines and surface tone—never combine borders with soft shadows or nested cards inside cards.

## Shapes

Work panes use `12px` outer corners (`11px` inner header top radius) with internal content divided by full-bleed or inset `1px` horizontal ledger hairlines (`#1E293B`). Interactive buttons and inputs use `8px` corners, horizon chart wells use `6px` corners, and semantic status badges use full `999px` pills.

## Components

### Buttons
- **Shape:** Crisp rounded rectangle (`8px` radius), minimum hit target `28px` on pointer devices and `44px` on coarse touch screens (`@media (pointer: coarse)`).
- **Primary:** Cobalt Action fill (`#0369A1`) with `#38BDF8` border and `#F8FAFC` text (`7px 13px` padding).
- **Hover / Focus:** Darkens to `#075985` on hover (`160ms ease-out`); `:focus-visible` renders a `2px solid #38BDF8` outline with `2px` offset.
- **Secondary & Warning:** Control Slate (`#1E293B`) with `#374967` border shifting to `#38BDF8` border on hover; UAC Warning variant uses translucent amber fill (`rgba(245, 158, 11, 0.18)`) with `#F59E0B` border.

### Chips
- **Style:** Pill badges (`999px` radius, `0.75rem` bold) and rectangular filter chips (`6px` radius, `flex-shrink: 0` inside horizontal scrollers).
- **State:** Semantic tinted fills (`pill-ok`, `pill-warn`, `pill-crit`, `pill-info`, `pill-neutral`) always pair hue with explicit Portuguese state words (`Nominal`, `Aquecido`, `Crítico`, `Requer UAC`).

### Cards / Containers
- **Corner Style:** `12px` radius (`.pane`).
- **Background:** `#111723` body with `#161E2E` header bar.
- **Shadow Strategy:** Flat tonal layering; zero `box-shadow`.
- **Border:** `1px solid #263348` outer stroke, `1px solid #1E293B` internal ledger dividers.
- **Internal Padding:** `12px 14px` header, `13.5px 14px` body.

### Inputs / Fields
- **Style:** Recessed `#0B0F17` ground, `1px solid #263348` stroke, `8px` radius, leading search icon and inline clear button.
- **Focus:** `2px solid #38BDF8` focus ring (`outline-offset: 2px`), `#38BDF8` caret.

### Navigation
- **Single-Row Tablist:** Sticky `#161E2E` header with `role="tablist"` (`focusgroup="tablist nomemory"`), roving Arrow/Home/End keyboard support, non-wrapping horizontal scroll, and a `3px solid #38BDF8` bottom border pseudo-element on `[aria-selected="true"]` that survives Windows Forced Colors mode without shifting layout dimensions.

### Live 60s Horizon Strip & Composited Meters (Signature Component)
- **Horizon Chart (`HorizonChart.svelte`):** `260×42` SVG well (`#0B0F17`) plotting a 60-sample trailing polyline and translucent area fill colored by current threshold state, complete with dashed warning rule, vertical peak-hold tick line, and live endpoint marker.
- **Composited Progress & Thread Meters:** Horizontal `.meter-fill` bars animate `transform: scaleX(...)` (`transform-origin: left center`) and CPU per-thread bars animate `transform: scaleY(...)` (`transform-origin: bottom`), avoiding layout reflows on every 1 Hz tick.

## Do's and Don'ts

### Do:
- **Do** animate telemetry bars exclusively via `transform: scaleX()` / `scaleY()` and `background-color` (`200–220ms ease-out`).
- **Do** divide multi-field hardware specifications inside a `.pane` using `<dl class="spec-ledger">` hairline rows rather than nesting sub-cards.
- **Do** set `flex: none` (`shrink-0`) on horizontal filter chips and navigation tabs so narrow 320–390 px smartphone viewports never squish button labels.
- **Do** display honest privilege guidance (`Requer UAC` + 1-click elevation trigger) whenever Windows kernel sensors are locked rather than displaying `0 °C` or synthetic numbers.

### Don't:
- **Don't** add eyebrows/kickers above headings, decorative pulsing dots without labels, gradient text, or multi-theme RGB skins.
- **Don't** set `overflow-x: hidden` on `html` or `body`; make components adapt via `@container` queries and `min-inline-size: 0`.
- **Don't** load icons, fonts, or QR generators from external CDNs at runtime; USB-tethered (`adb reverse`) phones without internet access must render 100% of the interface offline.
