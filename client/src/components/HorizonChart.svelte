<script lang="ts">
  interface Props {
    series: number[];
    unit?: string;
    label: string;
    warnAt?: number;
    critAt?: number;
    minBound?: number;
    maxBound?: number;
  }

  let {
    series = [],
    unit = '°C',
    label,
    warnAt = 72,
    critAt = 85,
    minBound = 0,
    maxBound = 100
  }: Props = $props();

  const W = 260;
  const H = 42;
  const MAX_POINTS = 60;

  let latest = $derived(series.length > 0 ? series[series.length - 1] : null);
  let peakInfo = $derived.by(() => {
    if (series.length === 0) return { val: null as number | null, idx: -1 };
    let maxVal = -Infinity;
    let maxIdx = 0;
    for (let i = 0; i < series.length; i++) {
      if (series[i] >= maxVal) {
        maxVal = series[i];
        maxIdx = i;
      }
    }
    return { val: maxVal, idx: maxIdx };
  });

  let strokeColor = $derived.by(() => {
    if (latest === null) return '#38BDF8';
    if (latest >= critAt) return '#EF4444';
    if (latest >= warnAt) return '#F59E0B';
    return '#10B981';
  });

  let fillColor = $derived.by(() => {
    if (latest === null) return 'rgba(56, 189, 248, 0.12)';
    if (latest >= critAt) return 'rgba(239, 68, 68, 0.16)';
    if (latest >= warnAt) return 'rgba(245, 158, 11, 0.15)';
    return 'rgba(16, 185, 129, 0.14)';
  });

  function toY(v: number): number {
    const span = Math.max(1, maxBound - minBound);
    const clamped = Math.max(minBound, Math.min(maxBound, v));
    const norm = (clamped - minBound) / span;
    return H - 4 - norm * (H - 9);
  }

  function toX(index: number, count: number): number {
    if (count <= 1) return W - 4;
    const offset = MAX_POINTS - count;
    return ((offset + index) / (MAX_POINTS - 1)) * (W - 8) + 4;
  }

  let geometry = $derived.by(() => {
    if (series.length < 2) {
      return { line: '', area: '', lastX: W - 4, lastY: H / 2, peakX: 0, peakY: 0 };
    }
    const pts: string[] = [];
    for (let i = 0; i < series.length; i++) {
      pts.push(`${toX(i, series.length).toFixed(1)},${toY(series[i]).toFixed(1)}`);
    }
    const firstX = toX(0, series.length).toFixed(1);
    const lastX = toX(series.length - 1, series.length);
    const lastY = toY(series[series.length - 1]);
    const peakX = peakInfo.idx >= 0 ? toX(peakInfo.idx, series.length) : lastX;
    const peakY = peakInfo.val !== null ? toY(peakInfo.val) : lastY;

    return {
      line: pts.join(' '),
      area: `${firstX},${H - 2} ${pts.join(' ')} ${lastX.toFixed(1)},${H - 2}`,
      lastX,
      lastY,
      peakX,
      peakY
    };
  });

  let warnY = $derived(toY(warnAt));
</script>

<div class="mt-2.5 pt-2 border-t border-[var(--border-subtle)]">
  <div class="flex items-center justify-between gap-2 text-xs text-[var(--ink-secondary)] mb-1">
    <span>{label}</span>
    {#if peakInfo.val !== null}
      <span class="num-data text-[var(--ink-muted)]">
        Pico 60s: <strong class="text-[var(--ink-primary)] font-semibold">{Math.round(peakInfo.val)}{unit}</strong>
      </span>
    {:else}
      <span class="num-data text-[var(--ink-muted)]">Aguardando amostras…</span>
    {/if}
  </div>

  <div class="relative h-[42px] w-full rounded-md bg-[var(--surface-0)] border border-[var(--border-subtle)] overflow-hidden">
    <svg class="w-full h-full block" viewBox="0 0 {W} {H}" preserveAspectRatio="none" aria-hidden="true">
      <line
        x1="0"
        y1={warnY}
        x2={W}
        y2={warnY}
        stroke="#263348"
        stroke-dasharray="3 3"
        stroke-width="1"
      />
      {#if geometry.area}
        <polygon points={geometry.area} fill={fillColor} />
        <polyline
          points={geometry.line}
          fill="none"
          stroke={strokeColor}
          stroke-width="1.75"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        <line
          x1={geometry.peakX}
          y1={geometry.peakY}
          x2={geometry.peakX}
          y2={H - 2}
          stroke={strokeColor}
          stroke-opacity="0.35"
          stroke-width="1"
        />
        <circle cx={geometry.lastX} cy={geometry.lastY} r="2.6" fill={strokeColor} />
      {/if}
    </svg>
    <span class="num-data pointer-events-none absolute left-1.5 bottom-0.5 text-[0.65rem] text-[var(--ink-muted)]">-60s</span>
    <span class="num-data pointer-events-none absolute right-1.5 top-0.5 text-[0.65rem] text-[var(--ink-muted)]">{warnAt}{unit}</span>
  </div>
</div>
