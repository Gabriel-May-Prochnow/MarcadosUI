<script lang="ts" module>
  import type { ChaveResistencia } from '../lib/mesa/sala.svelte'

  /** O que foi digitado por último: a próxima explosão costuma ser igual. */
  let ultimo = { expressao: '', tipo: '', chave: 'reflexos' as ChaveResistencia | '', dt: 15, metade: true, apagar: true }
</script>

<script lang="ts">
  // Dano numa área: acha quem está nela, rola o dano uma vez e o teste de resistência de cada um, e o mestre
  // confirma antes de tirar os PV.
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { expressaoValida } from '../lib/dados'
  import { danoQuePassa } from '../lib/mesa/acerto'
  import { lerTesteAmeaca, numerosDoToken } from '../lib/mesa/ameacas'
  import type { Efeito, Token } from '../lib/mesa/cena'
  import { naArea } from '../lib/mesa/efeitos'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { nomePericia, TIPOS_DANO } from '../lib/regras'
  import CampoNumero from '../componentes/CampoNumero.svelte'

  let { sala, area, voltar }: { sala: SalaMestre; area: Efeito; voltar: () => void } = $props()

  let dados = $state({ ...ultimo })
  /** Quem o mestre tirou da conta. */
  let fora = $state<string[]>([])
  let rolando = $state(false)
  let resultado = $state<{ dano: number; tipo: string; metade: boolean; linhas: { token: Token; total: number | null; passou: boolean }[] } | null>(null)

  let catalogo = $state.raw<AmeacaCatalogo[] | null>(null)
  import('../lib/catalogo/ameacas').then(
    (m) => (catalogo = m.AMEACAS),
    () => (catalogo = []),
  )
  const ameaca = (t: Token) => numerosDoToken(t, catalogo)

  const nome = (t: Token) => t.nome || 'Token sem nome'
  const dentro = $derived(naArea(sala.cena, area).filter((t) => t.pv))
  const trancados = $derived(dentro.filter((t) => !sala.podeMudarFicha(t)))
  const levam = $derived(dentro.filter((t) => !fora.includes(t.id) && sala.podeMudarFicha(t)))
  const certo = $derived(expressaoValida(dados.expressao) && (!dados.chave || (dados.dt > 0 && dados.dt < 1000)))

  function teste(t: Token, chave: ChaveResistencia) {
    const texto = ameaca(t)?.[chave]
    return sala.resistenciaDe(t, chave) ?? (texto ? lerTesteAmeaca(texto) : { dados: 1, bonus: 0 })
  }

  function rolar() {
    const { chave, dt, tipo, metade, expressao } = $state.snapshot(dados)
    ultimo = $state.snapshot(dados)
    const quem = levam.map((token) => ({ token, teste: chave ? teste(token, chave) : { dados: 1, bonus: 0 } }))
    rolando = sala.rolarArea(quem, { expressao, tipo, teste: chave ? { chave, dt } : null }, (dano, testes) => {
      rolando = false
      resultado = { dano, tipo, metade, linhas: quem.map(({ token }) => ({ token, total: testes.get(token.id) ?? null, passou: (testes.get(token.id) ?? -Infinity) >= dt })) }
    })
  }

  const SEM_RESISTENCIA = { resistencias: [], vulnerabilidades: [], imunidades: [] }
  function leva({ token, passou }: { token: Token; passou: boolean }) {
    const { dano, tipo, metade } = resultado!
    if (passou && !metade) return { valor: 0, motivos: [] }
    return danoQuePassa(dano, [{ valor: dano, tipo }], ameaca(token) ?? SEM_RESISTENCIA, passou)
  }

  function tirar() {
    const valores = new Map(resultado!.linhas.map((l) => [l.token.id, -leva(l).valor]))
    void sala.somarPv([...valores.keys()], (t) => valores.get(t.id)!)
    ultimo.apagar = dados.apagar
    if (dados.apagar) sala.alterar((c) => (c.efeitos = c.efeitos.filter((e) => e.id !== area.id)))
    voltar()
  }
</script>

{#if resultado}
  <p>Dano: <strong>{resultado.dano}</strong>{resultado.tipo ? ` de ${resultado.tipo}` : ''}</p>
  <ul>
    {#each resultado.linhas as l (l.token.id)}
      {@const d = leva(l)}
      <li>
        <span class="nome">{nome(l.token)}{#if d.motivos.length}<small>{d.motivos.join(', ')}</small>{/if}</span>
        {#if l.total !== null}
          <button class:passou={l.passou} onclick={() => (l.passou = !l.passou)} title="Tocar para trocar">{l.total}, {l.passou ? 'passou' : 'falhou'}</button>
        {/if}
        <strong class="leva">{d.valor ? `−${d.valor}` : '0'}</strong>
      </li>
    {/each}
  </ul>
  {#if resultado.linhas.some((l) => l.total !== null)}<p class="fraco">Toque em "passou" ou "falhou" para trocar.</p>{/if}
  <label class="opcao"><input type="checkbox" bind:checked={dados.apagar} /> Apagar a área depois</label>
  <button class="botao-primario" onclick={tirar}>Tirar os PV de todos</button>
  <button onclick={() => (resultado = null)}>Voltar</button>
{:else}
  <div class="campos">
    <label>Dano <input bind:value={dados.expressao} placeholder="6d6" autocomplete="off" /></label>
    <label>
      Tipo
      <select bind:value={dados.tipo}>
        <option value="">Sem tipo</option>
        {#each TIPOS_DANO.filter((t) => t !== 'Mental') as t (t)}<option>{t}</option>{/each}
      </select>
    </label>
    <label>
      Teste
      <select bind:value={dados.chave}>
        {#each ['reflexos', 'fortitude', 'vontade'] as c (c)}<option value={c}>{nomePericia(c)}</option>{/each}
        <option value="">Sem teste</option>
      </select>
    </label>
    {#if dados.chave}<label>DT <CampoNumero bind:valor={dados.dt} min={1} max={999} /></label>
      <label>
        Se passar
        <select bind:value={dados.metade}>
          <option value={true}>Leva metade</option>
          <option value={false}>Não leva</option>
        </select>
      </label>
    {/if}
  </div>
  {#each dentro.filter((t) => !trancados.includes(t)) as t (t.id)}
    <label class="opcao"><input type="checkbox" checked={!fora.includes(t.id)} onchange={(e) => (fora = e.currentTarget.checked ? fora.filter((x) => x !== t.id) : [...fora, t.id])} /> {nome(t)}</label>
  {:else}
    <p class="fraco">Ninguém com PV dentro da área.</p>
  {/each}
  {#if trancados.length}<p class="fraco">A ficha não deixa o mestre mudar os PV: {trancados.map(nome).join(', ')}.</p>{/if}
  <button class="botao-primario" disabled={!certo || !levam.length || rolando || !catalogo} onclick={rolar}>Rolar para {levam.length === 1 ? nome(levam[0]) : `os ${levam.length}`}</button>
  <button onclick={voltar}>Voltar</button>
{/if}

<style>
  p {
    margin: 0;
  }
  .fraco,
  small {
    color: var(--texto-suave);
  }
  small {
    display: block;
  }
  .campos {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .campos label {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .campos :global(:is(input, select)) {
    width: 100%;
    min-height: 40px;
  }
  li,
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  ul {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .nome {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .passou {
    color: var(--sucesso);
  }
  .leva {
    min-width: 36px;
    text-align: right;
  }
</style>
