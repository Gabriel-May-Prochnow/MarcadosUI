<script lang="ts">
  // Tamanho do token, em quadrados: os comuns na lista e qualquer outro digitado.
  import { lerTamanho, nomeDoTamanho, TAMANHOS } from '../lib/mesa/biblioteca'
  import { TOKEN_MAX, TOKEN_MIN } from '../lib/mesa/cena'
  import { avisarJanela, perguntar } from '../lib/dialogos.svelte'

  let {
    valor,
    rotulo,
    mudar,
    desligado = false,
  }: { /** null = os escolhidos têm tamanhos diferentes. */ valor: number | null; rotulo: string; mudar: (lado: number) => void; desligado?: boolean } = $props()

  const tamanhos = $derived(valor === null || TAMANHOS.includes(valor) ? TAMANHOS : [...TAMANHOS, valor].sort((a, b) => a - b))

  async function escolher(e: Event & { currentTarget: HTMLSelectElement }) {
    const campo = e.currentTarget
    const escolhido = campo.value
    if (escolhido !== 'outro') return mudar(Number(escolhido))
    campo.value = String(valor ?? '')
    const texto = await perguntar('Quantos quadrados de lado?', valor === null ? '' : valor.toLocaleString('pt-BR'), { titulo: 'Tamanho do token' })
    if (texto === null) return
    const lado = lerTamanho(texto)
    if (lado === null) return avisarJanela(`Use um número de ${TOKEN_MIN.toLocaleString('pt-BR')} a ${TOKEN_MAX}.`, 'Tamanho do token')
    mudar(lado)
  }
</script>

<select value={String(valor ?? '')} onchange={escolher} disabled={desligado} aria-label={rotulo} title={rotulo}>
  {#if valor === null}<option value="" disabled>Vários</option>{/if}
  {#each tamanhos as t (t)}<option value={String(t)}>{nomeDoTamanho(t)}</option>{/each}
  <option value="outro">Outro…</option>
</select>
