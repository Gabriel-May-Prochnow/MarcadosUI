<script lang="ts">
  // Rituais que a pessoa escolhe, com a conta do que falta. Usado na criação e em "Passar de nível".
  import { RITUAIS } from '../lib/catalogo'
  import { ritualPorId } from '../lib/criacao'
  import { CUSTO_CIRCULO } from '../lib/regras'
  import { elementoDe } from '../lib/temas'
  import CatalogoRituais from '../componentes/CatalogoRituais.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Simbolo from '../componentes/Simbolo.svelte'

  interface Props {
    escolhidos: string[]
    total: number
    /** Quantos podem ser de cada círculo ou acima dele. */
    doCirculo: number[]
    /** Há rituais de um círculo além da conta. */
    demais: boolean
    circuloMaximo: number
    /** Rituais que a ficha já tinha. */
    jaTem?: (id: string) => boolean
    mudar: (escolhidos: string[]) => void
  }
  let { escolhidos, total, doCirculo, demais, circuloMaximo, jaTem = () => false, mudar }: Props = $props()

  let aberto = $state(false)
  const rituais = $derived(escolhidos.map((id) => ritualPorId(id)!).sort((a, b) => a.circulo - b.circulo || a.nome.localeCompare(b.nome, 'pt-BR')))
  const marcados = $derived(new Set([...escolhidos, ...RITUAIS.filter((r) => jaTem(r.id)).map((r) => r.id)]))
</script>

<section class="painel">
  <div class="topo">
    <h2 class="titulo-secao">Rituais</h2>
    <button type="button" class:botao-primario={rituais.length < total} onclick={() => (aberto = true)}><Icone nome="mais" tamanho={14} /> Escolher rituais</button>
  </div>
  <p class="conta" class:falta={rituais.length !== total || demais} aria-live="polite">
    <b>{Math.abs(total - rituais.length)}</b> {rituais.length > total ? 'a mais' : 'para escolher'}{#each [2, 3, 4] as c (c)}{#if doCirculo[c - 1] && doCirculo[c - 1] < total}, no máximo {doCirculo[c - 1]} de {c}º círculo{c < 4 ? ' ou maior' : ''}{/if}{/each}
  </p>
  <ul>
    {#each rituais as r (r.id)}
      {@const el = elementoDe(r.elemento)}
      <li>
        {#if el}<span style:color="var(--el-{el})"><Simbolo elemento={el} tamanho={18} /></span>{/if}
        <span class="corpo"><strong>{r.nome}</strong> <small>{r.elemento} {r.circulo} · {CUSTO_CIRCULO[r.circulo]} PE</small></span>
        <button type="button" class="botao-icone" onclick={() => mudar(escolhidos.filter((id) => id !== r.id))} title="Tirar" aria-label="Tirar {r.nome}"><Icone nome="fechar" tamanho={16} /></button>
      </li>
    {/each}
  </ul>
</section>

<CatalogoRituais
  {aberto}
  onfechar={() => (aberto = false)}
  jaAdicionados={marcados}
  {circuloMaximo}
  onadicionar={(r) => !marcados.has(r.id) && mudar([...escolhidos, r.id])}
/>

<style>
  section {
    margin-bottom: var(--space-3);
  }
  small {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) 0;
    border-top: 1px solid var(--borda);
  }
  .corpo {
    flex: 1;
    min-width: 0;
  }
  .topo {
    display: flex;
    justify-content: space-between;
    align-items: start;
  }
  .conta {
    color: var(--texto-suave);
  }
  .conta.falta {
    color: var(--aviso);
  }
</style>
