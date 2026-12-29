<script lang="ts">
  // Traz a biblioteca do Owlbear Rodeo: o mestre exporta lá, abre o arquivo aqui e escolhe o que entra.
  // Tudo é lido neste aparelho e fica nele.
  import { onDestroy } from 'svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { lerOwlbear, PASTA_OWLBEAR, type BibliotecaOwlbear } from '../lib/mesa/owlbear'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'

  let { sala, fechar }: { sala: SalaMestre; fechar: () => void } = $props()

  let fase = $state<'abrir' | 'lendo' | 'escolher' | 'trazendo' | 'pronto'>('abrir')
  let erro = $state('')
  let lida = $state.raw<BibliotecaOwlbear | null>(null)
  let querer = $state({ mapa: true, token: true, cena: true })
  let feitos = $state(0)
  let total = $state(0)
  let parou = $state(false)
  let resumo = $state.raw<string[]>([])
  let faltou = $state.raw<{ nome: string; motivo: string }[]>([])

  // Fechar a janela para a importação; o que já entrou fica.
  onDestroy(() => (parou = true))

  const conta = (n: number, um: string, varios = `${um}s`) => `${n} ${n === 1 ? um : varios}`
  const opcoes = $derived(
    lida
      ? ([
          { id: 'mapa', nome: 'Mapas', n: lida.itens.filter((i) => i.tipo === 'mapa').length },
          { id: 'token', nome: 'Tokens e objetos', n: lida.itens.filter((i) => i.tipo === 'token').length },
          { id: 'cena', nome: 'Cenas montadas', n: lida.cenas.length },
        ] as const)
      : [],
  )

  async function abrir(e: Event & { currentTarget: HTMLInputElement }) {
    const arquivo = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (!arquivo) return
    fase = 'lendo'
    erro = ''
    try {
      lida = await lerOwlbear(arquivo)
      if (!lida.itens.length && !lida.cenas.length) throw new Error('Não há mapas, tokens nem cenas neste arquivo.')
      fase = 'escolher'
    } catch (e) {
      console.warn('Owlbear', e)
      erro = mensagemAmigavel(e)
      fase = 'abrir'
    }
  }

  async function trazer() {
    if (!lida) return
    const cenas = querer.cena ? lida.cenas : []
    const dasCenas = new Set(cenas.flatMap((c) => c.imagens))
    const itens = lida.itens.filter((i) => querer[i.tipo] || dasCenas.has(i.id))
    total = itens.length
    feitos = 0
    parou = false
    fase = 'trazendo'
    try {
      const r = await sala.importarItens(itens, (n) => (feitos = n), () => parou)
      feitos = total
      const c = parou || r.semEspaco ? null : await sala.importarCenas(cenas, r.hashes)
      resumo = [
        `${conta(r.novos, 'imagem', 'imagens')} e ${conta(c?.novas ?? 0, 'cena')} na biblioteca, em pastas com o nome "${PASTA_OWLBEAR}".`,
        ...(r.repetidos || c?.repetidas ? [`Já estavam aqui e não mudaram: ${conta(r.repetidos, 'imagem', 'imagens')} e ${conta(c?.repetidas ?? 0, 'cena')}.`] : []),
        ...(r.semEspaco ? ['Acabou o espaço deste aparelho. Libere espaço e importe de novo: o que já entrou não se repete.'] : parou ? ['Você parou antes do fim. Importe de novo para trazer o resto.'] : []),
        ...(c?.incompletas.length ? [`Cenas em que faltou alguma imagem: ${c.incompletas.join(', ')}.`] : []),
        ...(c?.vazias.length ? [`Cenas que não entraram, porque nenhuma imagem delas veio: ${c.vazias.join(', ')}.`] : []),
      ]
      faltou = [...r.falhas, ...lida.comDefeito.map((nome) => ({ nome, motivo: 'Não deu para ler.' }))]
      fase = 'pronto'
    } catch (e) {
      console.warn('Owlbear', e)
      erro = mensagemAmigavel(e)
      fase = 'escolher'
    }
  }
</script>

