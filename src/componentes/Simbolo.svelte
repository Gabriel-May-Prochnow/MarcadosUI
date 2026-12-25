<script lang="ts">
  // Símbolo de um elemento. Com `selo`, dentro de um círculo de ritual.
  import { SIMBOLOS } from '../lib/simbolos'
  import type { Tema } from '../lib/temas'

  let { elemento, tamanho = 20, selo = false }: { elemento: Tema; tamanho?: number; selo?: boolean } = $props()

  const riscos = Array.from({ length: 24 }, (_, i) => i * 15)
</script>

<svg width={tamanho} height={tamanho} viewBox={selo ? '-22 -22 108 108' : '0 0 64 64'} fill="currentColor" fill-rule="evenodd" aria-hidden="true">
  {#if selo}
    <g fill="none" stroke="currentColor">
      <circle cx="32" cy="32" r="51" stroke-width="1.6" />
      <circle cx="32" cy="32" r="41" stroke-width="1.2" stroke-dasharray="38 5 6 5" />
      {#each riscos as a (a)}<path d="M32 {-19}v{a % 45 ? 4 : 9}" stroke-width={a % 45 ? 1.2 : 2.4} transform="rotate({a} 32 32)" />{/each}
    </g>
  {/if}
  <path d={SIMBOLOS[elemento]} />
</svg>
