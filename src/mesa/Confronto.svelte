<script lang="ts">
  // Manobra, finta ou susto contra um token: a mesa rola pelo alvo, e o mestre confirma o que acontece. Só ele vê.
  import { untrack } from 'svelte'
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { nomeCondicao } from '../lib/condicoes'
  import { rolarTeste } from '../lib/dados'
  import { confrontoPor } from '../lib/manobras'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { nomePericia } from '../lib/regras'
  import Icone from '../componentes/Icone.svelte'

  let { mestre, selecionados }: { mestre: SalaMestre; selecionados: string[] } = $props()

  const c = $derived(mestre.confronto!)
  const tipo = $derived(confrontoPor(c.chave)!)
  const quais = (ids: string[]) => mestre.cena.tokens.filter((t) => ids.includes(t.id) && !c.de.includes(t.id) && !t.objeto)
  const autor = $derived(mestre.cena.tokens.find((t) => c.de.includes(t.id)))
  const alvo = $derived(quais(selecionados)[0] ?? (mestre.cenaId === c.cena ? quais(c.alvos)[0] : undefined))

  let catalogo = $state.raw<AmeacaCatalogo[] | null>(null)
  const lendo = $derived(!!alvo?.ameaca && tipo.contra !== 'luta' && !catalogo)
  $effect(() => {
    if (!lendo) return
    import('../lib/catalogo/ameacas').then(
      (m) => (catalogo = m.AMEACAS),
      () => (catalogo = []),
    )
  })

  /** O teste de cada alvo, e quem o mestre diz que venceu. */
  let testes = $state<Record<string, { total: number; venceu: boolean }>>({})
  function rolar(id: string) {
    const t = mestre.cena.tokens.find((x) => x.id === id)
    if (!t) return
    const { dados, bonus } = mestre.testeDoConfronto(t, tipo.contra, catalogo)
    const { total } = rolarTeste(dados, bonus)
    testes[id] = { total, venceu: c.total > total }
  }
  $effect(() => {
    if (!alvo || lendo) return
    const { id } = alvo
    untrack(() => !testes[id] && rolar(id))
  })
  const teste = $derived(alvo && testes[alvo.id])
  const empate = $derived(!!teste && teste.total === c.total && !teste.venceu)
  const resultado = $derived(tipo.venceu(Math.max(0, teste ? c.total - teste.total : 0)))
  const muda = $derived(!!resultado.entram || !!resultado.sai || !!resultado.empurra)
  const nome = $derived(alvo?.nome || 'Token sem nome')
  const metros = $derived(resultado.empurra?.toLocaleString('pt-BR'))
  const botao = $derived([...(resultado.entram ?? []).map((x) => nomeCondicao(x.chave)), ...(resultado.sai ? [`Soltar ${autor?.nome || 'quem se soltou'}`] : []), ...(resultado.empurra ? [`Empurrar ${metros} m`] : [])])
</script>

<div class="confronto" role="status">
  <span>{c.nome}: {tipo.nome} <strong>{c.total}</strong></span>
  <button class="botao-icone" onclick={() => (mestre.confronto = null)} aria-label="Dispensar este confronto" title="Dispensar"><Icone nome="fechar" tamanho={14} /></button>
  {#if !alvo}
    <span class="quem">Toque em quem é o alvo.</span>
  {:else if teste}
    <span class="quem">{nome}: {nomePericia(tipo.contra)} <strong>{teste.total}</strong></span>
    {#if empate}
      <span class="quem">Empate: os dois rolam de novo.</span>
      <div class="botoes"><button onclick={() => (teste.venceu = true)}>{c.nome} venceu</button><button onclick={() => rolar(alvo.id)}>Rolar por {nome}</button></div>
    {:else}
      <button class="veredito" class:venceu={teste.venceu} onclick={() => (teste.venceu = !teste.venceu)} title="Tocar para trocar" aria-label="{teste.venceu ? 'Venceu' : 'Não conseguiu'}. Tocar para trocar">{teste.venceu ? 'Venceu' : 'Não conseguiu'}</button>
      {#if teste.venceu}
        <span class="quem">{nome}: {resultado.texto.charAt(0).toLowerCase()}{resultado.texto.slice(1)}.</span>
        {#if muda}
          <div class="botoes">
            <button class="botao-primario" onclick={() => mestre.vencerConfronto(resultado, alvo, autor)}>{botao.map((b, i) => (i ? b.charAt(0).toLowerCase() + b.slice(1) : b)).join(' e ')}</button>
            {#if resultado.entram && resultado.empurra}<button onclick={() => mestre.vencerConfronto({ ...resultado, empurra: undefined }, alvo, autor)}>Só {nomeCondicao(resultado.entram[0].chave).toLowerCase()}</button>{/if}
          </div>
        {/if}
      {/if}
    {/if}
  {/if}
</div>

<style>
  .confronto {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: var(--space-2);
    max-width: min(320px, calc(100vw - 2 * var(--space-3)));
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--destaque);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    overflow-wrap: anywhere;
  }
  strong {
    font-size: var(--texto-g);
  }
  .quem,
  .botoes {
    grid-column: 1 / -1;
  }
  .quem {
    color: var(--texto-suave);
  }
  .veredito {
    justify-self: start;
    grid-column: 1 / -1;
    font-weight: 600;
  }
  .venceu {
    color: var(--sucesso);
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
