<script lang="ts">
  import { Search, X } from '@lucide/svelte';
  import type { BrandInfo, HardwareSpecsPayload, MetricsPayload } from '../types';
  import BrandIcon from './BrandIcon.svelte';

  interface Props {
    metrics: MetricsPayload | null;
    specs: HardwareSpecsPayload | null;
  }

  let { metrics, specs }: Props = $props();

  type SensorCategory = 'all' | 'temp' | 'load' | 'clock' | 'power' | 'fan' | 'io';

  interface SensorRow {
    id: string;
    category: Exclude<SensorCategory, 'all'>;
    component: string;
    brand: BrandInfo | null;
    iconKind: 'cpu' | 'gpu' | 'board' | 'ram' | 'disk' | 'network';
    sensor: string;
    value: string;
    secondary: string;
    statusLabel: string;
    statusClass: string;
  }

  let query = $state('');
  let selectedCategory = $state<SensorCategory>('all');

  const CATEGORIES: Array<{ id: SensorCategory; label: string }> = [
    { id: 'all', label: 'Todos' },
    { id: 'temp', label: 'Temperatura' },
    { id: 'load', label: 'Carga' },
    { id: 'clock', label: 'Frequência' },
    { id: 'power', label: 'Energia & Tensão' },
    { id: 'fan', label: 'Ventoinhas' },
    { id: 'io', label: 'Disco & Rede' }
  ];

  function fmt(v: number | null | undefined, digits = 0): string {
    if (v === null || v === undefined || Number.isNaN(v)) return '--';
    return digits > 0 ? v.toFixed(digits) : String(Math.round(v));
  }

  function tempBadge(t: number | null | undefined) {
    if (t === null || t === undefined) return { label: 'Indisponível', cls: 'pill-neutral' };
    if (t >= 83) return { label: 'Crítico', cls: 'pill-crit' };
    if (t >= 70) return { label: 'Aquecido', cls: 'pill-warn' };
    return { label: 'Nominal', cls: 'pill-ok' };
  }

  function loadBadge(p: number | null | undefined) {
    if (p === null || p === undefined) return { label: '--', cls: 'pill-neutral' };
    if (p >= 90) return { label: 'Saturado', cls: 'pill-crit' };
    if (p >= 72) return { label: 'Elevado', cls: 'pill-warn' };
    return { label: 'Normal', cls: 'pill-ok' };
  }

  let allRows = $derived.by<SensorRow[]>(() => {
    if (!metrics) return [];
    const rows: SensorRow[] = [];
    const cpu = metrics.cpu;
    const gpu = metrics.gpu;
    const ram = metrics.ram;
    const mb = metrics.motherboard;

    const cpuBrand = cpu?.brand ?? specs?.cpus?.[0]?.brand ?? null;
    const gpuBrand = gpu?.brand ?? specs?.gpus?.[0]?.brand ?? null;
    const mbBrand = mb?.brand ?? specs?.motherboard?.brand ?? null;

    if (cpu) {
      const tb = cpu.tempC !== null ? tempBadge(cpu.tempC) : (metrics.elevationRequired ? { label: 'Requer UAC', cls: 'pill-warn' } : { label: 'Sem sensor', cls: 'pill-neutral' });
      rows.push({
        id: 'cpu-temp',
        category: 'temp',
        component: cpu.name,
        brand: cpuBrand,
        iconKind: 'cpu',
        sensor: 'CPU Package / Tctl',
        value: cpu.tempC !== null ? `${fmt(cpu.tempC, 1)} °C` : '--',
        secondary: cpu.tempMaxC !== null ? `Pico ${fmt(cpu.tempMaxC, 1)} °C` : '--',
        statusLabel: tb.label,
        statusClass: tb.cls
      });

      const lb = loadBadge(cpu.loadPct);
      rows.push({
        id: 'cpu-load',
        category: 'load',
        component: cpu.name,
        brand: cpuBrand,
        iconKind: 'cpu',
        sensor: 'Carga Total CPU',
        value: `${fmt(cpu.loadPct, 1)} %`,
        secondary: cpu.maxLoadPct !== null ? `Máx Thread ${fmt(cpu.maxLoadPct, 1)} %` : `${cpu.threads.length} threads`,
        statusLabel: lb.label,
        statusClass: lb.cls
      });

      if (cpu.clockMhz !== null) {
        rows.push({
          id: 'cpu-clock',
          category: 'clock',
          component: cpu.name,
          brand: cpuBrand,
          iconKind: 'cpu',
          sensor: 'Clock de Pico CPU',
          value: `${cpu.clockMhz} MHz`,
          secondary: cpu.avgClockMhz ? `Média ${cpu.avgClockMhz} MHz` : (cpu.busSpeedMhz ? `Bus ${fmt(cpu.busSpeedMhz, 1)} MHz` : '--'),
          statusLabel: 'Ativo',
          statusClass: 'pill-info'
        });
      }

      if (cpu.powerW !== null || cpu.vcoreV !== null) {
        rows.push({
          id: 'cpu-power',
          category: 'power',
          component: cpu.name,
          brand: cpuBrand,
          iconKind: 'cpu',
          sensor: 'Consumo Package / Vcore',
          value: cpu.powerW !== null ? `${fmt(cpu.powerW, 1)} W` : `${fmt(cpu.vcoreV, 3)} V`,
          secondary: cpu.vcoreV !== null ? `Vcore ${fmt(cpu.vcoreV, 3)} V${cpu.socV ? ` · SoC ${fmt(cpu.socV, 3)} V` : ''}` : '--',
          statusLabel: 'Nominal',
          statusClass: 'pill-ok'
        });
      }

      for (const c of cpu.coreClocks) {
        rows.push({
          id: `cpu-cclk-${c.name}`,
          category: 'clock',
          component: cpu.name,
          brand: cpuBrand,
          iconKind: 'cpu',
          sensor: `Frequência Núcleo ${c.name}`,
          value: `${c.mhz} MHz`,
          secondary: 'Core Clock',
          statusLabel: 'Ativo',
          statusClass: 'pill-info'
        });
      }

      for (const th of cpu.threads) {
        const tlb = loadBadge(th.loadPct);
        rows.push({
          id: `cpu-th-${th.name}`,
          category: 'load',
          component: cpu.name,
          brand: cpuBrand,
          iconKind: 'cpu',
          sensor: `Carga Thread ${th.name}`,
          value: `${fmt(th.loadPct, 1)} %`,
          secondary: 'Thread Lógica',
          statusLabel: tlb.label,
          statusClass: tlb.cls
        });
      }
    }

    if (gpu) {
      const gtb = tempBadge(gpu.tempC);
      rows.push({
        id: 'gpu-temp',
        category: 'temp',
        component: gpu.name,
        brand: gpuBrand,
        iconKind: 'gpu',
        sensor: 'GPU Core Temperature',
        value: gpu.tempC !== null ? `${fmt(gpu.tempC, 1)} °C` : '--',
        secondary: gpu.hotspotC !== null ? `HotSpot ${fmt(gpu.hotspotC, 1)} °C` : (gpu.tempMaxC !== null ? `Pico ${fmt(gpu.tempMaxC, 1)} °C` : '--'),
        statusLabel: gtb.label,
        statusClass: gtb.cls
      });

      const glb = loadBadge(gpu.loadPct);
      rows.push({
        id: 'gpu-load',
        category: 'load',
        component: gpu.name,
        brand: gpuBrand,
        iconKind: 'gpu',
        sensor: 'Carga Núcleo 3D GPU',
        value: `${fmt(gpu.loadPct, 1)} %`,
        secondary: `MemCtrl ${fmt(gpu.memCtrlLoadPct, 0)}% · Vídeo ${fmt(gpu.videoLoadPct, 0)}%`,
        statusLabel: glb.label,
        statusClass: glb.cls
      });

      if (gpu.vramUsedMb !== null) {
        const vlb = loadBadge(gpu.vramPct);
        rows.push({
          id: 'gpu-vram',
          category: 'load',
          component: gpu.name,
          brand: gpuBrand,
          iconKind: 'gpu',
          sensor: 'Alocação VRAM Dedicada',
          value: `${gpu.vramUsedMb} MB`,
          secondary: gpu.vramTotalMb ? `Total ${gpu.vramTotalMb} MB (${fmt(gpu.vramPct, 1)}%)` : '--',
          statusLabel: vlb.label,
          statusClass: vlb.cls
        });
      }

      if (gpu.clockMhz !== null || gpu.memClockMhz !== null) {
        rows.push({
          id: 'gpu-clocks',
          category: 'clock',
          component: gpu.name,
          brand: gpuBrand,
          iconKind: 'gpu',
          sensor: 'GPU Core & Memory Clock',
          value: `${gpu.clockMhz ?? '--'} MHz`,
          secondary: gpu.memClockMhz ? `VRAM ${gpu.memClockMhz} MHz` : '--',
          statusLabel: 'Ativo',
          statusClass: 'pill-info'
        });
      }

      if (gpu.powerW !== null || gpu.coreVoltageV !== null) {
        rows.push({
          id: 'gpu-power',
          category: 'power',
          component: gpu.name,
          brand: gpuBrand,
          iconKind: 'gpu',
          sensor: 'Consumo GPU Board Power',
          value: gpu.powerW !== null ? `${fmt(gpu.powerW, 1)} W` : '--',
          secondary: [gpu.powerPct !== null ? `TDP ${fmt(gpu.powerPct, 0)}%` : null, gpu.coreVoltageV ? `${fmt(gpu.coreVoltageV, 3)} V` : null].filter(Boolean).join(' · ') || '--',
          statusLabel: 'Nominal',
          statusClass: 'pill-ok'
        });
      }

      if (gpu.fanRpm !== null || gpu.fanPct !== null) {
        rows.push({
          id: 'gpu-fan',
          category: 'fan',
          component: gpu.name,
          brand: gpuBrand,
          iconKind: 'gpu',
          sensor: 'Cooler da GPU',
          value: gpu.fanRpm ? `${gpu.fanRpm} RPM` : `${fmt(gpu.fanPct, 0)} %`,
          secondary: gpu.fanPct !== null ? `PWM ${fmt(gpu.fanPct, 0)} %` : 'Tacômetro',
          statusLabel: 'Ativo',
          statusClass: 'pill-ok'
        });
      }
    }

    if (ram) {
      const rlb = loadBadge(ram.loadPct);
      rows.push({
        id: 'ram-main',
        category: 'load',
        component: 'Memória do Sistema',
        brand: specs?.memoryModules?.[0]?.brand ?? null,
        iconKind: 'ram',
        sensor: 'Uso de RAM Física',
        value: `${fmt(ram.usedGb, 1)} GB (${fmt(ram.loadPct, 1)}%)`,
        secondary: `Total ${fmt(ram.totalGb, 1)} GB · Livre ${fmt(ram.availGb, 1)} GB`,
        statusLabel: rlb.label,
        statusClass: rlb.cls
      });
    }

    if (mb) {
      for (const t of mb.temps || []) {
        const mtb = tempBadge(t.tempC);
        rows.push({
          id: `mb-temp-${t.name}`,
          category: 'temp',
          component: mb.name,
          brand: mbBrand,
          iconKind: 'board',
          sensor: `Placa-Mãe: ${t.name}`,
          value: `${fmt(t.tempC, 1)} °C`,
          secondary: 'SuperIO Sensor',
          statusLabel: mtb.label,
          statusClass: mtb.cls
        });
      }
      for (const v of mb.voltages || []) {
        rows.push({
          id: `mb-volt-${v.name}`,
          category: 'power',
          component: mb.name,
          brand: mbBrand,
          iconKind: 'board',
          sensor: `Tensão ${v.name}`,
          value: `${fmt(v.valV, 3)} V`,
          secondary: 'Trilho Placa-Mãe',
          statusLabel: 'Nominal',
          statusClass: 'pill-ok'
        });
      }
    }

    for (const f of metrics.fans || []) {
      if (f.name === 'GPU Fan') continue;
      rows.push({
        id: `fan-${f.name}`,
        category: 'fan',
        component: mb?.name || 'Chassi / Placa-Mãe',
        brand: mbBrand,
        iconKind: 'board',
        sensor: f.name,
        value: `${f.rpm} RPM`,
        secondary: 'Ventoinha Ativa',
        statusLabel: 'Ativo',
        statusClass: 'pill-ok'
      });
    }

    for (const d of metrics.disks || []) {
      if (d.tempC !== null) {
        const dtb = tempBadge(d.tempC);
        rows.push({
          id: `disk-temp-${d.name}`,
          category: 'temp',
          component: d.name,
          brand: d.brand ?? null,
          iconKind: 'disk',
          sensor: 'Temperatura SMART',
          value: `${fmt(d.tempC, 1)} °C`,
          secondary: d.lifePct !== null ? `Saúde ${d.lifePct}%` : d.kind.toUpperCase(),
          statusLabel: dtb.label,
          statusClass: dtb.cls
        });
      }
      rows.push({
        id: `disk-io-${d.name}`,
        category: 'io',
        component: d.name,
        brand: d.brand ?? null,
        iconKind: 'disk',
        sensor: 'Taxa Leitura / Escrita',
        value: `R ${fmt(d.readMBs, 1)} · W ${fmt(d.writeMBs, 1)} MB/s`,
        secondary: d.usedPct !== null ? `Ocupado ${fmt(d.usedPct, 0)}%` : 'Throughput Físico',
        statusLabel: 'Ativo',
        statusClass: 'pill-info'
      });
    }

    for (const vol of metrics.volumes || []) {
      const vlb = loadBadge(vol.usedPct);
      rows.push({
        id: `vol-${vol.drive}`,
        category: 'io',
        component: `Partição ${vol.drive}`,
        brand: null,
        iconKind: 'disk',
        sensor: vol.label ? `Volume ${vol.label}` : 'Capacidade Lógica',
        value: `${fmt(vol.usedGb, 1)} / ${fmt(vol.sizeGb, 1)} GB`,
        secondary: `Livre ${fmt(vol.freeGb, 1)} GB (${fmt(vol.usedPct, 0)}%)`,
        statusLabel: vlb.label,
        statusClass: vlb.cls
      });
    }

    for (const ni of metrics.interfaces || []) {
      rows.push({
        id: `nic-${ni.name}`,
        category: 'io',
        component: ni.name,
        brand: resolveNicBrand(ni.name),
        iconKind: 'network',
        sensor: 'Tráfego de Rede (Down / Up)',
        value: `↓ ${fmt(ni.downMbps, 2)} · ↑ ${fmt(ni.upMbps, 2)} Mbps`,
        secondary: `Sessão ↓ ${fmt(ni.dataDownGb, 2)} GB · ↑ ${fmt(ni.dataUpGb, 2)} GB`,
        statusLabel: 'Online',
        statusClass: 'pill-ok'
      });
    }

    return rows;
  });

  function resolveNicBrand(nicName: string): BrandInfo | null {
    const match = specs?.peripherals?.network?.find((n) =>
      n.detail.toLowerCase().includes(nicName.toLowerCase()) ||
      n.name.toLowerCase().includes(nicName.toLowerCase())
    );
    return match?.brand ?? null;
  }

  let filteredRows = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter((r) => {
      if (selectedCategory !== 'all' && r.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        r.sensor.toLowerCase().includes(q) ||
        r.component.toLowerCase().includes(q) ||
        (r.brand?.name.toLowerCase().includes(q) ?? false)
      );
    });
  });

  function resetFilters() {
    query = '';
    selectedCategory = 'all';
  }
