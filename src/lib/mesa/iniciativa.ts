// Ordem de iniciativa da cena. Puro, testado no Vitest.

import type { Cena, Iniciativa, TesteMesa, Token } from './cena'

export type ModoEspera = NonNullable<Iniciativa['esperando']>[number]['como']
export type DefesaEspecial = NonNullable<NonNullable<Iniciativa['defesas']>[number]['como']>

/** Do maior para o menor; quem ainda não tem valor fica no fim. No empate vale a nova rolagem; sem ela, a ordem de entrada. */
function ordenar(ini: Iniciativa) {
  ini.ordem.sort((a, b) => (b.valor ?? -Infinity) - (a.valor ?? -Infinity) || (b.desempate ?? -Infinity) - (a.desempate ?? -Infinity) || 0)
}

/** Põe os tokens na ordem, começando a contagem se preciso; quem já está nela continua como estava. */
export function porNaIniciativa(cena: Cena, ids: string[]) {
  cena.iniciativa ??= { rodada: 1, vez: null, ordem: [] }
  for (const id of ids) if (!cena.iniciativa.ordem.some((o) => o.id === id)) cena.iniciativa.ordem.push({ id, valor: null })
}

export function definirIniciativa(ini: Iniciativa, id: string, valor: number | null, desempate?: number) {
  const item = ini.ordem.find((o) => o.id === id)
  if (!item) return
  item.valor = valor
  item.desempate = desempate
  ordenar(ini)
}

/** Plano de Ação: +5 na ordem. Quem ainda vai agir nesta rodada e passaria à frente de quem orientou age logo depois dele, para não perder a vez. */
export function orientar(ini: Iniciativa, id: string, autor?: string) {
  const onde = (qual?: string | null) => ini.ordem.findIndex((o) => o.id === qual)
  const item = ini.ordem[onde(id)]
  if (typeof item?.valor !== 'number') return false
  const quem = ini.ordem[onde(autor)]
  const novo = item.valor + 5
  const aindaVai = ini.vez === autor && onde(id) > onde(autor)
  definirIniciativa(ini, id, aindaVai && typeof quem?.valor === 'number' ? Math.min(novo, quem.valor) : novo, item.desempate)
  return true
}

/** Tira da ordem; se era a vez dele, passa para o seguinte. */
export function tirarDaIniciativa(ini: Iniciativa, ids: string[]) {
  if (ini.vez && ids.includes(ini.vez)) {
    const i = ini.ordem.findIndex((o) => o.id === ini.vez)
    const seguinte = [...ini.ordem.slice(i), ...ini.ordem.slice(0, i)].find((o) => !ids.includes(o.id))
    if (seguinte && ini.ordem.indexOf(seguinte) < i) ini.rodada++
    ini.vez = seguinte?.id ?? null
  }
  ini.ordem = ini.ordem.filter((o) => !ids.includes(o.id))
  ini.surpresos = ini.surpresos?.filter((id) => !ids.includes(id))
  ini.esperando = ini.esperando?.filter((e) => !ids.includes(e.id))
  ini.defesas = ini.defesas?.filter((d) => !ids.includes(d.id))
}

/** Está sem agir por surpresa? Só na primeira rodada. */
export const surpreso = (ini: Iniciativa | null, id: string): boolean => ini?.rodada === 1 && !!ini.surpresos?.includes(id)

/** Passa a vez (1) ou volta (-1), pulando os surpreendidos e quem `pular` disser (quem já caiu). Ao dar a volta na lista, a rodada muda. */
export function passarVez(ini: Iniciativa, sentido: 1 | -1, pular: (id: string) => boolean = () => false) {
  // Com todos caídos não há em quem parar: duas voltas bastam, porque a surpresa acaba na primeira.
  let passos = 2 * ini.ordem.length + 1
  do umPasso(ini, sentido)
  while (ini.vez && --passos > 0 && (surpreso(ini, ini.vez) || pular(ini.vez)))
  // A vez dele voltou: a ação que esperava se perdeu.
  if (ini.vez) ini.esperando = ini.esperando?.filter((e) => e.id !== ini.vez)
}

/** Quem joga depois de quem é a vez, sem mudar nada. Null = o combate ainda não começou. */
export function proximoDaVez(ini: Iniciativa, pular?: (id: string) => boolean): string | null {
  if (!ini.vez) return null
  const depois = { ...ini }
  passarVez(depois, 1, pular)
  return depois.vez
}

// ---------- Atrasar e preparar ----------

/** Quem é a vez deixa para agir depois. Quem chama ainda passa a vez. */
export function esperarParaAgir(ini: Iniciativa, id: string, como: ModoEspera) {
  ini.esperando = [...(ini.esperando ?? []).filter((e) => e.id !== id), { id, como }]
}

/**
 * Quem esperava entra na ordem no lugar novo, que vale pelo resto do combate: a ação atrasada vem logo depois
 * de quem está jogando; a preparada é uma reação, então fica logo acima dele.
 */
