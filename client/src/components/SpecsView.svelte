<script lang="ts">
  import { RefreshCw } from '@lucide/svelte';
  import type { BrandInfo, HardwareSpecsPayload, PeripheralItem } from '../types';
  import BrandIcon from './BrandIcon.svelte';

  interface Props {
    specs: HardwareSpecsPayload | null;
    loadingSpecs: boolean;
    onRefresh: () => void;
  }

  let { specs, loadingSpecs, onRefresh }: Props = $props();

  let selectedBrandKey = $state<string | null>(null);

  function brandKey(b: BrandInfo | null | undefined): string {
    if (!b) return '';
    return (b.slug || b.name).toLowerCase();
  }

  function isBrandActive(b: BrandInfo): boolean {
    return selectedBrandKey === brandKey(b);
  }

  function toggleBrand(b: BrandInfo) {
    const k = brandKey(b);
    selectedBrandKey = selectedBrandKey === k ? null : k;
  }

  function matchesBrand(b: BrandInfo | null | undefined): boolean {
    if (!selectedBrandKey) return true;
    return brandKey(b) === selectedBrandKey;
  }

  function filterPeripherals(items: PeripheralItem[]): PeripheralItem[] {
    if (!selectedBrandKey) return items;
    return items.filter((item) => matchesBrand(item.brand));
  }

  let totalRamGb = $derived.by(() => {
    if (!specs?.memoryModules) return 0;
    return specs.memoryModules.reduce((acc, m) => acc + (m.capacityGb || 0), 0);
  });

  let filteredMonitors = $derived(filterPeripherals(specs?.peripherals?.monitors ?? []));
  let filteredInput = $derived(filterPeripherals(specs?.peripherals?.input ?? []));
  let filteredAudio = $derived(filterPeripherals(specs?.peripherals?.audio ?? []));
  let filteredNetwork = $derived(filterPeripherals(specs?.peripherals?.network ?? []));
  let filteredUsb = $derived(filterPeripherals(specs?.peripherals?.usb ?? []));
</script>

