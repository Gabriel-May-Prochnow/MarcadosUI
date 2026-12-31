<script lang="ts">
  // A vez de um token do mestre: em quem ele ataca (o personagem mais perto já vem escolhido), os ataques
  // num toque e o fim da vez. Os inimigos iguais que vêm em seguida na ordem agem todos juntos.
  import { noAlcance } from '../lib/mesa/alcance'
  import { tokenDaAmeaca } from '../lib/mesa/ameacas'
  import { acaoCompleta, grupoDaVez, nomeComVezes } from '../lib/mesa/ataques'
  import { noChao } from '../lib/mesa/chao'
  import type { Acao, Token } from '../lib/mesa/cena'
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { expressaoValida } from '../lib/dados'
  import { porTipo, soAtaques } from '../lib/mesa/criatura'
  import { defesaEscolhida, deJogador, type ModoEspera } from '../lib/mesa/iniciativa'
  import { ajustesDoAtaque, nomeDosDados, somaDosAjustes } from '../lib/mesa/posicao'
  import { MANOBRAS } from '../lib/manobras'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import Ajustes from './Ajustes.svelte'
  import BotaoAtaque from './BotaoAtaque.svelte'
  import CartaoDaVez from './CartaoDaVez.svelte'
  import Especiais from './Especiais.svelte'
  import Esperar from './Esperar.svelte'

  let { mestre, token, ver, abrir, terminar, esperar, fechar }: { mestre: SalaMestre; token: Token; ver: (t: Token) => void; /** O cartão completo do token. */ abrir: () => void; /** Quantos da ordem acabam a vez agora. */ terminar: (quantos: number) => void; esperar: (como: ModoEspera) => void; fechar: () => void } = $props()

  /** Segura o segundo toque, que rolaria de novo. */
  const PAUSA = 800
  /** Em quem cada um ataca, quando o mestre troca; '' = não ataca. */
  let escolhidos = $state<Record<string, string>>({})
  let esperando = $state(false)

  const iguais = $derived(grupoDaVez(mestre.cena, token.id))
  const agem = $derived(mestre.inimigosJuntos && iguais.length > 1 ? iguais : [token])
  const emGrupo = $derived(agem.length > 1)

  const metros = (de: Token, t: Token) => {
    const { tamanho, metros } = mestre.cena.grade
    return Math.max(0, noChao(mestre.cena.grade, t.x - de.x, t.y - de.y) / tamanho - (t.tamanho + Math.max(1, de.tamanho)) / 2) * metros
  }
  const emPe = (t: Token) => !t.pv || t.pv.atual > 0
  /** Do mais perto ao mais longe, com os personagens de pé primeiro. */
  const alvosDe = (de: Token) =>
    mestre.cena.tokens
      .filter((t) => t.id !== de.id && !t.objeto)
      .map((t) => ({ t, metros: metros(de, t), ordem: (deJogador(t) ? 0 : 2) + (emPe(t) ? 0 : 1) }))
      .sort((a, b) => a.ordem - b.ordem || a.metros - b.metros)
  const quem = $derived(
    agem.map((t) => {
      const alvos = alvosDe(t)
      const escolha = escolhidos[t.id]
      return { t, alvos, alvo: emGrupo && escolha === '' ? undefined : (alvos.find((a) => a.t.id === escolha) ?? alvos[0])?.t }
    }),
  )
  const alvo = $derived(quem[0].alvo)
  /** "Em Roberto: Zumbi e Zumbi 2. Em Oliver: Zumbi 3" */
  const resumo = $derived(
    [...new Set(quem.map((q) => q.alvo?.id))].map((id) => {
      const deles = quem.filter((q) => q.alvo?.id === id)
      const em = deles[0].alvo
      return `${em ? `Em ${em.nome || 'token sem nome'}` : 'Não atacam'}: ${deles.map((q) => q.t.nome).join(', ')}`
    }).join('. '),
  )
  const distancia = (m: number) => (m < 0.5 ? 'ao lado' : `${m.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`)
  const chega = (de: Token, a: Acao, em: Token) => !a.alcance || noAlcance(mestre.cena, de, a.alcance).some((t) => t.id === em.id)

  // Crítico e tipo do dano dos tokens postos no mapa antes de a ação guardar isso.
  let ameaca = $state.raw<AmeacaCatalogo>()
  $effect(() => {
    const id = token.ameaca
    if (!id || token.acoes.every((a) => a.vezes !== undefined)) return
    import('../lib/catalogo/ameacas').then(
      (m) => (ameaca = m.AMEACAS.find((a) => a.id === id)),
      (e) => console.error('Falha ao ler o catálogo de ameaças', e),
    )
  })
  const completa = (a: Acao) => acaoCompleta(a, ameaca, (x) => tokenDaAmeaca(x).acoes)

  /** Bloqueio ou esquiva de quem é atacado: a que o jogador deixou escolhida, ou a que o mestre marcar. */
  const defesas = $derived(alvo && !emGrupo ? mestre.defesasContra(alvo, true) : [])
  const doJogador = (t: Token) => defesaEscolhida(mestre.cena.iniciativa, t.id).como
  let trocada = $state<{ alvo: string; como: string } | null>(null)
  const defesa = $derived((trocada && trocada.alvo === alvo?.id ? defesas.find((d) => d.como === trocada!.como)?.como : defesas.find((d) => alvo && d.como === doJogador(alvo))?.como) ?? '')
  /** No grupo valem as que os jogadores deixaram escolhidas. */
  const defendem = $derived(
    emGrupo
      ? [...new Set(quem.flatMap((q) => q.alvo ?? []))].flatMap((t) => {
          const como = mestre.defesasContra(t, true).find((d) => d.como === doJogador(t))?.como
          return como ? [`${t.nome || 'Token'} usa ${como}`] : []
        })
      : [],
  )

  const rola = (a: Acao) => !!a.teste || expressaoValida(a.dano)
  const rolaveis = $derived(token.acoes.some(rola))
  const simples = $derived(soAtaques(token.acoes))

  /** Quem faz este ataque agora: tem alvo, chega nele e tem a mesma ação. */
  const prontos = (acao: Acao) =>
    quem.flatMap(({ t, alvo }) => {
      const dele = t.id === token.id ? acao : t.acoes.find((a) => a.nome === acao.nome && rola(a))
      return alvo && dele && chega(t, dele, alvo) ? [{ token: t, alvo, acao: dele }] : []
    })

  /** Flanco, tiro em quem está no corpo a corpo e condições, menos o que o mestre desligou. */
  let desligados = $state<string[]>([])
  const ajustesDe = (a: { token: Token; alvo: Token; acao: Acao }) => (a.acao.teste ? ajustesDoAtaque(mestre.cena, a.token, a.alvo, !a.acao.alcance || a.acao.alcance === 'toque', mestre.perigosDe(a.token), mestre.fichaDo(a.alvo)?.alerta) : [])
  const ajustes = $derived(token.acoes.filter(rola).flatMap(prontos).flatMap(ajustesDe))
  const comAjustes = (a: { token: Token; alvo: Token; acao: Acao }): Acao => (a.acao.teste ? { ...a.acao, teste: { ...a.acao.teste, dados: a.acao.teste.dados + somaDosAjustes(ajustesDe(a), desligados) } } : a.acao)
  /** No grupo, cada um tem os seus: o botão só diz quando são todos iguais. */
  function avisoDe(quais: ReturnType<typeof prontos>) {
    const somas = [...new Set(quais.map((a) => somaDosAjustes(ajustesDe(a), desligados)))]
    return [emGrupo && quais.length ? `${quais.length} de ${agem.length} atacam` : '', somas.length === 1 ? nomeDosDados(somas[0]) : ''].filter(Boolean).join(' · ')
  }

  function atacar(acao: Acao) {
    const ataques = prontos(acao)
    if (esperando || !ataques.length) return
    esperando = true
    setTimeout(() => (esperando = false), PAUSA)
    mestre.atacarCom(
      ataques.map((a) => {
        // De longe não dá para bloquear.
        const como = emGrupo ? doJogador(a.alvo) : defesa
        return { ...a, acao: completa(comAjustes(a)), defesa: mestre.defesasContra(a.alvo, !a.acao.alcance || a.acao.alcance === 'toque').find((d) => d.como === como) }
      }),
    )
    trocada = null
  }

  function manobrar(chave: string) {
    if (esperando || !alvo) return
    esperando = true
    setTimeout(() => (esperando = false), PAUSA)
    mestre.manobrar(token, chave, alvo, somaDosAjustes(ajustesDoAtaque(mestre.cena, token, alvo, true, mestre.perigosDe(token), alvo && mestre.fichaDo(alvo)?.alerta), desligados))
  }

  function mudarJuntos(v: boolean) {
    mestre.juntarInimigos(v)
  }