export function agirAgora(ini: Iniciativa, id: string) {
  const como = ini.esperando?.find((e) => e.id === id)?.como
  const item = ini.ordem.find((o) => o.id === id)
  if (!como || !item || !ini.vez || ini.vez === id) return
  ini.esperando = ini.esperando!.filter((e) => e.id !== id)
  const ordem = ini.ordem.filter((o) => o.id !== id)
  const i = ordem.findIndex((o) => o.id === ini.vez)
  item.valor = ordem[i].valor
  ordem.splice(como === 'preparar' ? i : i + 1, 0, item)
  // Os empatados ficam como estão agora, mesmo que alguém entre na ordem depois.
  ordem.forEach((o, j) => o.valor === item.valor && (o.desempate = ordem.length - j))
  ini.ordem = ordem
}

// ---------- Defesas especiais ----------

/** Como ele se defende do próximo ataque e se já se defendeu nesta rodada: só uma vez em cada. */
export function defesaEscolhida(ini: Iniciativa | null, id: string): { como: DefesaEspecial | null; usada: boolean } {
  const d = ini?.defesas?.find((d) => d.id === id)
  return { como: d?.como ?? null, usada: !!d && d.usada === ini!.rodada }
}

function mudarDefesa(ini: Iniciativa, id: string, novo: Partial<NonNullable<Iniciativa['defesas']>[number]>) {
  const antes = ini.defesas?.find((d) => d.id === id) ?? { id, como: null, usada: 0 }
  ini.defesas = [...(ini.defesas ?? []).filter((d) => d.id !== id), { ...antes, ...novo }]
}

export const escolherDefesa = (ini: Iniciativa, id: string, como: DefesaEspecial | null) => mudarDefesa(ini, id, { como })
export const gastarDefesa = (ini: Iniciativa, id: string) => mudarDefesa(ini, id, { usada: ini.rodada })

function umPasso(ini: Iniciativa, sentido: 1 | -1) {
  const n = ini.ordem.length
  if (!n) return
  const atual = ini.ordem.findIndex((o) => o.id === ini.vez)
  if (atual < 0) {
    if (sentido === 1) ini.vez = ini.ordem[0].id
    return
  }
  const novo = atual + sentido
  if (novo < 0 && ini.rodada === 1) {
    ini.vez = null
    return
  }
  if (novo < 0) ini.rodada--
  if (novo >= n) ini.rodada++
  ini.vez = ini.ordem[(novo + n) % n].id
}

/**
 * A ordem para quem não vê todos: sem os valores e, na vez de alguém que ele não vê, marcando ainda o
 * anterior. Assim ninguém percebe que há mais gente no combate.
 */
export function iniciativaVista(ini: Iniciativa, visivel: (id: string) => boolean): Iniciativa {
  const ordem = ini.ordem.filter((o) => visivel(o.id)).map((o) => ({ id: o.id, valor: null }))
  const resto = { ordem, pedida: ini.pedida, surpresos: ini.surpresos?.filter(visivel), esperando: ini.esperando?.filter((e) => visivel(e.id)), defesas: undefined, contados: undefined, comecados: undefined }
  const i = ini.ordem.findIndex((o) => o.id === ini.vez)
  if (i < 0 || visivel(ini.vez!)) return { ...ini, ...resto }
  const antes = ini.ordem.slice(0, i).findLast((o) => visivel(o.id))
  if (antes) return { ...ini, vez: antes.id, ...resto }
  // A rodada só virou para quem não aparece.
  const rodada = Math.max(1, ini.rodada - 1)
  return { rodada, vez: ini.rodada > 1 ? (ordem.at(-1)?.id ?? null) : null, ...resto }
}

// ---------- Rolar por todos ----------

/** Como os inimigos rolam: cada um o seu, um teste para os iguais ou um só para todos, como no livro. */
export const MODOS_INIMIGOS = ['iguais', 'todos', 'cada'] as const
export type ModoInimigos = (typeof MODOS_INIMIGOS)[number]

/** Personagem de jogador, mesmo que ele não esteja na mesa. */
export const deJogador = (t: Pick<Token, 'fichaId' | 'dono'>): boolean => !!t.fichaId || !!t.dono

/** "Zumbi 2" → "Zumbi" */
const semNumero = (nome: string) => nome.replace(/ \d{1,3}$/, '')

/** Quem rola junto, com o teste de cada grupo. Num grupo de testes diferentes vale o menor. */
export function gruposDaIniciativa(quem: { token: Pick<Token, 'id' | 'nome' | 'fichaId' | 'dono' | 'ameaca'>; teste: TesteMesa }[], modo: ModoInimigos): { ids: string[]; teste: TesteMesa }[] {
  const grupos = new Map<string, { ids: string[]; teste: TesteMesa }>()
  for (const { token: t, teste } of quem) {
    const nome = semNumero(t.nome)
    const chave = modo === 'cada' || deJogador(t) || (modo === 'iguais' && !nome) ? `id ${t.id}` : modo === 'todos' ? 'todos' : `${t.ameaca ?? ''} ${nome}`
    const grupo = grupos.get(chave)
    if (!grupo) grupos.set(chave, { ids: [t.id], teste })
    else {
      grupo.ids.push(t.id)
      if (teste.bonus < grupo.teste.bonus || (teste.bonus === grupo.teste.bonus && teste.dados < grupo.teste.dados)) grupo.teste = teste
    }
  }
  return [...grupos.values()]
}

