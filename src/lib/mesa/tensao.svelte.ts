// Perseguição e furtividade na mesa: o estado, os testes pelas fichas e o que cada jogador recebe. As contas
// ficam em `perseguicao.ts` e `furtividade.ts`. Uma cena destas por vez.

import { gerarCodigo } from '../campanhaMapeamento'
import { rolarExpressao } from '../dados'
import { PERICIAS } from '../regras'
import { agirFurtivo, dtDaFurtiva, eventoFurtivo, fecharFurtiva, novaFurtividade, periciaDaFurtiva, podeAgirFurtivo, somarVisibilidade, visibilidadeInicial, type AcaoFurtiva, type Furtividade } from './furtividade'
import type { FichaDoJogo, PoderNaCena, SalaDoJogo } from './jogo.svelte'
import { manterSentidos, pressentir, sorteioDaVez } from './sentido'
import { anotarUso, poderDoSentido, poderesJuntos, poderJunto, sente, type AcaoDaCena } from './poderesDeCena'
import { acoesDaCorrida, correndo, dadosDaCorrida, dadosDoEsforco, dtDaRodada, escolherCorrida, eventoDoD20, fecharCorrida, nomeDaCorrida, novaPerseguicao, periciaServe, type AntesDaCorrida, type EscolhaCorrida, type EventoCorrida, type Perseguicao } from './perseguicao'
import { nomeDaFurtiva } from './furtividade'
import { passou } from './testes'
import type { TensaoDoJogador } from './protocolo'

export type Tensao = Perseguicao | Furtividade
const FEITOS_ENVIADOS = 20

export class CenaTensa {
  atual = $state<Tensao | null>(null)
  /** A rodada está se resolvendo, ou alguém ainda rola. */
  rolando = $state(false)

  constructor(private sala: SalaDoJogo) {}

  private ficha = (id: string): FichaDoJogo | undefined => this.sala.fichas.find((f) => f.id === id)
  private quem = (fichas: string[]) => this.sala.fichas.filter((f) => fichas.includes(f.id)).map((f) => ({ ficha: f.id, nome: f.nome.slice(0, 60), jeitos: f.jeitos }))
  /** A cena ainda é a mesma? Enquanto os dados rolavam, o mestre pode ter encerrado. */
  private vale = (t: Tensao) => this.atual?.id === t.id

  /** Tem agora o ritual ligado, mesmo que tenha sido conjurado no meio da cena. */
  private com = (ficha: string, ritual: string) => !!this.ficha(ficha)?.jeitos.includes(`ritual:${ritual}`)

  private rolar(ficha: string, teste: string, ajuste: number, rotulo: string, mais = 0): Promise<{ total: number; natural: number } | null> {
    const f = this.ficha(ficha)
    const p = f && (teste in f.atributos ? { dados: f.atributos[teste], bonus: 0 } : f.pericias[teste])
    if (!f || !p) return Promise.resolve(null)
    return new Promise((pronto) => this.sala.rolarFicha({ ficha, pericia: teste, dados: p.dados + ajuste, bonus: p.bonus + mais, rotulo, secreta: false }, (total, natural) => pronto({ total, natural })))
  }

  // ---------- Habilidades ----------

  private jeitos = (id: string) => this.ficha(id)?.jeitos ?? []

  poderesDe(fichas: string[]): PoderNaCena[] {
    const t = this.atual
    if (!t) return []
    const daqui = t.tipo === 'furtividade' ? 'furtivo:' : 'correr:'
    return fichas.flatMap((ficha) => {
      const pontos = this.sala.pontos(ficha)
      const lista = [...poderDoSentido(t, ficha, this.jeitos(ficha)).map((p) => ({ ...p, acao: '' })), ...poderesJuntos(t, ficha, this.jeitos(ficha)).filter((p) => p.acao.startsWith(daqui))]
      return lista.map((p) => ({ ...p, ficha, cena: 'tensao' as const, pode: pontos >= p.custo }))
    })
  }

  usarPoder(ficha: string, chave: string) {
    const p = this.poderesDe([ficha]).find((x) => x.chave === chave && !x.acao)
    if (!this.atual || !p?.pode) return
    if (pressentir(this.atual, this.sala, ficha, p, '1d20')) this.sala.mudou(false)
  }

