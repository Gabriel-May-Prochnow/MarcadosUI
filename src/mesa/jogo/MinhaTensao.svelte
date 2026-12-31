<script lang="ts">
  // A perseguição ou a furtividade, para o jogador: como o grupo vai e o que o personagem dele faz agora.
  import type { SalaJogador } from '../../lib/mesa/sala.svelte'
  import { nomeDaCorrida } from '../../lib/mesa/perseguicao'
  import { nomePericia } from '../../lib/regras'
  import CartaoDaVez from '../CartaoDaVez.svelte'
  import FeitosDaCena from './FeitosDaCena.svelte'
  import PoderesDaCena from './PoderesDaCena.svelte'
  import FormCorrida from './FormCorrida.svelte'
  import FormFurtivo from './FormFurtivo.svelte'
  import Placar from './Placar.svelte'

  let { jogador, fechar }: { jogador: SalaJogador; fechar: () => void } = $props()

  const t = $derived(jogador.jogo.tensao)
  /** Um personagem por vez, para quem joga com mais de um. Mudar a escolha abre de novo. */
  let mudando = $state('')
  const agindo = $derived(t?.agir.find((f) => f === mudando || t.tipo === 'furtividade' || !t.quem.find((q) => q.ficha === f)?.escolheu))
  const poderes = (f: string) => jogador.jogo.poderes.filter((p) => p.cena === 'tensao' && p.ficha === f)
  const pericias = (f: string) => jogador.jogo.fichas.find((x) => x.id === f)?.pericias
</script>

{#if t}
  <CartaoDaVez nome={t.tipo === 'furtividade' ? 'Furtividade' : 'Perseguição'} titulo={t.nome || (t.tipo === 'furtividade' ? 'Furtividade' : 'Perseguição')} {fechar}>
    <p class="sem">Rodada {t.rodada}. {t.tipo === 'furtividade' ? 'Quem chega a 3 é visto.' : t.presa ? `Escapa quem juntar ${t.meta} sucessos.` : `Alcança quem juntar ${t.meta} sucessos.`}</p>
    {#if t.pressagio}<p class="evento" role="status">Você pressente. {t.pressagio}</p>{/if}
    {#if t.tipo === 'perseguicao'}
      <Placar corrida={t} />
      {#if t.evento}<p class="evento" role="status">{t.evento.atalho ? 'Atalho' : 'Obstáculo'}: {t.evento.nome.toLowerCase()} ({t.evento.teste === 'FOR' ? 'Força' : nomePericia(t.evento.teste)}, DT {t.evento.dt}).</p>{/if}
      {#each t.quem.filter((q) => t.minhas.includes(q.ficha) && q.escolheu && q.ficha !== mudando) as q (q.ficha)}
        <p class="linha"><span>{t.minhas.length > 1 ? `${q.nome}: ` : ''}{nomeDaCorrida(q.escolheu!)}. {t.rolando ? 'Rolando…' : 'Esperando os outros.'}</span>{#if !t.rolando}<button onclick={() => (mudando = q.ficha)}>Mudar</button>{/if}</p>
      {/each}
      {#if agindo && !t.rolando}
        {@const eu = t.quem.find((q) => q.ficha === agindo)!}
        {@const o = t.opcoes.find((x) => x.ficha === agindo)}
        {#if t.minhas.length > 1}<strong>{eu.nome}</strong>{/if}
        {#key agindo}
          <FormCorrida ficha={eu} acoes={o?.acoes ?? ['correr']} pericias={o?.pericias ?? [t.pericia]} principal={t.pericia} alvos={t.quem.filter((q) => !q.fim && q.ficha !== agindo && q.sucessos === eu.sucessos)} evento={t.evento} da={pericias(agindo)} poderes={poderes(agindo)} enviar={(e) => (jogador.correr(agindo, e), (mudando = ''))} />
        {/key}
      {/if}
    {:else}
      <Placar furtivos={t.quem} />
      {#if t.evento}<p class="evento" role="status">{t.evento}</p>{/if}
      {#if agindo}
        {@const eu = t.quem.find((q) => q.ficha === agindo)!}
        {#if t.minhas.length > 1}<strong>{eu.nome}</strong>{/if}
        {#key agindo}
          <FormFurtivo ficha={eu} grupo={t.quem.filter((q) => !q.visto)} distraiu={t.distraiu} parado={t.rolando} poderes={poderes(agindo)} enviar={(acao, alvo, poder) => jogador.agirFurtivo(agindo, acao, alvo, poder)} />
        {/key}
      {:else}<p class="sem">Você já agiu nesta rodada.</p>{/if}
    {/if}
    {#each t.minhas as f (f)}<PoderesDaCena poderes={poderes(f)} usar={(p) => jogador.usarPoder(f, 'tensao', p.chave)} />{/each}
    {#if t.feitos.length}
      <details open={!agindo}>
        <summary>O que já aconteceu</summary>
        <FeitosDaCena feitos={t.feitos} />
      </details>
    {/if}
  </CartaoDaVez>
{/if}

<style>
  .evento {
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--aviso);
    border-radius: var(--raio);
  }
  .linha {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .linha span {
    flex: 1;
  }
  summary {
    cursor: pointer;
    min-height: 32px;
    align-content: center;
  }
</style>