<Modal aberto titulo="Importar do Owlbear" onfechar={fechar} largura="520px" {rodape}>
  <div class="tudo">
    {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
    {#if fase === 'abrir' || fase === 'lendo'}
      <ol>
        <li>No Owlbear, entre numa sala sua e abra os três pontos (Extras).</li>
        <li>Escolha <b>Manage Storage</b> e exporte tudo o que quiser trazer.</li>
        <li>Abra aqui o arquivo baixado, que termina em <b>.ob2</b>.</li>
      </ol>
      <p class="fraco">O arquivo é lido neste aparelho e não é enviado para lugar nenhum. Vídeos e mapas animados podem ter até 100 MB.</p>
      {#if fase === 'lendo'}<p role="status">Lendo o arquivo…</p>{/if}
    {:else if fase === 'escolher'}
      <fieldset>
        <legend>O que trazer</legend>
        {#each opcoes as o (o.id)}
          <label class="opcao"><input type="checkbox" bind:checked={querer[o.id]} disabled={!o.n} /> {o.nome} <small>{o.n}</small></label>
        {/each}
      </fieldset>
      <p class="fraco">
        As cenas vêm com os mapas, os tokens no lugar e a grade. Desenhos, textos, paredes e luzes não vêm. A cena que tinha névoa começa toda coberta.
      </p>
    {:else if fase === 'trazendo'}
      <p role="status">Trazendo {Math.min(feitos + 1, total)} de {total}…</p>
      <progress value={feitos} max={total || 1} aria-label="Importação"></progress>
      <p class="fraco">Deixe esta janela aberta até o fim.</p>
    {:else}
      <div role="status">{#each resumo as linha (linha)}<p>{linha}</p>{/each}</div>
      {#if faltou.length}
        <details>
          <summary>{conta(faltou.length, 'item', 'itens')} de fora</summary>
          <ul>{#each faltou as f, i (i)}<li><b>{f.nome || 'Sem nome'}</b>: {f.motivo}</li>{/each}</ul>
        </details>
      {/if}
      <p class="fraco">O Owlbear não diz quem é NPC, Player ou Inimigo: os tokens ficam em "Outros". Abra a pasta e use "Tipo" para mudar todos de uma vez.</p>
    {/if}
  </div>
</Modal>

{#snippet rodape()}
  {#if fase === 'abrir' || fase === 'lendo'}
    <label class="abrir botao-primario" class:desligado={fase === 'lendo'}>
      <Icone nome="subir" tamanho={16} /> Abrir arquivo do Owlbear
      <input class="sr-only" type="file" onchange={abrir} disabled={fase === 'lendo'} aria-label="Abrir arquivo do Owlbear" />
    </label>
  {:else if fase === 'escolher'}
    <button class="botao-primario" onclick={trazer} disabled={!opcoes.some((o) => o.n && querer[o.id])}>Importar</button>
  {:else if fase === 'trazendo'}
    <button onclick={() => (parou = true)} disabled={parou}>{parou ? 'Parando…' : 'Parar'}</button>
  {:else}
    <button class="botao-primario" onclick={fechar}>Ver a biblioteca</button>
  {/if}
{/snippet}

<style>
  .tudo {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  p,
  ol,
  ul {
    margin: 0;
  }
  ol,
  ul {
    padding-left: var(--space-5);
  }
  li {
    overflow-wrap: anywhere;
  }
  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0 0 var(--space-2);
    font-weight: 600;
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 32px;
  }
  progress {
    width: 100%;
    accent-color: var(--destaque);
  }
  details ul {
    max-height: 200px;
    margin-top: var(--space-2);
    overflow-y: auto;
  }
  .abrir {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio-p);
    cursor: pointer;
  }
  .abrir:focus-within {
    outline: 2px solid var(--acento-3);
    outline-offset: 1px;
  }
  .desligado {
    opacity: 0.6;
    cursor: default;
  }
  .fraco,
  small {
    color: var(--texto-suave);
  }
  .erro {
    color: var(--perigo);
  }
  @media (pointer: coarse) {
    .opcao,
    .abrir {
      min-height: 40px;
    }
  }
</style>
