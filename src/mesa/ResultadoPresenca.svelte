<script lang="ts">
  // Para o mestre: quem já fez o teste de Presença Perturbadora, quem passou e quanto cada um perdeu.
  import { SIGLA_PERDA, type PedidoPresenca } from '../lib/mesa/presenca'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import CartaoDaVez from './CartaoDaVez.svelte'

  let { mestre, pedido, fechar }: { mestre: SalaMestre; pedido: PedidoPresenca; fechar: () => void } = $props()

  const faltam = $derived(pedido.linhas.filter((l) => l.total === null))
  const soPD = $derived(pedido.linhas.every((l) => l.chave === 'pd'))
  const rolados = $derived([...(pedido.comPD && soPD ? [] : [`${pedido.dano} (${pedido.expressao})`]), ...(pedido.comPD ? [`${pedido.comPD.dano} (${pedido.comPD.expressao}) para quem usa PD`] : [])])
  const atual = (l: PedidoPresenca['linhas'][number]) => mestre.fichas.find((f) => f.id === l.ficha)
</script>

<CartaoDaVez nome="Resultado da presença" titulo="{pedido.visao?.nome ?? 'Presença Perturbadora'}, DT {pedido.dt}" {fechar}>
  <p class="sem">{pedido.visao ? '' : `${pedido.criaturas.map((c) => c.nome).join(', ')}. `}Dano mental: {rolados.join(' e ')}</p>
  <div class="linhas">
    {#each pedido.linhas as l (l.token)}
      {@const ficha = atual(l)}
      <div class="linha">
        <span class="nome">
          {l.nome}
          {#if l.resistiu}<small class="sem">A resistência mental segurou {l.resistiu}</small>{/if}
          {#if l.total !== null && l.perda && ficha && !ficha.editavel}<small class="sem">Não saiu da ficha: ela não deixa o mestre mudar</small>
          {:else if l.tirado && ficha?.recursos.find((r) => r.chave === l.chave)?.atual === 0}<small class="zerou">Ficou com 0 {SIGLA_PERDA[l.chave]}</small>{/if}
          {#if l.abalo}<small class="sem">{l.abalo === 'enlouquecendo' ? 'Perdeu mais PD do que tinha: enlouquecendo' : 'Menos da metade dos PD: perturbado'}, se usarem Insanidade e Loucura</small>{/if}
        </span>
        {#if l.total === null}
          <button onclick={() => mestre.testarPresenca(pedido.id, l.token)} aria-label="Rolar por {l.nome}">Rolar por ele</button>
        {:else}
          <span class={l.passou ? 'passou' : 'falhou'}>{l.total}, {l.passou ? 'passou' : 'falhou'}</span>
          <strong>−{l.perda} {l.emVida ? 'PV' : SIGLA_PERDA[l.chave]}</strong>
          {#if mestre.podeTrocarPorVida(l)}<button onclick={() => mestre.trocarPorVida(pedido.id, l.token)} title="Estigmado" aria-label="{l.nome}: perder Vida no lugar">Perder Vida</button>{/if}
          {#if l.tirado}<button onclick={() => mestre.devolverPresenca(l)} aria-label="Devolver a {l.nome}">Devolver</button>{/if}
        {/if}
      </div>
    {/each}
  </div>
  {#if faltam.length}
    <button onclick={() => mestre.encerrarPresenca(pedido.id)}>Cancelar para quem falta</button>
  {:else}
    <button class="botao-primario" onclick={() => mestre.encerrarPresenca(pedido.id)}>Pronto</button>
  {/if}
</CartaoDaVez>

<style>
  .linhas {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .linha {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-3);
    min-height: 40px;
  }
  .nome {
    flex: 1 1 120px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
  }
  .passou {
    color: var(--sucesso);
  }
  .falhou,
  .zerou {
    color: var(--perigo);
  }
  button {
    flex: none;
    min-height: 40px;
  }
</style>
