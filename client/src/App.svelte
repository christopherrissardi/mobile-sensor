<script lang="ts">
  import { onMount } from 'svelte';
  import {
    Activity,
    Cpu,
    Gauge,
    Maximize2,
    Minimize2,
    ShieldAlert,
    Smartphone,
    Sun
  } from '@lucide/svelte';
  import type {
    HardwareSpecsPayload,
    MetricsPayload,
    PhoneStatusPayload
  } from './types';
  import MonitorView from './components/MonitorView.svelte';
  import SensorsView from './components/SensorsView.svelte';
  import SpecsView from './components/SpecsView.svelte';
  import PhoneView from './components/PhoneView.svelte';

  type TabId = 'monitor' | 'sensors' | 'specs' | 'phone';

  const TABS: Array<{ id: TabId; label: string }> = [
    { id: 'monitor', label: 'Monitor' },
    { id: 'sensors', label: 'Sensores' },
    { id: 'specs', label: 'Hardware & Periféricos' },
    { id: 'phone', label: 'Smartphone' }
  ];

  const HISTORY_LIMIT = 60;

  let activeTab = $state<TabId>('monitor');
  let connected = $state(false);
  let metrics = $state<MetricsPayload | null>(null);
  let specs = $state<HardwareSpecsPayload | null>(null);
  let phoneStatus = $state<PhoneStatusPayload | null>(null);
  let loadingSpecs = $state(false);
  let elevating = $state(false);
  let bannerMessage = $state('');
  let isFullscreen = $state(false);

  let wakeLockSupported = $state(false);
  let wakeLockActive = $state(false);
  let wakeLockSentinel: WakeLockSentinel | null = null;

  let cpuTempHistory = $state<number[]>([]);
  let cpuLoadHistory = $state<number[]>([]);
  let gpuTempHistory = $state<number[]>([]);
  let gpuLoadHistory = $state<number[]>([]);

  let tabRefs: Record<string, HTMLButtonElement | null> = {};

  function getOrCreateClientId(): string {
    try {
      const existing = window.sessionStorage.getItem('ms_client_id');
      if (existing) return existing;
      const created = `ms-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
      window.sessionStorage.setItem('ms_client_id', created);
      return created;
    } catch {
      return `ms-${Math.random().toString(36).slice(2, 10)}`;
    }
  }

  function pushSample(arr: number[], value: number | null | undefined): number[] {
    if (value === null || value === undefined || Number.isNaN(value)) return arr;
    const next = [...arr, value];
    if (next.length > HISTORY_LIMIT) next.shift();
    return next;
  }

  function ingestMetrics(payload: MetricsPayload) {
    metrics = payload;
    if (payload.cpu) {
      cpuTempHistory = pushSample(cpuTempHistory, payload.cpu.tempC);
      cpuLoadHistory = pushSample(cpuLoadHistory, payload.cpu.loadPct);
    }
    if (payload.gpu) {
      gpuTempHistory = pushSample(gpuTempHistory, payload.gpu.tempC);
      gpuLoadHistory = pushSample(gpuLoadHistory, payload.gpu.loadPct);
    }
    if (phoneStatus && payload.adb) {
      phoneStatus = {
        ...phoneStatus,
        adb: payload.adb,
        clients: payload.clients ?? phoneStatus.clients
      };
    }
  }

  async function fetchSpecs(force = false) {
    loadingSpecs = true;
    try {
      const res = await fetch(force ? '/api/specs?refresh=1' : '/api/specs');
      if (res.ok) {
        specs = await res.json();
      }
    } catch {
      // Retain cached specs on transient error
    } finally {
      loadingSpecs = false;
    }
  }

  async function fetchPhoneStatus() {
    try {
      const res = await fetch('/api/phone');
      if (res.ok) {
        phoneStatus = await res.json();
      }
    } catch {
      // Ignore transient offline
    }
  }

  async function reportClientDevice(clientId: string) {
    try {
      let model = '';
      let platform = '';
      let platformVersion = '';

      const uaData = (navigator as Navigator & {
        userAgentData?: {
          mobile?: boolean;
          platform?: string;
          getHighEntropyValues?: (hints: string[]) => Promise<{
            model?: string;
            platform?: string;
            platformVersion?: string;
          }>;
        };
      }).userAgentData;

      if (uaData?.getHighEntropyValues) {
        try {
          const high = await uaData.getHighEntropyValues(['model', 'platform', 'platformVersion']);
          model = high.model || '';
          platform = high.platform || uaData.platform || '';
          platformVersion = high.platformVersion || '';
        } catch {
          platform = uaData.platform || '';
        }
      }

      const isCoarseTouch =
        Boolean(uaData?.mobile) ||
        /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ||
        (navigator.maxTouchPoints > 1 && Math.min(window.screen.width, window.screen.height) <= 920);

      const orientation = window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait';

      await fetch('/api/client-hello', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId,
          userAgent: navigator.userAgent,
          model,
          platform,
          platformVersion,
          isMobile: isCoarseTouch,
          viewport: `${window.innerWidth}×${window.innerHeight}`,
          screen: `${window.screen.width}×${window.screen.height}`,
          dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
          orientation
        })
      });
    } catch {
      // Non-critical telemetry registration
    }
  }

  async function handleElevateLhm() {
    elevating = true;
    bannerMessage = 'Confirme a janela de Administrador (UAC) no Windows para liberar todos os sensores…';
    try {
      const res = await fetch('/api/elevate-lhm', { method: 'POST' });
      const json = await res.json();
      if (json.ok && json.lhmConnected) {
        bannerMessage = 'Sensores completos de CPU e Placa-Mãe ativados com sucesso!';
        setTimeout(() => (bannerMessage = ''), 4500);
      } else if (json.ok) {
        bannerMessage = json.note || 'LibreHardwareMonitor aberto. Verifique Options -> Remote Web Server -> Run.';
      } else {
        bannerMessage = json.error || 'Não foi possível elevar o LibreHardwareMonitor.';
      }
    } catch {
      bannerMessage = 'Erro ao contatar o servidor local para elevação UAC.';
    } finally {
      elevating = false;
    }
  }

  async function toggleWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      if (wakeLockSentinel) {
        await wakeLockSentinel.release();
        wakeLockSentinel = null;
        wakeLockActive = false;
      } else {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockActive = true;
        wakeLockSentinel.addEventListener('release', () => {
          wakeLockActive = false;
          wakeLockSentinel = null;
        });
      }
    } catch {
      wakeLockActive = false;
    }
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  }

  function selectTab(id: TabId, moveFocus = false) {
    activeTab = id;
    const btn = tabRefs[id];
    if (btn) {
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (moveFocus) btn.focus();
    }
    if (id === 'phone') {
      fetchPhoneStatus();
    } else if (id === 'specs' && !specs) {
      fetchSpecs();
    }
  }

  function handleTabKeydown(ev: KeyboardEvent, index: number) {
    let nextIdx = -1;
    if (ev.key === 'ArrowRight') nextIdx = (index + 1) % TABS.length;
    else if (ev.key === 'ArrowLeft') nextIdx = (index - 1 + TABS.length) % TABS.length;
    else if (ev.key === 'Home') nextIdx = 0;
    else if (ev.key === 'End') nextIdx = TABS.length - 1;

    if (nextIdx >= 0) {
      ev.preventDefault();
      selectTab(TABS[nextIdx].id, true);
    }
  }

  let connectionLabel = $derived.by(() => {
    if (!connected) return 'Reconectando';
    const h = typeof window !== 'undefined' ? window.location.hostname : '127.0.0.1';
    const isLocal = h === '127.0.0.1' || h === 'localhost';
    const isTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1;
    if (isLocal && isTouch) return 'USB ADB';
    return isLocal ? 'Local PC' : 'Wi-Fi LAN';
  });

  let collectorLabel = $derived.by(() => {
    const src = metrics?.source;
    if (src === 'librehardwaremonitor' || src === 'lhm-dll-elevated') return 'LHM Completo';
    if (src === 'lhm-dll-hybrid') return 'LHM Híbrido';
    if (src === 'linux-hwmon') return 'Linux hwmon';
    return 'Coletor Base';
  });

  let mobileClientsCount = $derived(
    (phoneStatus?.clients ?? metrics?.clients ?? []).filter((c) => c.isMobile).length +
      (metrics?.adb?.connected ? 1 : 0)
  );

  onMount(() => {
    const clientId = getOrCreateClientId();
    wakeLockSupported = 'wakeLock' in navigator;

    reportClientDevice(clientId);
    fetchSpecs();
    fetchPhoneStatus();

    // Automatically request Wake Lock on touch smartphones so dedicated monitors stay lit
    if (wakeLockSupported && navigator.maxTouchPoints > 1) {
      toggleWakeLock();
    }

    const es = new EventSource(`/api/stream?clientId=${encodeURIComponent(clientId)}`);
    es.addEventListener('metrics', (ev) => {
      connected = true;
      try {
        ingestMetrics(JSON.parse((ev as MessageEvent).data));
      } catch {
        // Ignore malformed frame
      }
    });
    es.addEventListener('clients', (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data);
        if (phoneStatus) {
          phoneStatus = {
            ...phoneStatus,
            clients: parsed.clients ?? phoneStatus.clients,
            adb: parsed.adb ?? phoneStatus.adb
          };
        }
      } catch {
        // Ignore malformed frame
      }
    });
    es.onerror = () => {
      connected = false;
    };

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => reportClientDevice(clientId), 450);
    };

    const onFsChange = () => {
      isFullscreen = Boolean(document.fullscreenElement);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && wakeLockSupported && navigator.maxTouchPoints > 1 && !wakeLockSentinel) {
        toggleWakeLock();
      }
    };

    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      es.close();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  });
</script>

<header class="shell-header">
  <div class="max-w-[92rem] mx-auto">
    <div class="flex flex-wrap items-center justify-between gap-2 py-2">
      <!-- BRAND & HOST IDENTITY -->
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-7 h-7 rounded-lg bg-[var(--surface-0)] border border-[var(--border-line)] flex items-center justify-center shrink-0">
          <Activity size={16} class="text-[#38BDF8]" aria-hidden="true" />
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <h1 class="text-sm font-bold text-[var(--ink-primary)] truncate">Mobile Sensor</h1>
            {#if specs?.host?.hostname}
              <span class="hidden sm:inline-block num-data text-xs text-[var(--ink-secondary)] truncate">
                · {specs.host.hostname}
              </span>
            {/if}
          </div>
        </div>
      </div>

      <!-- LIVE TELEMETRY & ACTION CONTROLS -->
      <div class="flex items-center gap-1.5 flex-wrap">
        <span class="status-pill {connected ? 'pill-ok' : 'pill-crit'}">
          <span>{connectionLabel}</span>
        </span>

        <span class="status-pill {metrics?.lhmConnected ? 'pill-info' : 'pill-warn'} hidden xs:inline-flex">
          {collectorLabel}
        </span>

        {#if metrics?.elevationRequired}
          <button
            type="button"
            class="btn-action btn-warn !py-1 !px-2.5 !text-xs"
            onclick={handleElevateLhm}
            disabled={elevating}
            title="Liberar temperaturas de CPU e Placa-Mãe com permissão de Administrador"
          >
            <ShieldAlert size={14} aria-hidden="true" />
            <span class="hidden md:inline">{elevating ? 'Aguardando UAC…' : 'Liberar Sensores Admin'}</span>
            <span class="md:hidden">UAC</span>
          </button>
        {/if}

        {#if wakeLockSupported}
          <button
            type="button"
            class="btn-action !py-1 !px-2 {wakeLockActive ? '!border-[#38BDF8] !text-[#7DD3FC]' : ''}"
            onclick={toggleWakeLock}
            aria-pressed={wakeLockActive}
            aria-label={wakeLockActive ? 'Tela sempre acesa ativada' : 'Manter tela sempre acesa'}
            title={wakeLockActive ? 'Tela sempre acesa: Ativa' : 'Manter tela acesa'}
          >
            <Sun size={15} aria-hidden="true" />
          </button>
        {/if}

        <button
          type="button"
          class="btn-action !py-1 !px-2"
          onclick={toggleFullscreen}
          aria-label={isFullscreen ? 'Sair da tela cheia' : 'Entrar em tela cheia'}
          title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
        >
          {#if isFullscreen}
            <Minimize2 size={15} aria-hidden="true" />
          {:else}
            <Maximize2 size={15} aria-hidden="true" />
          {/if}
        </button>
      </div>
    </div>

    <!-- ACCESSIBLE SINGLE-ROW SCROLLABLE TABLIST -->
    <div
      role="tablist"
      aria-label="Seções de monitoramento"
      class="nav-tablist border-t border-[var(--border-subtle)]"
      {...({ focusgroup: 'tablist nomemory' } as Record<string, string>)}
    >
      {#each TABS as tab, idx (tab.id)}
        <button
          type="button"
          role="tab"
          id="tab-{tab.id}"
          bind:this={tabRefs[tab.id]}
          aria-selected={activeTab === tab.id}
          tabindex={activeTab === tab.id ? 0 : -1}
          onclick={() => selectTab(tab.id)}
          onkeydown={(ev) => handleTabKeydown(ev, idx)}
          class="nav-tab"
          {...(activeTab === tab.id ? { focusgroupstart: '' } : {})}
        >
          {#if tab.id === 'monitor'}
            <Gauge size={15} aria-hidden="true" />
          {:else if tab.id === 'sensors'}
            <Activity size={15} aria-hidden="true" />
          {:else if tab.id === 'specs'}
            <Cpu size={15} aria-hidden="true" />
          {:else}
            <Smartphone size={15} aria-hidden="true" />
          {/if}
          {#if tab.id === 'specs'}
            <span class="hidden sm:inline">{tab.label}</span>
            <span class="sm:hidden">Hardware</span>
          {:else if tab.id === 'phone'}
            <span class="hidden sm:inline">{tab.label}</span>
            <span class="sm:hidden">Celular</span>
          {:else}
            <span>{tab.label}</span>
          {/if}
          {#if tab.id === 'specs' && specs?.brands?.length}
            <span class="hidden sm:inline-block num-data text-[0.7rem] px-1.5 py-0.2 rounded-full bg-[var(--surface-3)] text-[var(--ink-secondary)]">
              {specs.brands.length}
            </span>
          {:else if tab.id === 'phone' && mobileClientsCount > 0}
            <span class="hidden sm:inline-block num-data text-[0.7rem] px-1.5 py-0.2 rounded-full bg-[var(--ok-surface)] text-[#34D399]">
              {mobileClientsCount}
            </span>
          {/if}
        </button>
      {/each}
    </div>
  </div>
</header>

{#if bannerMessage}
  <div class="max-w-[92rem] mx-auto px-3 pt-2.5" role="status" aria-live="polite">
    <div class="px-3.5 py-2 rounded-lg bg-[var(--surface-2)] border border-[#38BDF8] text-xs text-[var(--ink-primary)] flex items-center justify-between gap-2">
      <span>{bannerMessage}</span>
      <button
        type="button"
        class="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-transparent border-0 cursor-pointer text-xs font-semibold min-h-0 min-w-0 p-1"
        onclick={() => (bannerMessage = '')}
      >
        Fechar
      </button>
    </div>
  </div>
{/if}

<main class="shell-main">
  <div role="tabpanel" aria-labelledby="tab-monitor" hidden={activeTab !== 'monitor' ? true : undefined}>
    {#if activeTab === 'monitor'}
      <MonitorView
        {metrics}
        {specs}
        {cpuTempHistory}
        {cpuLoadHistory}
        {gpuTempHistory}
        {gpuLoadHistory}
        {elevating}
        onElevate={handleElevateLhm}
      />
    {/if}
  </div>

  <div role="tabpanel" aria-labelledby="tab-sensors" hidden={activeTab !== 'sensors' ? true : undefined}>
    {#if activeTab === 'sensors'}
      <SensorsView {metrics} {specs} />
    {/if}
  </div>

  <div role="tabpanel" aria-labelledby="tab-specs" hidden={activeTab !== 'specs' ? true : undefined}>
    {#if activeTab === 'specs'}
      <SpecsView {specs} {loadingSpecs} onRefresh={() => fetchSpecs(true)} />
    {/if}
  </div>

  <div role="tabpanel" aria-labelledby="tab-phone" hidden={activeTab !== 'phone' ? true : undefined}>
    {#if activeTab === 'phone'}
      <PhoneView
        {phoneStatus}
        {wakeLockActive}
        {wakeLockSupported}
        onToggleWakeLock={toggleWakeLock}
        onRefreshPhone={fetchPhoneStatus}
      />
    {/if}
  </div>
</main>