  /** Paga a habilidade que entra junto desta ação. Falso = não tem, já usou ou faltam PE. */
  private pagarJunto(t: Tensao, ficha: string, acao: AcaoDaCena): boolean {
    const p = poderJunto(t, ficha, this.jeitos(ficha), acao)
    if (!p || this.sala.pontos(ficha) < p.custo) return false
    anotarUso(t, ficha, p.chave)
    void this.sala.perder(ficha, 'pe', p.custo)
    return true
  }

  /** O que o acaso traz, para quem pressente. */
  private pressagio(ficha: string): string {
    const t = this.atual
    if (!t?.previsto || !sente(t, ficha)) return ''
    const quando = t.evento ? 'Na próxima rodada' : 'Nesta rodada'
    if (t.tipo === 'perseguicao') {
      const e = eventoDoD20(t.previsto.d)
      return `${quando}: ${e ? `${e.atalho ? 'atalho' : 'obstáculo'}, ${e.nome.toLowerCase()} (DT ${e.dt})` : 'nada surge no caminho'}.`
    }
    const copia = $state.snapshot(t) as Furtividade
    eventoFurtivo(copia, t.previsto.d, t.previsto.quem)
    return `${quando}: ${copia.evento}`
  }

  encerrar() {
    this.atual = null
    this.rolando = false
    this.sala.mudou(false)
  }

  // ---------- Perseguição ----------

  comecarPerseguicao(d: { nome: string; presa: boolean; dt: number; meta: number; limite: number; pericia: string; fichas: string[] }) {
    const quem = this.quem(d.fichas)
    if (!quem.length) return
    this.atual = novaPerseguicao({ id: gerarCodigo(12), nome: d.nome.trim().slice(0, 80), presa: d.presa, dt: d.dt, meta: d.meta, limite: d.limite, pericia: d.pericia, quem })
    this.sala.mudou(false)
  }

  /** Sem `evento`, sorteia com 1d20. */
  surgeEvento(evento?: EventoCorrida | null) {
    const p = this.atual
    if (p?.tipo !== 'perseguicao' || this.rolando) return
    p.evento = evento === undefined ? eventoDoD20(sorteioDaVez(p, '1d20').d) : evento
    for (const q of p.quem) if (q.escolha) q.escolha.atalho = false
    this.sala.mudou(false)
  }

  correr(ficha: string, escolha: EscolhaCorrida) {
    const p = this.atual
    if (p?.tipo !== 'perseguicao' || this.rolando) return
    const junto = !!escolha.poder && !!poderJunto(p, ficha, this.jeitos(ficha), `correr:${escolha.acao}`)
    if (escolherCorrida(p, ficha, { ...escolha, poder: junto })) this.sala.mudou(false)
  }