/** Personagens que o mestre pediu e ainda não rolaram. */
export const faltamRolar = (cena: Cena): Token[] =>
  cena.iniciativa ? cena.tokens.filter((t) => deJogador(t) && cena.iniciativa!.ordem.some((o) => o.id === t.id && o.valor === null)) : []

// ---------- Morrendo ----------

/** Turnos começados morrendo na mesma cena que matam. */
export const TURNOS_PARA_MORRER = 3

/**
 * Começou a vez de alguém morrendo? Conta uma vez por rodada, mesmo que o mestre volte a vez. Devolve quem é.
 * `caindo`: acabou de cair, e a condição ainda está sendo gravada.
 */
export function contarTurnoMorrendo(cena: Cena, caindo: (t: Token) => boolean = () => false): Token | null {
  const ini = cena.iniciativa
  const t = ini?.vez ? cena.tokens.find((t) => t.id === ini.vez) : undefined
  if (!ini || !t || !deJogador(t) || !(t.condicoes.includes('morrendo') || caindo(t)) || ini.contados?.some((c) => c.id === t.id && c.rodada >= ini.rodada)) return null
  ini.contados = [...(ini.contados ?? []).filter((c) => c.id !== t.id), { id: t.id, rodada: ini.rodada }]
  t.turnosMorrendo = Math.min(TURNOS_PARA_MORRER, (t.turnosMorrendo ?? 0) + 1)
  return t
}

/**
 * O que muda nas condições quando os PV passam de `antes` para `agora`: a 0, cai inconsciente e morrendo; ao
 * recuperar 1 PV, acorda, mas morrendo só acaba com Medicina ou um efeito que diga isso. `acordado`: Apego Angustiado não desmaia. Null = nada muda.
 */
export function condicoesAoMudarPv(condicoes: string[], antes: number, agora: number, acordado = false): string[] | null {
  if (antes > 0 && agora <= 0) {
    const faltam = [...(acordado ? [] : ['inconsciente']), 'morrendo'].filter((c) => !condicoes.includes(c))
    return faltam.length ? [...condicoes, ...faltam] : null
  }
  if (antes <= 0 && agora > 0 && condicoes.includes('inconsciente')) return condicoes.filter((c) => c !== 'inconsciente')
  return null
}

// ---------- Condições com prazo ----------

/** Já agiu nesta rodada, ou é a vez dele? Quem está fora da ordem age no fim da rodada. */
function jaAgiu(ini: Iniciativa | null, id: string): boolean {
  const i = ini?.ordem.findIndex((o) => o.id === id) ?? -1
  return i >= 0 && i <= ini!.ordem.findIndex((o) => o.id === ini!.vez)
}

/** Última rodada de uma condição que dura tantas vezes do token (a de agora não conta). */
export function fimDoPrazo(ini: Iniciativa | null, id: string, rodadas: number): number {
  return (ini?.rodada ?? 1) + rodadas - (jaAgiu(ini, id) ? 0 : 1)
}

/** Quantas vezes do token ainda faltam, contando a de agora se for a última. */
export function rodadasRestantes(ini: Iniciativa | null, token: Pick<Token, 'id' | 'prazos'>, chave: string): number | null {
  const prazo = token.prazos.find((p) => p.chave === chave)
  return prazo ? Math.max(1, prazo.fim - (ini?.rodada ?? 1) + (jaAgiu(ini, token.id) ? 0 : 1)) : null
}

/** Condições que acabaram: a vez do token na última rodada delas já passou. */
export function prazosVencidos(cena: Cena): { id: string; chave: string }[] {
  const ini = cena.iniciativa
  if (!ini) return []
  return cena.tokens.flatMap((t) =>
    t.prazos.filter((p) => ini.rodada > p.fim || (ini.rodada === p.fim && ini.vez !== t.id && jaAgiu(ini, t.id))).map((p) => ({ id: t.id, chave: p.chave })),
  )
}

/** Acaba a contagem; o que faltava das condições fica guardado para a próxima. */
export function encerrarIniciativa(cena: Cena) {
  // Os turnos morrendo são os de uma cena só; quem ainda está morrendo continua com os dele.
  for (const t of cena.tokens) if (!t.fichaId && !t.condicoes.includes('morrendo')) t.turnosMorrendo = undefined
  for (const t of cena.tokens) t.prazos = t.prazos.map((p) => ({ ...p, fim: rodadasRestantes(cena.iniciativa, t, p.chave)! }))
  cena.iniciativa = null
}
