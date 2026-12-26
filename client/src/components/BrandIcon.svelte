<script lang="ts">
  import {
    Cpu,
    CircuitBoard,
    HardDrive,
    Headphones,
    MemoryStick,
    Monitor,
    Mouse,
    Network,
    Smartphone,
    Usb
  } from '@lucide/svelte';
  import type { BrandInfo } from '../types';

  interface Props {
    brand?: BrandInfo | null;
    category?: 'cpu' | 'gpu' | 'board' | 'ram' | 'disk' | 'monitor' | 'input' | 'audio' | 'network' | 'phone' | 'usb';
    size?: number;
  }

  let { brand = null, category = 'usb', size = 18 }: Props = $props();
</script>

{#if brand?.svgPath}
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={brand.displayHex || '#E2E8F0'}
    aria-hidden="true"
    class="shrink-0"
  >
    <path d={brand.svgPath} />
  </svg>
{:else if category === 'cpu' || category === 'gpu'}
  <Cpu {size} color={brand?.displayHex || '#38BDF8'} aria-hidden="true" class="shrink-0" />
{:else if category === 'board'}
  <CircuitBoard {size} color={brand?.displayHex || '#38BDF8'} aria-hidden="true" class="shrink-0" />
{:else if category === 'ram'}
  <MemoryStick {size} color={brand?.displayHex || '#38BDF8'} aria-hidden="true" class="shrink-0" />
{:else if category === 'disk'}
  <HardDrive {size} color={brand?.displayHex || '#38BDF8'} aria-hidden="true" class="shrink-0" />
{:else if category === 'monitor'}
  <Monitor {size} color={brand?.displayHex || '#38BDF8'} aria-hidden="true" class="shrink-0" />
{:else if category === 'input'}
  <Mouse {size} color={brand?.displayHex || '#38BDF8'} aria-hidden="true" class="shrink-0" />
{:else if category === 'audio'}
  <Headphones {size} color={brand?.displayHex || '#38BDF8'} aria-hidden="true" class="shrink-0" />
{:else if category === 'network'}
  <Network {size} color={brand?.displayHex || '#38BDF8'} aria-hidden="true" class="shrink-0" />
{:else if category === 'phone'}
  <Smartphone {size} color={brand?.displayHex || '#38BDF8'} aria-hidden="true" class="shrink-0" />
{:else}
  <Usb {size} color={brand?.displayHex || '#94A3B8'} aria-hidden="true" class="shrink-0" />
{/if}