{#if !specs}
  <section class="pane p-6" aria-busy="true">
    <div class="h-5 w-56 rounded bg-[var(--surface-3)] mb-4"></div>
    <div class="h-24 w-full rounded bg-[var(--surface-2)]"></div>
  </section>
{:else}
  <div class="space-y-3.5">
    <!-- RECOGNIZED BRANDS DIRECTORY -->
    <section class="pane">
      <header class="pane-head flex-wrap">
        <div class="flex items-center gap-2.5">
          <h2 class="text-[0.95rem] font-semibold text-[var(--ink-primary)]">
            Marcas Reconhecidas Automaticamente
          </h2>
          <span class="status-pill pill-info num-data">{specs.brands.length} marcas</span>
        </div>

        <div class="flex items-center gap-2">
          {#if selectedBrandKey}
            <button type="button" class="btn-action" onclick={() => (selectedBrandKey = null)}>
              Mostrar todas
            </button>
          {/if}
          <button type="button" class="btn-action" onclick={onRefresh} disabled={loadingSpecs}>
            <RefreshCw size={14} class={loadingSpecs ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{loadingSpecs ? 'Escaneando…' : 'Reescanear Hardware'}</span>
          </button>
        </div>
      </header>

      <div class="pane-body">
        {#if specs.brands.length === 0}
          <p class="text-sm text-[var(--ink-secondary)] m-0">
            Nenhuma marca identificada no inventário atual.
          </p>
        {:else}
          <div class="flex flex-wrap gap-2">
            {#each specs.brands as br (br.slug || br.name)}
              <button
                type="button"
                onclick={() => toggleBrand(br)}
                aria-pressed={isBrandActive(br)}
                class="inline-flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left cursor-pointer transition-colors {isBrandActive(br)
                  ? 'bg-[var(--accent-surface)] border-[#38BDF8] text-[var(--ink-primary)]'
                  : 'bg-[var(--surface-0)] border-[var(--border-line)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'}"
              >
                <BrandIcon brand={br} size={18} />
                <span>
                  <span class="block text-xs font-semibold leading-tight">{br.name}</span>
                  <span class="block text-[0.7rem] text-[var(--ink-secondary)] leading-tight">
                    {br.roles.join(' · ')} ({br.count})
                  </span>
                </span>
              </button>
            {/each}
          </div>
        {/if}
      </div>
    </section>

    <!-- CORE HARDWARE SPECIFICATIONS -->
    <div class="telemetry-grid">
      <!-- PROCESSOR & SYSTEM -->
      {#if !selectedBrandKey || specs.cpus.some((c) => matchesBrand(c.brand)) || matchesBrand(specs.host.brand)}
        <article class="pane span-half">
          <header class="pane-head">
            <div class="flex items-center gap-2.5 min-w-0">
              <BrandIcon brand={specs.cpus[0]?.brand ?? specs.host.brand} category="cpu" size={20} />
              <h2 class="text-sm font-semibold text-[var(--ink-primary)]">Processador &amp; Sistema</h2>
            </div>
            {#if specs.cpus[0]?.brand}
              <span class="status-pill pill-neutral">{specs.cpus[0].brand.name}</span>
            {/if}
          </header>
          <div class="pane-body">
            <dl class="spec-ledger">
              {#each specs.cpus as c (c.name)}
                <div class="spec-row">
                  <dt class="spec-term">Modelo da CPU</dt>
                  <dd class="spec-val font-semibold">{c.name}</dd>
                </div>
                <div class="spec-row">
                  <dt class="spec-term">Núcleos / Threads</dt>
                  <dd class="spec-val num-data">{c.cores ?? '--'} núcleos físicos · {c.threads ?? '--'} threads</dd>
                </div>
                <div class="spec-row">
                  <dt class="spec-term">Clock Base / Máx · Cache L3</dt>
                  <dd class="spec-val num-data">
                    {c.maxClockMhz ? `${c.maxClockMhz} MHz` : '--'}{c.l3CacheMb ? ` · ${c.l3CacheMb} MB L3` : ''}{c.socket ? ` · ${c.socket}` : ''}
                  </dd>
                </div>
              {/each}
              <div class="spec-row">
                <dt class="spec-term">Sistema Operacional</dt>
                <dd class="spec-val inline-flex items-center gap-1.5 justify-end">
                  <BrandIcon brand={specs.host.brand} size={14} />
                  <span>{specs.host.osName} ({specs.host.arch})</span>
                </dd>
              </div>
              <div class="spec-row">
                <dt class="spec-term">Host / Tempo Ativo</dt>
                <dd class="spec-val num-data">{specs.host.hostname} · {specs.host.uptimeHours ?? 0} h</dd>
              </div>
            </dl>
          </div>
        </article>
      {/if}

      <!-- MOTHERBOARD & MEMORY MODULES -->
      {#if !selectedBrandKey || matchesBrand(specs.motherboard?.brand) || specs.memoryModules.some((m) => matchesBrand(m.brand))}
        <article class="pane span-half">
          <header class="pane-head">
            <div class="flex items-center gap-2.5 min-w-0">
              <BrandIcon brand={specs.motherboard?.brand ?? null} category="board" size={20} />
              <h2 class="text-sm font-semibold text-[var(--ink-primary)]">Placa-Mãe, BIOS &amp; Memória RAM</h2>
            </div>
            {#if specs.motherboard?.brand}
              <span class="status-pill pill-neutral">{specs.motherboard.brand.name}</span>
            {/if}
          </header>
          <div class="pane-body">
            <dl class="spec-ledger">
              {#if specs.motherboard}
                <div class="spec-row">
                  <dt class="spec-term">Placa-Mãe</dt>
                  <dd class="spec-val font-semibold">
                    {specs.motherboard.manufacturer ? `${specs.motherboard.manufacturer} ` : ''}{specs.motherboard.model}
                  </dd>
                </div>
                <div class="spec-row">
                  <dt class="spec-term">Versão da BIOS</dt>
                  <dd class="spec-val num-data">
                    {specs.motherboard.biosVendor ? `${specs.motherboard.biosVendor} · ` : ''}{specs.motherboard.biosVersion || '--'}
                  </dd>
                </div>
              {/if}
              <div class="spec-row">
                <dt class="spec-term">Memória Total Detectada</dt>
                <dd class="spec-val num-data font-semibold">
                  {totalRamGb > 0 ? `${Math.round(totalRamGb)} GB` : '--'} ({specs.memoryModules.length} slots ocupados)
                </dd>
              </div>
              {#each specs.memoryModules as dimm, i (`${dimm.slot}-${i}`)}
                <div class="spec-row">
                  <dt class="spec-term">{dimm.slot}</dt>
                  <dd class="spec-val num-data inline-flex items-center gap-1.5 justify-end">
                    {#if dimm.brand}
                      <BrandIcon brand={dimm.brand} category="ram" size={14} />
                    {/if}
                    <span>
                      {dimm.capacityGb ? `${dimm.capacityGb} GB` : '--'}
                      {dimm.speedMhz ? ` @ ${dimm.speedMhz} MHz` : ''}
                      {dimm.partNumber ? ` · ${dimm.partNumber}` : ''}
                    </span>
                  </dd>
                </div>
              {/each}
            </dl>
          </div>
        </article>
      {/if}

      <!-- GPUS -->
      {#if specs.gpus.some((g) => matchesBrand(g.brand))}
        <article class="pane span-half">
          <header class="pane-head">
            <div class="flex items-center gap-2.5 min-w-0">
              <BrandIcon brand={specs.gpus[0]?.brand ?? null} category="gpu" size={20} />
              <h2 class="text-sm font-semibold text-[var(--ink-primary)]">Adaptadores Gráficos (GPU)</h2>
            </div>
            <span class="status-pill pill-neutral num-data">{specs.gpus.length} GPU</span>
          </header>
          <div class="pane-body">
            <dl class="spec-ledger">
              {#each specs.gpus.filter((g) => matchesBrand(g.brand)) as g (g.name)}
                <div class="spec-row">
                  <dt class="spec-term inline-flex items-center gap-2">
                    <BrandIcon brand={g.brand} category="gpu" size={15} />
                    <span class="text-[var(--ink-primary)] font-semibold">{g.name}</span>
                  </dt>
                  <dd class="spec-val num-data">
                    {[g.vramGb ? `${g.vramGb} GB` : null, g.activeMode, g.driverVersion ? `Driver ${g.driverVersion}` : null]
                      .filter(Boolean)
                      .join(' · ') || 'Ativa'}
                  </dd>
                </div>
              {/each}
            </dl>
          </div>
        </article>
      {/if}

      <!-- PHYSICAL STORAGE -->
      {#if specs.storage.length > 0 && (!selectedBrandKey || specs.storage.some((s) => matchesBrand(s.brand)))}
        <article class="pane span-half">
          <header class="pane-head">
            <div class="flex items-center gap-2.5 min-w-0">
              <BrandIcon brand={specs.storage[0]?.brand ?? null} category="disk" size={20} />
              <h2 class="text-sm font-semibold text-[var(--ink-primary)]">Unidades Físicas de Armazenamento</h2>
            </div>
            <span class="status-pill pill-neutral num-data">{specs.storage.length} unidades</span>
          </header>
          <div class="pane-body">
            <dl class="spec-ledger">
              {#each specs.storage.filter((s) => matchesBrand(s.brand)) as st (st.name)}
                <div class="spec-row">
                  <dt class="spec-term inline-flex items-center gap-2 min-w-0">
                    <BrandIcon brand={st.brand} category="disk" size={15} />
                    <span class="text-[var(--ink-primary)] font-medium truncate" title={st.name}>{st.name}</span>
                  </dt>
                  <dd class="spec-val num-data">
                    {[
                      st.sizeGb ? `${st.sizeGb} GB` : null,
                      st.busType,
                      st.mediaType,
                      st.health ? `${st.health}` : null
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </dd>
                </div>
              {/each}
            </dl>
          </div>
        </article>
      {/if}

      <!-- MONITORS (EDID) & INPUT PERIPHERALS -->
      {#if filteredMonitors.length > 0 || filteredInput.length > 0}
        <article class="pane span-half">
          <header class="pane-head">
            <div class="flex items-center gap-2.5">
              <BrandIcon brand={filteredMonitors[0]?.brand ?? filteredInput[0]?.brand ?? null} category="monitor" size={19} />
              <h2 class="text-sm font-semibold text-[var(--ink-primary)]">Monitores &amp; Periféricos de Entrada</h2>
            </div>
            <span class="status-pill pill-neutral num-data">{filteredMonitors.length + filteredInput.length} itens</span>
          </header>
          <div class="pane-body">
            <dl class="spec-ledger">
              {#each filteredMonitors as mon, idx (`mon-${idx}-${mon.name}`)}
                <div class="spec-row">
                  <dt class="spec-term inline-flex items-center gap-2 min-w-0">
                    <BrandIcon brand={mon.brand} category="monitor" size={16} />
                    <span class="text-[var(--ink-primary)] font-medium">{mon.name}</span>
                  </dt>
                  <dd class="spec-val num-data text-[var(--ink-secondary)]">
                    Monitor · {mon.detail}
                  </dd>
                </div>
              {/each}

              {#each filteredInput as inp, idx (`inp-${idx}-${inp.name}`)}
                <div class="spec-row">
                  <dt class="spec-term inline-flex items-center gap-2 min-w-0">
                    <BrandIcon brand={inp.brand} category="input" size={16} />
                    <span class="text-[var(--ink-primary)] font-medium">{inp.name}</span>
                  </dt>
                  <dd class="spec-val text-[var(--ink-secondary)]">
                    {inp.brand ? `${inp.brand.name} · ` : ''}{inp.detail}
                  </dd>
                </div>
              {/each}
            </dl>
          </div>
        </article>
      {/if}

      <!-- AUDIO, NETWORK & USB PERIPHERALS -->
      {#if filteredAudio.length > 0 || filteredNetwork.length > 0 || filteredUsb.length > 0}
        <article class="pane span-half">
          <header class="pane-head">
            <div class="flex items-center gap-2.5">
              <BrandIcon brand={filteredAudio[0]?.brand ?? filteredNetwork[0]?.brand ?? null} category="audio" size={19} />
              <h2 class="text-sm font-semibold text-[var(--ink-primary)]">Áudio, Rede &amp; Dispositivos USB</h2>
            </div>
            <span class="status-pill pill-neutral num-data">
              {filteredAudio.length + filteredNetwork.length + filteredUsb.length} itens
            </span>
          </header>
          <div class="pane-body">
            <dl class="spec-ledger">
              {#each filteredAudio as aud, idx (`aud-${idx}-${aud.name}`)}
                <div class="spec-row">
                  <dt class="spec-term inline-flex items-center gap-2 min-w-0">
                    <BrandIcon brand={aud.brand} category="audio" size={15} />
                    <span class="text-[var(--ink-primary)] font-medium truncate max-w-[16rem]" title={aud.name}>{aud.name}</span>
                  </dt>
                  <dd class="spec-val text-[var(--ink-secondary)]">
                    {aud.brand ? `${aud.brand.name} · ` : ''}Áudio
                  </dd>
                </div>
              {/each}

              {#each filteredNetwork as nic, idx (`nic-${idx}-${nic.name}`)}
                <div class="spec-row">
                  <dt class="spec-term inline-flex items-center gap-2 min-w-0">
                    <BrandIcon brand={nic.brand} category="network" size={15} />
                    <span class="text-[var(--ink-primary)] font-medium truncate max-w-[16rem]" title={nic.name}>{nic.name}</span>
                  </dt>
                  <dd class="spec-val num-data text-[var(--ink-secondary)]">{nic.detail}</dd>
                </div>
              {/each}

              {#each filteredUsb as u, idx (`usb-${idx}-${u.name}`)}
                <div class="spec-row">
                  <dt class="spec-term inline-flex items-center gap-2 min-w-0">
                    <BrandIcon brand={u.brand} category="usb" size={15} />
                    <span class="text-[var(--ink-primary)] font-medium truncate max-w-[16rem]" title={u.name}>{u.name}</span>
                  </dt>
                  <dd class="spec-val text-[var(--ink-secondary)]">{u.detail}</dd>
                </div>
              {/each}
            </dl>
          </div>
        </article>
      {/if}
    </div>
  </div>
{/if}
