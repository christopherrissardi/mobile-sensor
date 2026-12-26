<script lang="ts">
  import { ArrowDown, ArrowUp, Fan, ShieldAlert } from '@lucide/svelte';
  import type { HardwareSpecsPayload, MetricsPayload } from '../types';
  import BrandIcon from './BrandIcon.svelte';
  import HorizonChart from './HorizonChart.svelte';

  interface Props {
    metrics: MetricsPayload | null;
    specs: HardwareSpecsPayload | null;
    cpuTempHistory: number[];
    cpuLoadHistory: number[];
    gpuTempHistory: number[];
    gpuLoadHistory: number[];
    elevating: boolean;
    onElevate: () => void;
  }

  let {
    metrics,
    specs,
    cpuTempHistory,
    cpuLoadHistory,
    gpuTempHistory,
    gpuLoadHistory,
    elevating,
    onElevate
  }: Props = $props();

  function fmt(v: number | null | undefined, digits = 0): string {
    if (v === null || v === undefined || Number.isNaN(v)) return '--';
    return digits > 0 ? v.toFixed(digits) : String(Math.round(v));
  }

  function thermalState(tempC: number | null | undefined) {
    if (tempC === null || tempC === undefined) {
      return { label: 'Sem leitura', cls: 'pill-neutral', bar: '#38BDF8' };
    }
    if (tempC >= 83) return { label: 'Crítico', cls: 'pill-crit', bar: '#EF4444' };
    if (tempC >= 70) return { label: 'Aquecido', cls: 'pill-warn', bar: '#F59E0B' };
    return { label: 'Nominal', cls: 'pill-ok', bar: '#10B981' };
  }

  function loadColor(pct: number | null | undefined): string {
    if (pct === null || pct === undefined) return '#38BDF8';
    if (pct >= 88) return '#EF4444';
    if (pct >= 70) return '#F59E0B';
    return '#38BDF8';
  }

  let cpu = $derived(metrics?.cpu ?? null);
  let gpu = $derived(metrics?.gpu ?? null);
  let ram = $derived(metrics?.ram ?? null);
  let mb = $derived(metrics?.motherboard ?? null);
  let net = $derived(metrics?.network ?? null);
  let disks = $derived(metrics?.disks ?? []);
  let volumes = $derived(metrics?.volumes ?? []);
  let fans = $derived(metrics?.fans ?? []);

  let cpuBrand = $derived(cpu?.brand ?? specs?.cpus?.[0]?.brand ?? null);
  let gpuBrand = $derived(gpu?.brand ?? specs?.gpus?.[0]?.brand ?? null);
  let mbBrand = $derived(mb?.brand ?? specs?.motherboard?.brand ?? null);
  let mbDisplayName = $derived(
    mb?.name ||
      (specs?.motherboard ? `${specs.motherboard.brand?.name || ''} ${specs.motherboard.model}`.trim() : 'Placa-Mãe')
  );

  let cpuThermal = $derived(thermalState(cpu?.tempC));
  let gpuThermal = $derived(thermalState(gpu?.tempC));
</script>

