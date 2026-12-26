<script lang="ts">
  import { Check, Copy, ExternalLink, RefreshCw, Smartphone, Usb, Wifi } from '@lucide/svelte';
  import type { PhoneStatusPayload } from '../types';
  import BrandIcon from './BrandIcon.svelte';

  interface Props {
    phoneStatus: PhoneStatusPayload | null;
    wakeLockActive: boolean;
    wakeLockSupported: boolean;
    onToggleWakeLock: () => void;
    onRefreshPhone: () => void;
  }

  let {
    phoneStatus,
    wakeLockActive,
    wakeLockSupported,
    onToggleWakeLock,
    onRefreshPhone
  }: Props = $props();

  let copiedUrl = $state(false);
  let deviceFeedback = $state('');
  let openingPhone = $state(false);
  let usbInfo = $derived(phoneStatus?.adb?.deviceInfo ?? null);

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      copiedUrl = true;
      setTimeout(() => (copiedUrl = false), 2200);
    } catch {
      deviceFeedback = 'Copie manualmente o endereço exibido.';
    }
  }

  async function openOnUsbPhone() {
    openingPhone = true;
    deviceFeedback = 'Abrindo navegador no smartphone via USB ADB…';
    try {
      const res = await fetch('/api/open-phone', { method: 'POST' });
      const json = await res.json();
      if (json.ok) {
        deviceFeedback = `Painel aberto no dispositivo (${json.deviceId})!`;
      } else {
        deviceFeedback = `ADB: ${json.error || 'dispositivo não conectado'}`;
      }
      onRefreshPhone();
    } catch {
      deviceFeedback = 'Falha de comunicação com o servidor local.';
    } finally {
      openingPhone = false;
    }
  }

  async function applyAdbDisplay(payload: Record<string, unknown>, label: string) {
    deviceFeedback = `Aplicando ${label} via ADB…`;
    try {
      const res = await fetch('/api/device', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      deviceFeedback = json.ok ? `${label} aplicado no Android!` : `ADB: ${json.error || 'indisponível'}`;
      if (json.ok) onRefreshPhone();
    } catch {
      deviceFeedback = 'Erro ao enviar comando ADB.';
    }
  }
</script>

<div class="space-y-3.5">
  <div class="telemetry-grid">
    <!-- WI-FI LAN & QR PAIRING -->
    <article class="pane span-half">
      <header class="pane-head">
        <div class="flex items-center gap-2">
          <Wifi size={18} class="text-[#38BDF8]" aria-hidden="true" />
          <h2 class="text-sm font-semibold text-[var(--ink-primary)]">
            Conexão Wi-Fi / Rede Local (Android &amp; iPhone)
          </h2>
        </div>
        <span class="status-pill {phoneStatus?.lanAvailable ? 'pill-ok' : 'pill-warn'}">
          {phoneStatus?.lanAvailable ? 'LAN Ativa' : 'Apenas Local'}
        </span>
      </header>

      <div class="pane-body">
        {#if phoneStatus}
          <div class="flex flex-wrap sm:flex-nowrap items-center gap-4 mb-3">
            {#if phoneStatus.qrSvg}
              <div
                class="w-32 h-32 p-2 rounded-lg bg-[#F8FAFC] border border-[var(--border-line)] shrink-0"
                aria-label="QR Code para abrir o monitor no celular via Wi-Fi"
              >
                {@html phoneStatus.qrSvg}
              </div>
            {/if}

            <div class="min-w-0 flex-1 space-y-2">
              <p class="text-xs text-[var(--ink-secondary)] m-0">
                Aponte a câmera do smartphone para o QR Code (conectado ao mesmo Wi-Fi do PC) ou acesse o endereço abaixo no navegador do celular:
              </p>

              <div class="flex flex-wrap items-center gap-2">
                <code class="num-data text-xs px-2.5 py-2 rounded-md bg-[var(--surface-0)] border border-[var(--border-line)] text-[#7DD3FC] flex-1 min-w-[12rem]">
                  {phoneStatus.primaryUrl}
                </code>
                <button type="button" class="btn-action btn-primary" onclick={() => copyUrl(phoneStatus.primaryUrl)}>
                  {#if copiedUrl}
                    <Check size={14} aria-hidden="true" />
                    <span>Copiado</span>
                  {:else}
                    <Copy size={14} aria-hidden="true" />
                    <span>Copiar</span>
                  {/if}
                </button>
              </div>

              {#if phoneStatus.lanUrls.length > 1}
                <div class="text-xs text-[var(--ink-secondary)]">
                  Outras interfaces de rede:
                  {#each phoneStatus.lanUrls.slice(1) as alt (alt.url)}
                    <span class="num-data ml-1.5 text-[var(--ink-primary)]">{alt.url} ({alt.interface})</span>
                  {/each}
                </div>
              {/if}
            </div>
          </div>

          <div class="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs text-[var(--ink-secondary)]">
              Proteção contra apagamento automático da tela do celular:
            </span>
            {#if wakeLockSupported}
              <button
                type="button"
                class="btn-action {wakeLockActive ? 'btn-primary' : ''}"
                onclick={onToggleWakeLock}
              >
                {wakeLockActive ? 'Tela Sempre Acesa: Ativa' : 'Ativar Tela Sempre Acesa'}
              </button>
            {:else}
              <span class="status-pill pill-neutral">Wake Lock gerenciado pelo navegador</span>
            {/if}
          </div>
        {:else}
          <p class="text-xs text-[var(--ink-secondary)] m-0">Carregando endereços de rede…</p>
        {/if}
      </div>
    </article>

    <!-- USB ADB CONNECTION & ANDROID REMOTE CONTROL -->
    <article class="pane span-half">
      <header class="pane-head">
        <div class="flex items-center gap-2">
          <Usb size={18} class="text-[#10B981]" aria-hidden="true" />
          <h2 class="text-sm font-semibold text-[var(--ink-primary)]">
            Conexão via Cabo USB (Android ADB Reverse)
          </h2>
        </div>
        {#if phoneStatus?.adb.connected}
          <span class="status-pill pill-ok">USB Conectado</span>
        {:else if phoneStatus?.adb.unauthorized}
          <span class="status-pill pill-warn">Autorizar no Celular</span>
        {:else if phoneStatus?.adb.adbAvailable}
          <span class="status-pill pill-neutral">Aguardando USB</span>
        {:else}
          <span class="status-pill pill-warn">ADB Ausente</span>
        {/if}
      </header>

      <div class="pane-body">
        {#if phoneStatus?.adb.connected}
          <div class="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-[var(--border-subtle)]">
            <div class="flex items-center gap-2.5 min-w-0">
              <BrandIcon brand={usbInfo?.brand ?? null} category="phone" size={22} />
              <div class="min-w-0">
                <div class="text-sm font-semibold text-[var(--ink-primary)] truncate">
                  {usbInfo?.model || phoneStatus.adb.deviceId}
                </div>
                <div class="text-xs text-[var(--ink-secondary)] num-data">
                  {[
                    usbInfo?.androidVersion ? `Android ${usbInfo.androidVersion}` : null,
                    usbInfo?.resolution,
                    usbInfo?.densityDpi ? `${usbInfo.densityDpi} dpi` : null,
                    usbInfo?.batteryPct !== null && usbInfo?.batteryPct !== undefined ? `Bateria ${usbInfo.batteryPct}%` : null,
                    usbInfo?.batteryTempC ? `${usbInfo.batteryTempC}°C` : null
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
            </div>

            <button type="button" class="btn-action btn-primary shrink-0" onclick={openOnUsbPhone} disabled={openingPhone}>
              <ExternalLink size={14} aria-hidden="true" />
              <span>Abrir no Celular</span>
            </button>
          </div>

          <div class="space-y-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-xs text-[var(--ink-secondary)] mr-1">Brilho USB:</span>
              <button type="button" class="btn-action" onclick={() => applyAdbDisplay({ brightness: 64 }, 'Brilho 25%')}>25%</button>
              <button type="button" class="btn-action" onclick={() => applyAdbDisplay({ brightness: 128 }, 'Brilho 50%')}>50%</button>
              <button type="button" class="btn-action" onclick={() => applyAdbDisplay({ brightness: 192 }, 'Brilho 75%')}>75%</button>
              <button type="button" class="btn-action" onclick={() => applyAdbDisplay({ brightness: 255 }, 'Brilho 100%')}>100%</button>
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-xs text-[var(--ink-secondary)] mr-1">Escala DPI:</span>
              <button type="button" class="btn-action" onclick={() => applyAdbDisplay({ density: 'reset' }, 'DPI Padrão')}>Padrão</button>
              <button type="button" class="btn-action" onclick={() => applyAdbDisplay({ density: 280 }, 'DPI 280')}>280</button>
              <button type="button" class="btn-action" onclick={() => applyAdbDisplay({ density: 320 }, 'DPI 320')}>320</button>
              <button type="button" class="btn-action" onclick={() => applyAdbDisplay({ density: 380 }, 'DPI 380')}>380</button>
            </div>
          </div>
        {:else if phoneStatus?.adb.unauthorized}
          <p class="text-xs text-[#FDE68A] m-0 mb-2">
            Um smartphone Android foi detectado no cabo USB, mas aguarda confirmação na tela do aparelho: marque <strong>"Sempre permitir a partir deste computador"</strong> e toque em <strong>Permitir</strong>.
          </p>
        {:else}
          <p class="text-xs text-[var(--ink-secondary)] m-0 mb-2.5">
            Nenhum smartphone conectado via Depuração USB no momento. Assim que você plugar um Android com <strong>Depuração USB</strong> ativa, o túnel <code class="num-data text-[var(--ink-primary)]">adb reverse tcp:{phoneStatus?.port ?? 8787}</code> será configurado automaticamente sem usar Wi-Fi.
          </p>
        {/if}

        <div class="mt-3 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <span class="text-xs text-[var(--accent)]" role="status" aria-live="polite">
            {deviceFeedback || (phoneStatus?.adb.adbAvailable ? 'Watcher ADB ativo em segundo plano' : 'Instale Android Platform-Tools para modo USB')}
          </span>
          <button type="button" class="btn-action" onclick={onRefreshPhone}>
            <RefreshCw size={13} aria-hidden="true" />
            <span>Verificar</span>
          </button>
        </div>
      </div>
    </article>
  </div>

  <!-- ACTIVE RECOGNIZED SMARTPHONES & BROWSERS -->
  <section class="pane">
    <header class="pane-head">
      <div class="flex items-center gap-2">
        <Smartphone size={18} class="text-[#38BDF8]" aria-hidden="true" />
        <h2 class="text-sm font-semibold text-[var(--ink-primary)]">
          Smartphones e Telas Reconhecidas em Tempo Real
        </h2>
      </div>
      <span class="status-pill pill-info num-data">
        {phoneStatus?.clients?.length ?? 0} tela(s) conectada(s)
      </span>
    </header>

    <div class="pane-body">
      {#if !phoneStatus?.clients || phoneStatus.clients.length === 0}
        <p class="text-xs text-[var(--ink-secondary)] m-0">
          Nenhuma sessão ativa registrada ainda. Abra o endereço Wi-Fi ou USB no smartphone para reconhecimento automático de marca, modelo e tela.
        </p>
      {:else}
        <dl class="spec-ledger">
          {#each phoneStatus.clients as cl (cl.id)}
            <div class="spec-row flex-wrap">
              <dt class="spec-term inline-flex items-center gap-2.5">
                <BrandIcon brand={cl.brand} category="phone" size={18} />
                <span>
                  <strong class="text-[var(--ink-primary)] font-semibold">{cl.model}</strong>
                  <span class="text-xs text-[var(--ink-secondary)] ml-1.5">
                    {cl.osName} · {cl.browser}
                  </span>
                </span>
              </dt>
              <dd class="spec-val num-data inline-flex items-center gap-2 flex-wrap justify-end">
                {#if cl.viewport}
                  <span>Viewport {cl.viewport} ({cl.dpr}x)</span>
                {/if}
                {#if cl.orientation}
                  <span>· {cl.orientation === 'landscape' ? 'Paisagem' : 'Retrato'}</span>
                {/if}
                <span class="status-pill {cl.isMobile ? 'pill-ok' : 'pill-neutral'}">{cl.transport}</span>
              </dd>
            </div>
          {/each}
        </dl>
      {/if}
    </div>
  </section>

  <!-- REQUIREMENTS & STEP-BY-STEP SETUP GUIDE -->
  <div class="telemetry-grid">
    <article class="pane span-half">
      <header class="pane-head">
        <h2 class="text-sm font-semibold text-[var(--ink-primary)]">
          Requisitos do Smartphone e do Computador
        </h2>
      </header>
      <div class="pane-body">
        <dl class="spec-ledger">
          <div class="spec-row">
            <dt class="spec-term">Sistemas Suportados no Celular</dt>
            <dd class="spec-val">Android 8.0+ ou iPhone / iPad (iOS 15+), sem instalar APK</dd>
          </div>
          <div class="spec-row">
            <dt class="spec-term">Navegadores Compatíveis</dt>
            <dd class="spec-val">Chrome, Safari, Samsung Internet, Firefox, Edge ou Brave</dd>
          </div>
          <div class="spec-row">
            <dt class="spec-term">Adaptação de Tela</dt>
            <dd class="spec-val">Automática (320 px até tablets, Retrato ou Paisagem, entalhes safe-area)</dd>
          </div>
          <div class="spec-row">
            <dt class="spec-term">Sensores Completos no PC</dt>
            <dd class="spec-val">Windows (LibreHardwareMonitor com Admin UAC) ou Linux (nativo hwmon)</dd>
          </div>
          <div class="spec-row">
            <dt class="spec-term">Alimentação 24/7 Recomendada</dt>
            <dd class="spec-val">Modo Wi-Fi + carregador de parede mantém 100% de bateria com tela acesa</dd>
          </div>
        </dl>
      </div>
    </article>

    <article class="pane span-half">
      <header class="pane-head">
        <h2 class="text-sm font-semibold text-[var(--ink-primary)]">
          Como Instalar como Monitor Dedicado no Smartphone
        </h2>
      </header>
      <div class="pane-body space-y-2.5 text-xs text-[var(--ink-secondary)]">
        <div>
          <strong class="text-[var(--ink-primary)]">1. Via Wi-Fi / Rede Local (Android ou iPhone):</strong>
          Conecte o smartphone ao mesmo roteador Wi-Fi do PC, escaneie o QR Code acima e toque em <strong>Ativar Tela Sempre Acesa</strong>. Caso o Firewall do Windows pergunte no primeiro acesso, permita conexões em redes privadas para o Node.js.
        </div>
        <div>
          <strong class="text-[var(--ink-primary)]">2. Via Cabo USB sem Wi-Fi (Android):</strong>
          No Android, vá em <em>Configurações → Sobre o telefone</em>, toque 7 vezes em <em>Número da versão</em>, abra <em>Opções do desenvolvedor</em> e ative <strong>Depuração USB</strong>. Conecte o cabo ao PC, aprove a chave RSA na tela do celular e acesse <code class="num-data text-[var(--ink-primary)]">http://127.0.0.1:{phoneStatus?.port ?? 8787}</code> (ou clique em <strong>Abrir no Celular</strong>).
        </div>
        <div>
          <strong class="text-[var(--ink-primary)]">3. Modo App em Tela Cheia (PWA sem barra de endereço):</strong>
          No Chrome/Android toque no menu <strong>⋮ → Adicionar à tela inicial</strong> (no Safari/iPhone toque em <strong>Compartilhar → Adicionar à Tela de Início</strong>). Ao abrir pelo ícone criado, o monitor roda em tela cheia dedicada e gira automaticamente entre retrato e paisagem.
        </div>
      </div>
    </article>
  </div>
</div>
