<script lang="ts">
  // A cena de investigação, para o jogador: quanto tempo há, o que fazer e o que o grupo já tentou.
  import { nomeDaAcao } from '../../lib/mesa/investigacao'
  import { nomePericia } from '../../lib/regras'
  import type { SalaJogador } from '../../lib/mesa/sala.svelte'
  import CartaoDaVez from '../CartaoDaVez.svelte'
  import PoderesDaCena from './PoderesDaCena.svelte'
  import FormAcao from './FormAcao.svelte'

  let { jogador, fechar }: { jogador: SalaJogador; fechar: () => void } = $props()

  const i = $derived(jogador.jogo.investigacao)
  const poderes = $derived(jogador.jogo.poderes.filter((p) => p.cena === 'investigacao'))
  const agindo = $derived(i?.quem.find((q) => q.ficha === i.agir[0]))
</script>

{#if i}
  <CartaoDaVez nome="Investigação" titulo={i.nome || 'Investigação'} {fechar}>
    <div class="tempo" role="img" aria-label={i.acabou ? 'O tempo acabou' : `Rodada ${i.rodada} de ${i.rodadas}`}>
      {#each { length: i.rodadas } as _, n}<span class:passada={n + 1 < i.rodada} class:agora={n + 1 === i.rodada}></span>{/each}
    </div>
    <p aria-hidden="true">{i.acabou ? 'O tempo acabou.' : `Rodada ${i.rodada} de ${i.rodadas}`}</p>
    {#if i.pressagio}<p class="pressagio" role="status">Você pressente. {i.pressagio}</p>{/if}
    {#each i.imprevistos.filter((x) => !x.feito || x.resultado) as x (x.d)}<p class="imprevisto" role="status"><strong>{x.nome}</strong> {x.resultado || x.texto}</p>{/each}
    {#each i.pedidos as p (p.id)}
      <p class="pedido"><span>{nomeDaAcao(p.tipo)}{p.pericia ? `, ${nomePericia(p.pericia)}` : ''}: esperando o mestre.</span> <button onclick={() => jogador.desistirDaAcao(p.id)}>Mudar</button></p>
      {#if p.pericia}<p class="sem">Vai usar uma habilidade? Role {nomePericia(p.pericia)} na sua ficha agora: o mestre usa o resultado.</p>{/if}
    {/each}
    {#if agindo}
      {#if i.minhas.length > 1}<strong>{agindo.nome}</strong>{/if}
      {#key agindo.ficha}
        <FormAcao ficha={agindo} aliados={i.quem.filter((q) => q.ficha !== agindo.ficha)} pericias={jogador.jogo.fichas.find((f) => f.id === agindo.ficha)?.pericias} bonus={agindo.bonus} acoes={i.acoes} interrupcao={i.imprevistos.some((x) => x.d === 3 && !x.feito)} poderes={poderes.filter((p) => p.ficha === agindo.ficha)} enviar={(a) => jogador.investigar(a)} />
      {/key}
    {:else if !i.pedidos.length && !i.acabou}
      <p class="sem">Você já agiu nesta rodada.</p>
    {/if}
    {#each i.minhas as f (f)}<PoderesDaCena poderes={poderes.filter((p) => p.ficha === f)} usar={(p) => jogador.usarPoder(f, 'investigacao', p.chave)} />{/each}
    {#if i.feitos.length}
      <details open={!agindo}>
        <summary>O que o grupo já tentou</summary>
        {#each [...i.feitos].reverse() as f (f.id)}
          <p><small class="sem">R{f.rodada}</small> {f.nome}: {nomeDaAcao(f.tipo).toLowerCase()}{f.pericia ? ` com ${nomePericia(f.pericia)}` : ''}{#if f.total !== null}, <span class={f.passou ? 'passou' : 'falhou'}>{f.total}, {f.passou ? 'passou' : 'falhou'}</span>{/if}{#if f.nota}<small class="sem">{' '}({f.nota})</small>{/if}</p>
        {/each}
      </details>
    {/if}
  </CartaoDaVez>
{/if}

<style>
  .tempo {
    display: flex;
    gap: var(--space-1);
  }
  .tempo span {
    flex: 1;
    height: 6px;
    border-radius: var(--raio-p);
    background: var(--borda);
  }
  .tempo .passada {
    background: var(--borda-forte);
  }
  .tempo .agora {
    background: var(--destaque);
  }
  .imprevisto,
  .pressagio {
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--aviso);
    border-radius: var(--raio);
    overflow-wrap: anywhere;
  }
  .pressagio {
    border-color: var(--destaque);
  }
  .pedido {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .pedido span {
    flex: 1;
  }
  summary {
    cursor: pointer;
    min-height: 32px;
    align-content: center;
  }
  .passou {
    color: var(--sucesso);
  }
  .falhou {
    color: var(--perigo);
  }
</style>
