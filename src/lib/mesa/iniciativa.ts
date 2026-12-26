// Ordem de iniciativa da cena. Puro, testado no Vitest.

import type { Cena, Iniciativa, TesteMesa, Token } from './cena'

/** Do maior para o menor; quem ainda não tem valor fica no fim. Empates mantêm a ordem de entrada. */
function ordenar(ini: Iniciativa) {
  ini.ordem.sort((a, b) => (b.valor ?? -Infinity) - (a.valor ?? -Infinity) || 0)
}

/** Põe os tokens na ordem, começando a contagem se preciso; quem já está nela continua como estava. */
export function porNaIniciativa(cena: Cena, ids: string[]) {
  cena.iniciativa ??= { rodada: 1, vez: null, ordem: [] }
  for (const id of ids) if (!cena.iniciativa.ordem.some((o) => o.id === id)) cena.iniciativa.ordem.push({ id, valor: null })
}

export function definirIniciativa(ini: Iniciativa, id: string, valor: number | null) {
  const item = ini.ordem.find((o) => o.id === id)
  if (!item) return
  item.valor = valor
  ordenar(ini)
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
}

/** Está sem agir por surpresa? Só na primeira rodada. */
export const surpreso = (ini: Iniciativa | null, id: string): boolean => ini?.rodada === 1 && !!ini.surpresos?.includes(id)

/** Passa a vez (1) ou volta (-1), pulando os surpreendidos. Ao dar a volta na lista, a rodada muda. */
export function passarVez(ini: Iniciativa, sentido: 1 | -1) {
  do umPasso(ini, sentido)
  while (ini.vez && surpreso(ini, ini.vez))
}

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
  const ordem = ini.ordem.filter((o) => visivel(o.id)).map((o) => ({ ...o, valor: null }))
  const resto = { ordem, pedida: ini.pedida, surpresos: ini.surpresos?.filter(visivel) }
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
  for (const t of cena.tokens) t.prazos = t.prazos.map((p) => ({ ...p, fim: rodadasRestantes(cena.iniciativa, t, p.chave)! }))
  cena.iniciativa = null
}