  /** Resolve a rodada: primeiro eventos, obstáculo e empurrões; depois, o teste de todos. Quem não escolheu só corre. */
  async resolverPerseguicao() {
    const p = this.atual
    if (p?.tipo !== 'perseguicao' || this.rolando) return
    this.rolando = true
    try {
      const aqui = correndo(p)
      const antes: AntesDaCorrida = { evento: {}, obstaculo: false, atrapalhadas: [] }
      const notas: Record<string, string[]> = Object.fromEntries(aqui.map((q) => [q.ficha, []]))
      const e = p.evento
      // As habilidades se pagam agora: até aqui, dava para mudar de ideia.
      for (const q of aqui) {
        if (!q.escolha?.poder) continue
        const nome = poderJunto(p, q.ficha, this.jeitos(q.ficha), `correr:${q.escolha.acao}`)?.nome
        q.escolha.poder = this.pagarJunto(p, q.ficha, `correr:${q.escolha.acao}`)
        notas[q.ficha].push(q.escolha.poder ? nome! : 'sem PE para a habilidade')
      }
      await Promise.all(
        aqui.map(async (q) => {
          if (e && q.escolha?.acao !== 'sacrificio' && (!e.atalho || q.escolha?.atalho)) {
            const r = await this.rolar(q.ficha, e.teste, 0, `${e.nome} (${e.atalho ? 'atalho' : 'obstáculo'})`)
            antes.evento[q.ficha] = !!r && !!passou(r.total, r.natural, e.dt)
            notas[q.ficha].push(`${e.atalho ? 'atalho' : 'obstáculo'}: ${r?.total ?? '?'}, ${antes.evento[q.ficha] ? 'passou' : 'falhou'}`)
          }
          if (q.escolha?.acao === 'obstaculo') {
            const f = this.ficha(q.ficha)
            const comInt = !!f?.jeitos.includes('plano de fuga') && f.atributos.INT > f.atributos.FOR
            const r = q.escolha.poder ? null : await this.rolar(q.ficha, comInt ? 'INT' : 'FOR', 0, `Criar obstáculo (${comInt ? 'Intelecto' : 'Força'})`)
            antes.obstaculo = !!q.escolha.poder || (!!r && !!passou(r.total, r.natural, 15))
            notas[q.ficha].push(antes.obstaculo ? 'criou o obstáculo' : 'não conseguiu criar o obstáculo')
          }
          const vitima = q.escolha?.acao === 'atrapalhar' && this.ficha(q.escolha.alvo ?? '')
          if (vitima) {
            const melhor = [vitima.pericias.luta, vitima.pericias.reflexos].map((x) => 10.5 + x.dados + x.bonus)
            const [eu, ela] = await Promise.all([this.rolar(q.ficha, 'luta', 0, `Atrapalhar ${vitima.nome}`), this.rolar(vitima.id, melhor[1] > melhor[0] ? 'reflexos' : 'luta', 0, 'Resistir ao empurrão')])
            const venceu = !!eu && !!ela && eu.total > ela.total
            if (venceu) antes.atrapalhadas.push(vitima.id)
            notas[q.ficha].push(venceu ? `atrapalhou ${vitima.nome}` : `não atrapalhou ${vitima.nome}`)
          }
        }),
      )
      if (!this.vale(p)) return
      const dt = dtDaRodada(p, antes.obstaculo)
      const resultados: Parameters<typeof fecharCorrida>[1] = {}
      await Promise.all(
        aqui.map(async (q) => {
          const { acao, pericia } = q.escolha ?? { acao: 'correr' as const, pericia: p.pericia }
          const semRolar = acao === 'esforco' && !!q.escolha?.poder
          const r = acao === 'sacrificio' || semRolar ? null : await this.rolar(q.ficha, pericia, dadosDaCorrida(p, q.ficha, antes) + (acao === 'cortar' && this.com(q.ficha, 'tremeluzir') ? 2 : 0), `Perseguição: ${nomeDaCorrida(acao).toLowerCase()}`, pericia === 'atletismo' && this.com(q.ficha, 'odor-da-cacada') ? 5 : 0)
          if (acao === 'esforco' && this.com(q.ficha, 'odor-da-cacada')) notas[q.ficha].push('Odor da Caçada: sem perder Vida')
          else if (acao === 'esforco') {
            const perda = rolarExpressao(`${dadosDoEsforco(q)}d4`).total
            const saiu = await this.sala.perder(q.ficha, 'pv', perda)
            notas[q.ficha].push(`−${perda} de Vida${saiu ? '' : ', para anotar à mão'}`)
          }
          resultados[q.ficha] = { id: gerarCodigo(12), total: r?.total ?? null, passou: semRolar || (!!r && !!passou(r.total, r.natural, dt)), nota: notas[q.ficha].join('; ') }
        }),
      )
      if (!this.vale(p)) return
      fecharCorrida(p, resultados)
      manterSentidos(p, this.sala)
    } finally {
      this.rolando = false
      this.sala.mudou(false)
    }
  }

  // ---------- Furtividade ----------

  comecarFurtividade(d: { nome: string; dt: number; grupo: boolean; fichas: string[] }) {
    const quem = this.quem(d.fichas)
    if (!quem.length) return
    this.atual = novaFurtividade({ id: gerarCodigo(12), nome: d.nome.trim().slice(0, 80), dt: d.dt, grupo: d.grupo, quem: quem.map(({ jeitos, ...q }) => ({ ...q, visibilidade: visibilidadeInicial(jeitos, () => rolarExpressao('1d4').total) })) })
    this.sala.mudou(false)
  }

  async agir(ficha: string, acao: AcaoFurtiva, alvo: string | null, poder = false) {
    const f = this.atual
    if (f?.tipo !== 'furtividade' || this.rolando || !podeAgirFurtivo(f, ficha, acao, alvo)) return
    const todos = poder && this.pagarJunto(f, ficha, `furtivo:${acao}`)
    const pericia = periciaDaFurtiva(acao)
    const dt = dtDaFurtiva(f, acao)
    if (pericia) this.rolando = true
    try {
      const r = pericia ? await this.rolar(ficha, pericia, 0, nomeDaFurtiva(acao)) : null
      const antes = f.quem.find((q) => q.ficha === ficha)?.visibilidade ?? 0
      if (this.vale(f)) agirFurtivo(f, ficha, acao, alvo, { todos, esconde: this.jeitos(ficha).includes('esconderijo desesperado') ? 2 : 1, id: gerarCodigo(12), total: r?.total ?? null, passou: r ? !!passou(r.total, r.natural, dt) : null })
      if (this.vale(f) && this.com(ficha, 'mutar') && (f.quem.find((q) => q.ficha === ficha)?.visibilidade ?? 0) > antes) somarVisibilidade(f, ficha, -1)
    } finally {
      this.rolando = false
      this.sala.mudou(false)
    }
  }

