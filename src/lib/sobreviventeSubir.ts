// Subir de estágio como sobrevivente e virar outra classe (puro, testado). Os números ficam em `sobrevivente.ts`.
// Nada da ficha é apagado; o que falta escolher é avisado, sem impedir. Sobrevivendo ao Horror, p. 31 e 32.

import { calcular } from './calculos'
import { PODERES } from './catalogo'
import { CRIACAO_CLASSES } from './catalogo/criacao'
import { habilidadeEscolhida, poderPorId } from './criacao'
import type { Agente } from './esquema'
import { nomeSimples } from './gasto'
import { anotarTreinos } from './habilidadesAutomaticas'
import { nomeDaHabilidade } from './efeitoRolagem'
import { ajustarNumeros } from './nivel'
import { CHAVES_PERICIAS, type Atributo, type ClasseCalculo } from './regras'
import { estagioDe } from './sobrevivente'
import { semAcento } from './texto'

export const TRILHAS_SOBREVIVENTE = ['Durão', 'Esperto', 'Esotérico'] as const
export type NovaClasse = Exclude<ClasseCalculo, 'Sobrevivente'>

export interface SubidaDeEstagio {
  trilha: string
  atributo: Atributo | ''
  /** Perícias novas: a do Intelecto que subiu ou a do Esperto. */
  pericias: string[]
}

export const trilhaDoSobrevivente = (agente: Agente): string => TRILHAS_SOBREVIVENTE.find((t) => semAcento(agente.info.track).includes(semAcento(t))) ?? ''

const poderDaTrilha = (trilha: string, estagio: number) => PODERES.find((p) => p.classe === 'Sobrevivente' && p.trilha === trilha && p.estagio === estagio)

/** A habilidade que o próximo estágio dá, se der. */
export function poderDoEstagio(agente: Agente, trilha: string) {
  const para = estagioDe(agente) + 1
  return para === 5 ? poderPorId('sobrevivente-cicatrizado') : poderDaTrilha(trilha, para)
}

/** Quantas perícias novas o estágio dá. */
export const periciasDoEstagio = (agente: Agente, s: SubidaDeEstagio) =>
  (s.atributo === 'INT' ? 1 : 0) + (estagioDe(agente) === 1 && s.trilha === 'Esperto' ? 1 : 0)

/** O atributo não passa de 3 deste jeito. */
export const podeSubirAtributo = (agente: Agente, a: Atributo) => agente.attributes[a] < 3

export function faltaNoEstagio(agente: Agente, s: SubidaDeEstagio): string[] {
  const para = estagioDe(agente) + 1
  const falta = periciasDoEstagio(agente, s) - s.pericias.filter(Boolean).length
  return [
    (para === 2 || para === 4) && !s.trilha && 'Escolher a trilha',
    para === 3 && !s.atributo && 'Escolher o atributo',
    falta > 0 && 'Escolher a perícia nova',
  ].filter((x): x is string => !!x)
}

function adicionar(agente: Agente, classe: ClasseCalculo, id: string | undefined, descricao: (id: string) => string) {
  const poder = id ? poderPorId(id) : undefined
  if (!poder || agente.abilities.some((h) => h.catalogId === poder.id || nomeDaHabilidade(h) === nomeSimples(poder.nome))) return
  agente.abilities.push(habilidadeEscolhida(classe, agente.nex, { poder, motivo: '' }, descricao(poder.id)))
}

const treinar = (agente: Agente, pericias: string[]) => {
  for (const p of pericias) if (CHAVES_PERICIAS.includes(p)) agente.skills[p].training = Math.max(5, agente.skills[p].training)
}

export function subirEstagio(agente: Agente, s: SubidaDeEstagio, descricao: (id: string) => string = () => ''): Agente {
  const de = estagioDe(agente)
  if (de >= 5) return agente
  const novo = structuredClone(agente)
  novo.info.stage = de + 1
  if (s.trilha && !trilhaDoSobrevivente(agente)) novo.info.track = s.trilha
  if (de === 2 && s.atributo && podeSubirAtributo(agente, s.atributo)) novo.attributes[s.atributo]++
  treinar(novo, s.pericias.slice(0, periciasDoEstagio(agente, s)))
  adicionar(novo, 'Sobrevivente', poderDoEstagio(agente, s.trilha)?.id, descricao)
  anotarTreinos(novo)
  ajustarNumeros(agente, novo)
  return novo
}

/** O que a classe nova dá em perícias. */
export function periciasDaNovaClasse(classe: NovaClasse): { fixas: string[]; opcoes: [string, string][]; livres: number } {
  const c = CRIACAO_CLASSES[classe]
  // Sempre uma a menos que na criação, porque a primeira o sobrevivente já escolheu.
  return { fixas: c.fixas, opcoes: c.opcoes, livres: c.livres - 1 }
}

export function virarClasse(agente: Agente, classe: NovaClasse, pericias: string[], descricao: (id: string) => string = () => ''): Agente {
  const novo = structuredClone(agente)
  const c = CRIACAO_CLASSES[classe]
  Object.assign(novo.info, { stage: estagioDe(agente), classCalc: classe, class: classe, track: '' })
  novo.nex = 5
  if (novo.inventory.rank === 'Mundano') {
    novo.inventory.rank = 'Recruta'
    novo.inventory.itemLimits = { ...novo.inventory.itemLimits, I: 2, II: 0, III: 0, IV: 0 }
  }
  treinar(novo, [...c.fixas, ...pericias])
  const antes = agente.proficiencies.trim()
  novo.proficiencies = !antes || antes === CRIACAO_CLASSES.Sobrevivente.proficiencias ? c.proficiencias : `${antes}; ${c.proficiencias}`
  for (const [id, nex] of c.habilidades) if (nex <= 5) adicionar(novo, classe, id, descricao)
  anotarTreinos(novo)
  ajustarNumeros(agente, novo, calcular(agente))
  return novo
}