</script>

<CartaoDaVez nome="Vez do inimigo" titulo="Vez de {token.nome || 'token sem nome'}{emGrupo ? ` e mais ${agem.length - 1}` : ''}" {fechar}>
  {#if iguais.length > 1}
    <label class="juntos"><input type="checkbox" checked={mestre.inimigosJuntos} onchange={(e) => mudarJuntos(e.currentTarget.checked)} /> Os {iguais.length} agem juntos</label>
  {/if}
  {#if token.pv && !emGrupo}<p class="sem">PV {token.pv.atual} de {token.pv.max}{#if token.oculto}{' · '}Escondido: só você vê o que ele faz{/if}</p>{/if}
  {#if rolaveis && emGrupo}
    <!-- Fechado, o cartão fica baixo e não cobre a luta. -->
    <details class="alvos">
      <summary>{resumo}</summary>
    <div class="grupo-alvos" role="group" aria-label="Em quem cada um ataca">
      {#each quem as { t, alvos, alvo } (t.id)}
        <div class="alvo">
          <label>
            <span class="de">{t.nome}</span>
            <select aria-label="Alvo de {t.nome}" value={alvo?.id ?? ''} onchange={(e) => (escolhidos[t.id] = e.currentTarget.value)}>
              {#each alvos as a (a.t.id)}<option value={a.t.id}>{a.t.nome || 'Token sem nome'}, {distancia(a.metros)}</option>{/each}
              <option value="">Não ataca</option>
            </select>
          </label>
          <button onclick={() => ver(t)} aria-label="Ver {t.nome} no mapa">Ver</button>
        </div>
      {/each}
    </div>
    </details>
    {#if defendem.length}<p class="sem">{defendem.join('; ')} no primeiro ataque.</p>{/if}
  {:else if rolaveis && alvo}
    <div class="alvo">
      <label>
        Alvo
        <select value={alvo.id} onchange={(e) => (escolhidos[token.id] = e.currentTarget.value)}>
          {#each quem[0].alvos as a (a.t.id)}<option value={a.t.id}>{a.t.nome || 'Token sem nome'}, {distancia(a.metros)}</option>{/each}
        </select>
      </label>
      <button onclick={() => ver(alvo)}>Ver</button>
    </div>
    {#if defesas.length}
      <label>
        Defesa
        <select value={defesa} onchange={(e) => (trocada = { alvo: alvo.id, como: e.currentTarget.value })}>
          <option value="">Normal</option>
          {#each defesas as d (d.como)}<option value={d.como}>{d.como === 'bloqueio' ? `Bloqueio: −${d.valor} no dano, só de perto` : `Esquiva: +${d.valor} na Defesa`}</option>{/each}
        </select>
      </label>
    {/if}
  {/if}
  <Ajustes {ajustes} bind:desligados />
  {#each porTipo(token.acoes) as g (g.chave)}
    {@const comRolagem = alvo || emGrupo ? g.acoes.filter(rola) : []}
    {#if !simples}<strong class="grupo">{g.nome}</strong>{/if}
    {#if comRolagem.length}
      <ul>
        {#each comRolagem as a (a.id)}
          {@const quais = prontos(a)}
          <li><BotaoAtaque nome={nomeComVezes(a, 'Ação')} dano={a.dano} alcance={a.alcance} chega={quais.length > 0} aviso={avisoDe(quais)} desligado={esperando} usar={() => atacar(a)} /></li>
        {/each}
      </ul>
    {/if}
    {#each g.acoes.filter((a) => a.texto || !comRolagem.includes(a)) as a (a.id)}
      <!-- O nome já está no botão: aqui fica o que a ação faz. -->
      {#if a.texto}
        <details><summary>{comRolagem.includes(a) ? 'Sobre ' : ''}{a.nome || 'Ação'}</summary><p>{a.texto}</p></details>
      {:else}<p>{a.nome || 'Ação'}</p>{/if}
    {/each}
  {:else}
    <p class="sem">Sem ataques prontos. Dá para adicionar no cartão do token.</p>
  {/each}
  {#if token.ameaca}<Especiais {mestre} {token} {alvo} />{/if}
  {#if alvo && !emGrupo && !token.objeto}
    <details>
      <summary>Manobras</summary>
      {#if noAlcance(mestre.cena, token, 'toque').some((t) => t.id === alvo.id)}
        <div class="manobras">
          {#each MANOBRAS.filter((m) => m.chave !== 'esmagar' && (m.chave !== 'soltar' || token.condicoes.includes('agarrado'))) as m (m.chave)}
            <button disabled={esperando} title={m.explica} onclick={() => manobrar(m.chave)}>{m.nome}</button>
          {/each}
        </div>
      {:else}<p class="sem">Só em quem está ao lado.</p>{/if}
    </details>
  {/if}
  <!-- Lado a lado: o cartão fica baixo e não cobre quem está lutando. -->
  <div class="atalhos">
    <button onclick={abrir}>Cartão completo</button>
    {#if !emGrupo}<Esperar {esperar} />{/if}
    <button class="botao-primario" onclick={() => terminar(agem.length)}>{emGrupo ? `Terminar a vez dos ${agem.length}` : 'Terminar esta vez'}</button>
  </div>
</CartaoDaVez>

<style>
  .alvo {
    display: flex;
    align-items: flex-end;
    gap: var(--space-2);
  }
  .alvos summary {
    font-weight: 400;
  }
  .grupo-alvos {
    margin-top: var(--space-2);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    /* Muitos iguais: a lista rola, e os ataques continuam à vista. */
    max-height: 184px;
    overflow-y: auto;
  }
  .de {
    flex: 0 1 40%;
    overflow-wrap: anywhere;
  }
  .juntos {
    flex: none;
    min-height: 32px;
  }
  label {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }
  select {
    flex: 1;
    min-width: 0;
    min-height: 40px;
  }
  .alvo button {
    min-height: 40px;
  }
  /* Criatura com muita coisa: terminar a vez continua à vista. */
  .manobras {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-1);
  }
  .manobras > button {
    flex: 1 0 30%;
    min-height: 40px;
  }
  .atalhos {
    position: sticky;
    bottom: calc(-1 * var(--space-3));
    margin-bottom: calc(-1 * var(--space-3));
    padding-block: var(--space-2) var(--space-3);
    background: var(--bg-elevado);
  }
  .grupo {
    color: var(--texto-suave);
    font-size: 14px;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  details p {
    white-space: pre-line;
  }
</style>
