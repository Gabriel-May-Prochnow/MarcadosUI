// Grupo dividido: quem está em cada cena e como um personagem passa de uma para outra. Cada personagem
// fica numa cena só entre as que os jogadores estão vendo. Puro, testado no Vitest.

import { acompanhantes, dimensoes, LIMITE_TOKENS, lugarLivre, mesmoNome, type Cena, type Token } from './cena'
import { tirarDaIniciativa } from './iniciativa'

/** Jogador fora da cena do grupo. Pelo nome na mesa: vale também para quem caiu e vai voltar. */
export interface Lugar {
  nome: string
  cena: string
}

/** Cena em que este jogador está; `principal` = a do grupo. */
export const cenaDoNome = (lugares: Lugar[], principal: string, nome: string | null): string =>
  (nome !== null && lugares.find((l) => mesmoNome(l.nome, nome))?.cena) || principal

/** Leva estes jogadores para a cena. Estar na do grupo é não ter lugar próprio. */
export function mudarLugares(lugares: Lugar[], principal: string, nomes: string[], cena: string): Lugar[] {
  const ficam = lugares.filter((l) => !nomes.some((n) => mesmoNome(l.nome, n)))
  return cena === principal ? ficam : [...ficam, ...nomes.map((nome) => ({ nome, cena }))]
}

/** Toda a turma desta cena vai para outra. Se era a do grupo, a do grupo passa a ser a outra. */
export function mudarTurma(lugares: Lugar[], principal: string, de: string, para: string): { lugares: Lugar[]; principal: string } {
  const grupo = de === principal ? para : principal
  return { principal: grupo, lugares: lugares.map((l) => (l.cena === de ? { ...l, cena: para } : l)).filter((l) => l.cena !== grupo) }
}

/** Token de alguém: o que anda com os jogadores de uma cena para outra. */
export const ehPersonagem = (t: Token) => !!(t.dono || t.fichaId) && !t.objeto

export const mesmoPersonagem = (a: Token, b: Token) => (a.fichaId ? a.fichaId === b.fichaId : !b.fichaId && !!a.dono && a.dono === b.dono && a.nome === b.nome)

export function tirarTokens(cena: Cena, ids: string[]) {
  cena.tokens = cena.tokens.filter((t) => !ids.includes(t.id))
  for (const t of cena.tokens) if (t.presoA && ids.includes(t.presoA)) t.presoA = null
  if (cena.iniciativa) tirarDaIniciativa(cena.iniciativa, ids)
}

/** Por onde se chega: o pino que leva de volta à outra cena ou, sem ele, o meio do mapa. */
export function chegada(cena: Cena, origem: string): { x: number; y: number; pino: boolean } {
  const pino = cena.pinos.find((p) => p.cena === origem)
  const { largura, altura } = dimensoes(cena)
  return pino ? { x: pino.x, y: pino.y, pino: true } : { x: largura / 2, y: altura / 2, pino: false }
}

/** Os tokens escolhidos e os que os acompanham. */
export function quemVai(cena: Cena, escolher: (t: Token) => boolean): Token[] {
  const ids = cena.tokens.filter((t) => ehPersonagem(t) && escolher(t)).map((t) => t.id)
  const todos = [...ids, ...acompanhantes(cena, ids)]
  return cena.tokens.filter((t) => todos.includes(t.id))
}

/**
 * Os tokens chegam a esta cena, em volta do ponto. O personagem que já tinha um token aqui continua com ele,
 * com os PV e as condições de agora; ele só sai do lugar com `juntar`. Dá erro, sem mudar nada, se não couberem.
 */
export function chegar(cena: Cena, tokens: Token[], x: number, y: number, juntar: boolean, novoId: () => string) {
  const aqui = new Map(tokens.flatMap((t) => cena.tokens.find((o) => mesmoPersonagem(t, o)) ?? []).map((o) => [o.id, o]))
  const novos = new Map(tokens.map((t) => [t.id, [...aqui.values()].find((o) => mesmoPersonagem(t, o))?.id ?? novoId()]))
  if (cena.tokens.length + tokens.length - aqui.size > LIMITE_TOKENS) throw new Error(`A mesa aceita até ${LIMITE_TOKENS} tokens.`)
  for (const t of tokens) {
    const id = novos.get(t.id)!
    const mesmo = aqui.get(id)
    if (!mesmo) {
      cena.tokens.push({ ...t, id, prazos: [], presoA: novos.get(t.presoA ?? '') ?? null, ...lugarLivre(cena, t, x, y) })
      continue
    }
    Object.assign(mesmo, { pv: t.pv, temporarios: t.temporarios, condicoes: t.condicoes, prazos: [], oculto: t.oculto })
    if (juntar) Object.assign(mesmo, lugarLivre({ ...cena, tokens: cena.tokens.filter((o) => o !== mesmo) }, mesmo, x, y))
  }
}
