<script lang="ts">
  // Símbolo de um elemento. Com `selo`, dentro do círculo de ritual.
  import { CIRCULO_RITUAL, SIMBOLOS, SIMBOLOS_PEQUENOS } from '../lib/simbolos'
  import type { Tema } from '../lib/temas'

  let { elemento, tamanho = 20, selo = false }: { elemento: Tema; tamanho?: number; selo?: boolean } = $props()

  /** Abaixo deste tamanho na tela, os traços finos do desenho completo somem. */
  const PEQUENO = 44
  const caminho = $derived((tamanho * (selo ? 0.5 : 1) < PEQUENO ? SIMBOLOS_PEQUENOS : SIMBOLOS)[elemento])
</script>

<svg width={tamanho} height={tamanho} viewBox={selo ? '-22 -22 108 108' : '0 0 64 64'} fill="currentColor" fill-rule="evenodd" aria-hidden="true">
  {#if selo}<path d={CIRCULO_RITUAL} />{/if}
  <path d={caminho} transform={selo ? 'translate(4.8 4.8) scale(.85)' : undefined} />
</svg>