</script>

<section class="pane">
  <header class="pane-head flex-wrap">
    <div class="flex items-center gap-2.5">
      <h2 class="text-[0.95rem] font-semibold text-[var(--ink-primary)]">
        Matriz Completa de Sensores
      </h2>
      <span class="status-pill pill-neutral num-data">{filteredRows.length} leituras</span>
    </div>

    <div class="relative flex-1 min-w-[13rem] max-w-[21rem]">
      <Search size={15} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none" aria-hidden="true" />
      <input
        type="search"
        bind:value={query}
        placeholder="Filtrar sensor, hardware ou marca…"
        aria-label="Filtrar sensores"
        class="w-full pl-8 pr-8 py-1.5 rounded-lg bg-[var(--surface-0)] border border-[var(--border-line)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
      />
      {#if query}
        <button
          type="button"
          onclick={() => (query = '')}
          aria-label="Limpar busca"
          class="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--ink-secondary)] bg-transparent border-0 p-1 cursor-pointer min-h-0 min-w-0"
        >
          <X size={14} aria-hidden="true" />
        </button>
      {/if}
    </div>
  </header>

  <div class="px-3.5 py-2.5 border-b border-[var(--border-subtle)] flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    {#each CATEGORIES as cat (cat.id)}
      <button
        type="button"
        onclick={() => (selectedCategory = cat.id)}
        class="flex-none shrink-0 px-3 py-1 rounded-md text-xs font-semibold cursor-pointer border transition-colors whitespace-nowrap {selectedCategory === cat.id
          ? 'bg-[var(--accent-surface)] text-[#7DD3FC] border-[#38BDF8]'
          : 'bg-[var(--surface-0)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:text-[var(--ink-primary)]'}"
      >
        {cat.label}
      </button>
    {/each}
  </div>

  {#if metrics?.warnings && metrics.warnings.length > 0}
    <div class="px-3.5 py-2 bg-[rgba(245,158,11,0.08)] border-b border-[rgba(245,158,11,0.28)] text-xs text-[#FDE68A]">
      {metrics.warnings.join(' · ')}
    </div>
  {/if}

  {#if filteredRows.length === 0}
    <div class="p-8 text-center">
      <p class="text-sm text-[var(--ink-secondary)] mb-3">
        Nenhum sensor corresponde ao filtro atual.
      </p>
      <button type="button" class="btn-action" onclick={resetFilters}>
        Restaurar todos os sensores
      </button>
    </div>
  {:else}
    <div role="region" aria-labelledby="sensors-table-caption" class="sensor-table-region">
      <table class="sensor-table">
        <caption id="sensors-table-caption" class="sr-only">
          Leituras em tempo real dos sensores do computador
        </caption>
        <thead>
          <tr>
            <th scope="col">Sensor</th>
            <th scope="col">Componente / Marca</th>
            <th scope="col">Leitura Atual</th>
            <th scope="col">Referência / Pico</th>
            <th scope="col">Estado</th>
          </tr>
        </thead>
        <tbody>
          {#each filteredRows as row (row.id)}
            <tr>
              <th scope="row" class="font-medium text-[var(--ink-primary)]">{row.sensor}</th>
              <td data-label="Componente">
                <span class="inline-flex items-center gap-2 min-w-0">
                  <BrandIcon brand={row.brand} category={row.iconKind} size={15} />
                  <span class="truncate max-w-[16rem]" title={row.component}>{row.component}</span>
                </span>
              </td>
              <td data-label="Atual" class="num-data font-semibold text-[var(--ink-primary)]">{row.value}</td>
              <td data-label="Referência" class="num-data text-[var(--ink-secondary)]">{row.secondary}</td>
              <td data-label="Estado">
                <span class="status-pill {row.statusClass}">{row.statusLabel}</span>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</section>