{#if !metrics}
  <div class="telemetry-grid" aria-busy="true" aria-label="Carregando telemetria">
    <div class="pane span-primary p-5 min-h-[13rem]">
      <div class="h-5 w-44 rounded bg-[var(--surface-3)] mb-4"></div>
      <div class="h-10 w-28 rounded bg-[var(--surface-3)] mb-4"></div>
      <div class="h-12 w-full rounded bg-[var(--surface-2)]"></div>
    </div>
    <div class="pane span-primary p-5 min-h-[13rem]">
      <div class="h-5 w-44 rounded bg-[var(--surface-3)] mb-4"></div>
      <div class="h-10 w-28 rounded bg-[var(--surface-3)] mb-4"></div>
      <div class="h-12 w-full rounded bg-[var(--surface-2)]"></div>
    </div>
  </div>
{:else}
  <div class="telemetry-grid">
    <!-- CPU TELEMETRY PANE -->
    <article class="pane span-primary">
      <header class="pane-head">
        <div class="flex items-center gap-2.5 min-w-0">
          <BrandIcon brand={cpuBrand} category="cpu" size={20} />
          <h2 class="text-[0.95rem] font-semibold text-[var(--ink-primary)] truncate" title={cpu?.name || 'CPU'}>
            {cpu?.name || 'Processador'}
          </h2>
        </div>
        <span class="status-pill {cpu?.tempC !== null ? cpuThermal.cls : (metrics.elevationRequired ? 'pill-warn' : 'pill-info')}">
          {#if cpu?.tempC !== null}
            {cpuThermal.label}
          {:else if metrics.elevationRequired}
            Requer UAC
          {:else}
            Ativo
          {/if}
        </span>
      </header>

      <div class="pane-body">
        <div class="flex flex-wrap items-end justify-between gap-3 mb-2.5">
          <div class="flex items-baseline gap-2">
            {#if cpu?.tempC !== null && cpu?.tempC !== undefined}
              <span class="num-data text-[1.85rem] font-bold leading-none text-[var(--ink-primary)]">
                {fmt(cpu.tempC, 0)}°C
              </span>
            {:else}
              <span class="num-data text-[1.85rem] font-bold leading-none text-[var(--ink-primary)]">
                {fmt(cpu?.loadPct, 0)}%
              </span>
              <span class="text-xs text-[var(--ink-secondary)]">uso total</span>
            {/if}
          </div>

          <div class="flex items-center gap-3 num-data text-xs text-[var(--ink-secondary)]">
            {#if cpu?.tempC !== null && cpu?.tempC !== undefined}
              <span>Uso <strong class="text-[var(--ink-primary)]">{fmt(cpu?.loadPct, 0)}%</strong></span>
            {/if}
            <span>Clock <strong class="text-[var(--ink-primary)]">{cpu?.clockMhz ? `${cpu.clockMhz} MHz` : '--'}</strong></span>
            {#if cpu?.powerW !== null && cpu?.powerW !== undefined}
              <span>Pkg <strong class="text-[var(--ink-primary)]">{fmt(cpu.powerW, 1)} W</strong></span>
            {/if}
          </div>
        </div>

        <div class="meter-track mb-2" role="progressbar" aria-label="Uso do processador" aria-valuenow={cpu?.loadPct ?? 0} aria-valuemin={0} aria-valuemax={100}>
          <div
            class="meter-fill"
            style="transform: scaleX({Math.max(0, Math.min(100, cpu?.loadPct ?? 0)) / 100}); background-color: {loadColor(cpu?.loadPct)};"
          ></div>
        </div>

        {#if cpu && cpu.threads.length > 0}
          <div class="mt-2.5">
            <div class="flex items-center justify-between text-xs text-[var(--ink-secondary)] mb-1">
              <span>Threads ({cpu.threads.length})</span>
              <span class="num-data">Máx núcleo: {fmt(cpu.maxLoadPct ?? cpu.loadPct, 0)}%</span>
            </div>
            <div
              class="grid gap-1 h-7 items-end p-1 rounded bg-[var(--surface-0)] border border-[var(--border-subtle)]"
              style="grid-template-columns: repeat({Math.min(32, cpu.threads.length)}, minmax(0, 1fr));"
              aria-label="Carga individual por thread"
            >
              {#each cpu.threads.slice(0, 32) as th (th.name)}
                <div class="h-full flex items-end bg-[var(--surface-2)] rounded-[2px] overflow-hidden" title="{th.name}: {fmt(th.loadPct, 0)}%">
                  <div
                    class="w-full h-full origin-bottom transition-transform duration-200"
                    style="transform: scaleY({Math.max(10, Math.min(100, th.loadPct ?? 0)) / 100}); background-color: {loadColor(th.loadPct)};"
                  ></div>
                </div>
              {/each}
            </div>
          </div>
        {/if}

        {#if cpu?.tempC !== null && cpu?.tempC !== undefined && cpuTempHistory.length > 0}
          <HorizonChart
            series={cpuTempHistory}
            unit="°C"
            label="Histórico Térmico CPU (60s)"
            warnAt={72}
            critAt={85}
            minBound={20}
            maxBound={100}
          />
        {:else}
          <HorizonChart
            series={cpuLoadHistory}
            unit="%"
            label="Histórico de Carga CPU (60s)"
            warnAt={75}
            critAt={90}
            minBound={0}
            maxBound={100}
          />
        {/if}

        <dl class="spec-ledger mt-2 pt-1 border-t border-[var(--border-subtle)]">
          <div class="spec-row">
            <dt class="spec-term">Temperatura / Pico</dt>
            <dd class="spec-val num-data">
              {#if cpu?.tempC !== null && cpu?.tempC !== undefined}
                {fmt(cpu.tempC, 1)} °C (Pico {fmt(cpu.tempMaxC, 0)} °C)
              {:else if metrics.elevationRequired}
                <button type="button" class="text-[var(--warn)] underline cursor-pointer bg-transparent border-0 p-0 min-h-0 min-w-0 text-xs font-semibold" onclick={onElevate} disabled={elevating}>
                  {elevating ? 'Solicitando UAC…' : 'Liberar leitura UAC'}
                </button>
              {:else}
                Indisponível
              {/if}
            </dd>
          </div>
          <div class="spec-row">
            <dt class="spec-term">Tensão Vcore / Consumo</dt>
            <dd class="spec-val num-data">
              {cpu?.vcoreV ? `${fmt(cpu.vcoreV, 3)} V` : '-- V'} · {cpu?.powerW ? `${fmt(cpu.powerW, 1)} W` : '-- W'}
            </dd>
          </div>
        </dl>
      </div>
    </article>

    <!-- GPU TELEMETRY PANE -->
    <article class="pane span-primary">
      <header class="pane-head">
        <div class="flex items-center gap-2.5 min-w-0">
          <BrandIcon brand={gpuBrand} category="gpu" size={20} />
          <h2 class="text-[0.95rem] font-semibold text-[var(--ink-primary)] truncate" title={gpu?.name || 'GPU'}>
            {gpu?.name || 'Placa de Vídeo'}
          </h2>
        </div>
        <span class="status-pill {gpuThermal.cls}">{gpuThermal.label}</span>
      </header>

      <div class="pane-body">
        {#if gpu}
          <div class="flex flex-wrap items-end justify-between gap-3 mb-2.5">
            <div class="flex items-baseline gap-2.5">
              <span class="num-data text-[1.85rem] font-bold leading-none text-[var(--ink-primary)]">
                {gpu.tempC !== null ? `${fmt(gpu.tempC, 0)}°C` : `${fmt(gpu.loadPct, 0)}%`}
              </span>
              {#if gpu.hotspotC !== null}
                <span class="num-data text-xs text-[var(--ink-secondary)]">HotSpot {fmt(gpu.hotspotC, 0)}°C</span>
              {/if}
            </div>

            <div class="flex items-center gap-3 num-data text-xs text-[var(--ink-secondary)]">
              <span>Carga <strong class="text-[var(--ink-primary)]">{fmt(gpu.loadPct, 0)}%</strong></span>
              <span>Core <strong class="text-[var(--ink-primary)]">{gpu.clockMhz ? `${gpu.clockMhz} MHz` : '--'}</strong></span>
              {#if gpu.powerW !== null}
                <span><strong class="text-[var(--ink-primary)]">{fmt(gpu.powerW, 1)} W</strong></span>
              {/if}
            </div>
          </div>

          <div class="meter-track mb-2.5" role="progressbar" aria-label="Carga da GPU" aria-valuenow={gpu.loadPct ?? 0} aria-valuemin={0} aria-valuemax={100}>
            <div
              class="meter-fill"
              style="transform: scaleX({Math.max(0, Math.min(100, gpu.loadPct ?? 0)) / 100}); background-color: {gpuThermal.bar};"
            ></div>
          </div>

          <div class="mb-1">
            <div class="flex items-center justify-between text-xs text-[var(--ink-secondary)] mb-1">
              <span>Memória de Vídeo (VRAM)</span>
              <span class="num-data text-[var(--ink-primary)]">
                {#if gpu.vramUsedMb !== null && gpu.vramTotalMb}
                  {(gpu.vramUsedMb / 1024).toFixed(1)} / {(gpu.vramTotalMb / 1024).toFixed(0)} GB ({fmt(gpu.vramPct, 0)}%)
                {:else}
                  --
                {/if}
              </span>
            </div>
            <div class="meter-track">
              <div
                class="meter-fill"
                style="transform: scaleX({Math.max(0, Math.min(100, gpu.vramPct ?? 0)) / 100}); background-color: #38BDF8;"
              ></div>
            </div>
          </div>

          {#if gpu.tempC !== null && gpuTempHistory.length > 0}
            <HorizonChart
              series={gpuTempHistory}
              unit="°C"
              label="Histórico Térmico GPU (60s)"
              warnAt={74}
              critAt={86}
              minBound={20}
              maxBound={100}
            />
          {:else}
            <HorizonChart
              series={gpuLoadHistory}
              unit="%"
              label="Histórico de Carga GPU (60s)"
              warnAt={75}
              critAt={92}
              minBound={0}
              maxBound={100}
            />
          {/if}

          <dl class="spec-ledger mt-2 pt-1 border-t border-[var(--border-subtle)]">
            <div class="spec-row">
              <dt class="spec-term">Ventoinha GPU</dt>
              <dd class="spec-val num-data">
                {gpu.fanRpm ? `${gpu.fanRpm} RPM` : ''}{gpu.fanRpm && gpu.fanPct !== null ? ' · ' : ''}{gpu.fanPct !== null ? `${fmt(gpu.fanPct, 0)}%` : (!gpu.fanRpm ? 'Zero RPM / --' : '')}
              </dd>
            </div>
            <div class="spec-row">
              <dt class="spec-term">Clock VRAM / Controladora</dt>
              <dd class="spec-val num-data">
                {gpu.memClockMhz ? `${gpu.memClockMhz} MHz` : '-- MHz'} · Ctrl {fmt(gpu.memCtrlLoadPct, 0)}%
              </dd>
            </div>
          </dl>
        {:else}
          <p class="text-sm text-[var(--ink-secondary)] my-4">
            Nenhuma GPU dedicada com telemetria ativa foi reportada pelo sistema.
          </p>
        {/if}
      </div>
    </article>

    <!-- MEMORY PANE -->
    <article class="pane span-quarter">
      <header class="pane-head">
        <div class="flex items-center gap-2 min-w-0">
          <BrandIcon brand={specs?.memoryModules?.[0]?.brand ?? null} category="ram" size={18} />
          <h2 class="text-sm font-semibold text-[var(--ink-primary)]">Memória RAM</h2>
        </div>
        <span class="num-data text-xs font-bold text-[var(--accent)]">{fmt(ram?.loadPct, 0)}%</span>
      </header>
      <div class="pane-body">
        <div class="flex items-baseline justify-between gap-2 mb-2">
          <span class="num-data text-xl font-bold text-[var(--ink-primary)]">
            {fmt(ram?.usedGb, 1)} <small class="text-xs font-normal text-[var(--ink-secondary)]">/ {fmt(ram?.totalGb, 1)} GB</small>
          </span>
          <span class="num-data text-xs text-[var(--ink-secondary)]">Livre {fmt(ram?.availGb, 1)} GB</span>
        </div>
        <div class="meter-track mb-3">
          <div
            class="meter-fill"
            style="transform: scaleX({Math.max(0, Math.min(100, ram?.loadPct ?? 0)) / 100}); background-color: {loadColor(ram?.loadPct)};"
          ></div>
        </div>
        <dl class="spec-ledger">
          <div class="spec-row">
            <dt class="spec-term">Memória Virtual / Commit</dt>
            <dd class="spec-val num-data">
              {#if ram?.virtual && ram.virtual.usedGb !== null}
                {fmt(ram.virtual.usedGb, 1)} / {fmt(ram.virtual.totalGb, 1)} GB
              {:else}
                --
              {/if}
            </dd>
          </div>
          <div class="spec-row">
            <dt class="spec-term">Módulos Instalados</dt>
            <dd class="spec-val num-data">
              {#if specs?.memoryModules && specs.memoryModules.length > 0}
                {specs.memoryModules.length}× DIMM{specs.memoryModules[0].speedMhz ? ` @ ${specs.memoryModules[0].speedMhz} MHz` : ''}
              {:else}
                --
              {/if}
            </dd>
          </div>
        </dl>
      </div>
    </article>

    <!-- MOTHERBOARD & FANS PANE -->
    <article class="pane span-quarter">
      <header class="pane-head">
        <div class="flex items-center gap-2 min-w-0">
          <BrandIcon brand={mbBrand} category="board" size={18} />
          <h2 class="text-sm font-semibold text-[var(--ink-primary)] truncate" title={mbDisplayName}>
            {mbDisplayName}
          </h2>
        </div>
        <span class="num-data text-xs font-semibold text-[var(--ink-secondary)]">
          {mb?.tempC !== null && mb?.tempC !== undefined ? `${fmt(mb.tempC, 0)}°C` : 'SuperIO'}
        </span>
      </header>
      <div class="pane-body">
        <dl class="spec-ledger">
          <div class="spec-row">
            <dt class="spec-term">Placa-Mãe / VRM</dt>
            <dd class="spec-val num-data">
              {#if mb?.tempC !== null && mb?.tempC !== undefined}
                {fmt(mb.tempC, 1)} °C
              {:else if metrics.elevationRequired}
                <span class="text-[var(--warn)]">Bloqueado (UAC)</span>
              {:else}
                --
              {/if}
            </dd>
          </div>
          {#if fans.length > 0}
            {#each fans.slice(0, 3) as f (f.name)}
              <div class="spec-row">
                <dt class="spec-term flex items-center gap-1.5">
                  <Fan size={13} class="text-[var(--accent)]" aria-hidden="true" />
                  <span>{f.name}</span>
                </dt>
                <dd class="spec-val num-data">{f.rpm} RPM</dd>
              </div>
            {/each}
          {:else}
            <div class="spec-row">
              <dt class="spec-term">Ventoinhas Reportadas</dt>
              <dd class="spec-val num-data text-[var(--ink-muted)]">
                {metrics.elevationRequired ? 'Requer Admin' : '0 RPM / Passivo'}
              </dd>
            </div>
          {/if}
          {#if mb?.voltages && mb.voltages.length > 0}
            <div class="spec-row">
              <dt class="spec-term">Trilho {mb.voltages[0].name}</dt>
              <dd class="spec-val num-data">{fmt(mb.voltages[0].valV, 3)} V</dd>
            </div>
          {/if}
        </dl>
      </div>
    </article>

    <!-- STORAGE & VOLUMES PANE -->
    <article class="pane span-quarter">
      <header class="pane-head">
        <div class="flex items-center gap-2 min-w-0">
          <BrandIcon brand={disks[0]?.brand ?? specs?.storage?.[0]?.brand ?? null} category="disk" size={18} />
          <h2 class="text-sm font-semibold text-[var(--ink-primary)]">Armazenamento</h2>
        </div>
        <span class="num-data text-xs text-[var(--ink-secondary)]">
          {disks[0]?.tempC !== null && disks[0]?.tempC !== undefined ? `${fmt(disks[0].tempC, 0)}°C` : `${volumes.length} vol.`}
        </span>
      </header>
      <div class="pane-body">
        {#if disks.length > 0}
          <dl class="spec-ledger mb-2">
            {#each disks.slice(0, 2) as d (d.name)}
              <div class="spec-row">
                <dt class="spec-term truncate max-w-[10.5rem]" title={d.name}>{d.name}</dt>
                <dd class="spec-val num-data">
                  {d.tempC !== null ? `${fmt(d.tempC, 0)}°C · ` : ''}R {fmt(d.readMBs, 1)} / W {fmt(d.writeMBs, 1)} MB/s
                </dd>
              </div>
            {/each}
          </dl>
        {/if}

        {#if volumes.length > 0}
          <div class="space-y-2">
            {#each volumes.slice(0, 3) as vol (vol.drive)}
              <div>
                <div class="flex items-center justify-between text-xs mb-1">
                  <span class="font-medium text-[var(--ink-primary)]">
                    {vol.drive} {vol.label ? `(${vol.label})` : ''}
                  </span>
                  <span class="num-data text-[var(--ink-secondary)]">
                    {fmt(vol.usedGb, 0)}/{fmt(vol.sizeGb, 0)} GB ({fmt(vol.usedPct, 0)}%)
                  </span>
                </div>
                <div class="meter-track">
                  <div
                    class="meter-fill"
                    style="transform: scaleX({Math.max(0, Math.min(100, vol.usedPct ?? 0)) / 100}); background-color: {(vol.usedPct ?? 0) > 88 ? '#EF4444' : '#38BDF8'};"
                  ></div>
                </div>
              </div>
            {/each}
          </div>
        {:else}
          <p class="text-xs text-[var(--ink-secondary)] m-0">Nenhum volume local listado.</p>
        {/if}
      </div>
    </article>

    <!-- NETWORK THROUGHPUT PANE -->
    <article class="pane span-quarter">
      <header class="pane-head">
        <div class="flex items-center gap-2 min-w-0">
          <BrandIcon brand={specs?.peripherals?.network?.[0]?.brand ?? null} category="network" size={18} />
          <h2 class="text-sm font-semibold text-[var(--ink-primary)] truncate">
            {net?.name || 'Rede Ativa'}
          </h2>
        </div>
        <span class="status-pill pill-info">Ao vivo</span>
      </header>
      <div class="pane-body">
        <div class="grid grid-cols-2 divide-x divide-[var(--border-subtle)] pb-2.5 mb-1.5 border-b border-[var(--border-subtle)]">
          <div class="pr-2.5">
            <div class="flex items-center gap-1 text-xs text-[var(--ink-secondary)] mb-0.5">
              <ArrowDown size={13} class="text-[#10B981]" aria-hidden="true" />
              <span>Download</span>
            </div>
            <div class="num-data text-base font-bold text-[var(--ink-primary)]">
              {fmt(net?.downMbps, 2)} <small class="text-xs font-normal text-[var(--ink-secondary)]">Mbps</small>
            </div>
          </div>

          <div class="pl-2.5">
            <div class="flex items-center gap-1 text-xs text-[var(--ink-secondary)] mb-0.5">
              <ArrowUp size={13} class="text-[#38BDF8]" aria-hidden="true" />
              <span>Upload</span>
            </div>
            <div class="num-data text-base font-bold text-[var(--ink-primary)]">
              {fmt(net?.upMbps, 2)} <small class="text-xs font-normal text-[var(--ink-secondary)]">Mbps</small>
            </div>
          </div>
        </div>

        <dl class="spec-ledger">
          <div class="spec-row">
            <dt class="spec-term">Tráfego Acumulado</dt>
            <dd class="spec-val num-data">
              ↓ {fmt(net?.dataDownGb, 2)} GB · ↑ {fmt(net?.dataUpGb, 2)} GB
            </dd>
          </div>
          <div class="spec-row">
            <dt class="spec-term">Interfaces Ativas</dt>
            <dd class="spec-val num-data">{metrics.interfaces?.length || (net ? 1 : 0)}</dd>
          </div>
        </dl>
      </div>
    </article>

    {#if metrics.elevationRequired}
      <section class="pane span-full border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.06)]">
        <div class="pane-body flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-start gap-2.5 min-w-0 flex-1">
            <ShieldAlert size={18} class="text-[#F59E0B] shrink-0 mt-0.5" aria-hidden="true" />
            <div class="text-xs text-[var(--ink-primary)]">
              <strong>Sensores de Kernel do Windows aguardando permissão de Administrador:</strong>
              <span class="text-[var(--ink-secondary)]">
                Carga das 12 threads, GPU completa, RAM, discos e rede já estão ativos via DLL híbrida. Para destravar temperaturas físicas de die da CPU (Tctl/Tdie), Vcore e SuperIO da placa-mãe ({mbDisplayName}), aprove o UAC uma vez no PC.
              </span>
            </div>
          </div>
          <button type="button" class="btn-action btn-warn shrink-0" onclick={onElevate} disabled={elevating}>
            {elevating ? 'Aguardando confirmação UAC…' : 'Ativar Sensores Admin (UAC)'}
          </button>
        </div>
      </section>
    {/if}
  </div>
{/if}