  private naFurtividade(mudar: (f: Furtividade) => void) {
    if (this.atual?.tipo !== 'furtividade') return
    mudar(this.atual)
    this.sala.mudou(false)
  }
  mudarVisibilidade = (ficha: string, soma: number) => this.naFurtividade((f) => {
    somarVisibilidade(f, ficha, soma)
    const q = f.quem.find((x) => x.ficha === ficha)
    if (q && soma < 0) q.visto = false
  })
  maisUmaAcao = (ficha: string) => this.naFurtividade((f) => f.quem.forEach((q) => q.ficha === ficha && (q.agiu = false)))
  surgeAlgoz = () => this.naFurtividade((f) => {
    const s = sorteioDaVez(f, '1d20')
    eventoFurtivo(f, s.d, s.quem)
  })
  proximaRodada = () => this.naFurtividade((f) => {
    const vistos = fecharFurtiva(f)
    manterSentidos(f, this.sala)
    if (vistos.length) f.feitos.push({ id: gerarCodigo(12), rodada: f.rodada - 1, nome: vistos.map((q) => q.nome).join(', '), texto: vistos.length > 1 ? 'foram vistos' : 'foi visto', total: null, passou: false })
  })

  /** Ficou imóvel ao lado do algoz: 1d6 de dano mental. `escapou` = false: foi descoberto. */
  async ficarImovel(escapou: boolean) {
    const f = this.atual
    const q = f?.tipo === 'furtividade' ? f.quem.find((x) => x.ficha === f.perto) : null
    if (f?.tipo !== 'furtividade' || !q) return
    f.perto = null
    if (!escapou) q.visto = true
    const n = escapou ? rolarExpressao('1d6').total : 0
    const saiu = escapou && (await this.sala.perder(q.ficha, 'mental', n))
    f.feitos.push({ id: gerarCodigo(12), rodada: f.rodada, nome: q.nome, texto: escapou ? `ficou imóvel: −${n} de Sanidade${saiu ? '' : ', para anotar à mão'}` : 'foi visto', total: null, passou: escapou })
    this.sala.mudou(false)
  }

  // ---------- Para os jogadores ----------

  paraJogador(minhas: (lista: { ficha: string }[]) => string[]): TensaoDoJogador | null {
    const t = this.atual
    if (!t) return null
    const eu = minhas(t.quem)
    const pressagio = eu.map((f) => this.pressagio(f)).find(Boolean) ?? ''
    if (t.tipo === 'furtividade') {
      return { tipo: t.tipo, id: t.id, nome: t.nome, rodada: t.rodada, rolando: this.rolando, minhas: eu, agir: eu.filter((f) => podeAgirFurtivo(t, f)), evento: t.evento, pressagio, grupo: t.grupo, distraiu: t.distraiu, quem: t.quem.map((q) => ({ ...q })), feitos: t.feitos.slice(-FEITOS_ENVIADOS).map((f) => ({ ...f })) }
    }
    return {
      tipo: t.tipo,
      id: t.id,
      nome: t.nome,
      rodada: t.rodada,
      rolando: this.rolando,
      minhas: eu,
      agir: eu.filter((f) => acoesDaCorrida(t, f).length),
      presa: t.presa,
      meta: t.meta,
      limite: t.limite,
      pericia: t.pericia,
      // A DT do atalho ajuda a decidir; a da perseguição fica com o mestre.
      evento: t.evento && { ...t.evento },
      pressagio,
      quem: t.quem.map(({ escolha, ...q }) => ({ ...q, escolheu: escolha?.acao ?? null })),
      feitos: t.feitos.slice(-FEITOS_ENVIADOS).map((f) => ({ ...f })),
      opcoes: eu.map((f) => ({ ficha: f, acoes: acoesDaCorrida(t, f), pericias: PERICIAS.map((x) => x.chave).filter((c) => periciaServe(t, c, f)) })),
    }
  }
}
