// Drone de combate tático: o bônus de cada tipo enquanto ele ajuda e os comandos que gastam PE (puro, testado).
// O tipo vem do nome do item ("Drone espião") ou das modificações; sem nenhum, a ficha oferece todos.
// O bônus fica em `scene.effects`, por `efeitosDeCena.ts`. Arquivos Secretos 9, p. 44 a 47.

import type { EfeitoDeCena } from './efeitosDeCena'
import type { Agente, Item } from './esquema'
import type { Numeros } from './habilidadesAutomaticas'
import { PERICIAS, nomePericia } from './regras'
import type { DeNovo } from './rolarDeNovo'
import { semAcento } from './texto'
import type { UsoDoItem } from './usosDeItem'

export const ID_DRONE = 'as09-drone-de-combate-tatico'
export type TipoDeDrone = 'espiao' | 'hacker' | 'atirador' | 'inteligente' | 'medico' | 'protetor' | 'utilitario'

/** `mod`: a modificação que melhora só este tipo. */
const TIPOS: Record<TipoDeDrone, { nome: string; pericia?: string; mod: string }> = {
  espiao: { nome: 'espião', pericia: 'investigacao', mod: 'as09-drone-observador' },
  hacker: { nome: 'hacker', pericia: 'tecnologia', mod: 'as09-drone-codificador' },
  atirador: { nome: 'atirador', pericia: 'pontaria', mod: 'as09-drone-fuzilador' },
  inteligente: { nome: 'inteligente', mod: 'as09-drone-genial' },
  medico: { nome: 'médico', pericia: 'medicina', mod: 'as09-drone-cirurgiao' },
  protetor: { nome: 'protetor', mod: 'as09-drone-guardiao' },
  utilitario: { nome: 'utilitário', mod: 'as09-drone-eficiente' },
}
export const TIPOS_DE_DRONE = Object.keys(TIPOS) as TipoDeDrone[]
const SEM_UTILITARIO = ['fortitude', 'luta', 'pontaria', 'reflexos', 'vontade']

export const ehDrone = (item: Item) => item.catalogId === ID_DRONE || /^drone\b/.test(semAcento(item.name).trim())
const temMod = (item: Item, id: string) => item.mods.some((m) => m.catalogId === id)
/** Há na ficha um drone com a modificação deste tipo. */
const melhorado = (agente: Agente, tipo: TipoDeDrone) => agente.inventory.items.some((i) => ehDrone(i) && temMod(i, TIPOS[tipo].mod))

export function tiposDoDrone(item: Item): TipoDeDrone[] {
  const nome = semAcento(item.name)
  return TIPOS_DE_DRONE.filter((t) => nome.includes(t) || temMod(item, TIPOS[t].mod))
}

/** A perícia do utilitário, escrita no nome do item: "Drone utilitário (Crime)". */
export function periciaDoUtilitario(agente: Agente): string {
  for (const i of agente.inventory.items.filter(ehDrone)) {
    const nome = semAcento(i.name)
    const p = PERICIAS.find((x) => !SEM_UTILITARIO.includes(x.chave) && new RegExp(`\\b${semAcento(x.nome)}\\b`).test(nome))
    if (p) return p.chave
  }
  return ''
}

/** Conta como treinado (veterano, com a modificação); quem já é ganha um dado. */
function emprestar(agente: Agente, pericias: string[], veterano: boolean): Numeros {
  const alvo = veterano ? 10 : 5
  const r = { pericias: {} as Record<string, number>, dadosDe: {} as Record<string, number> }
  for (const p of pericias) {
    const tem = agente.skills[p].training
    if (tem < alvo) r.pericias[p] = alvo - tem
    else r.dadosDe[p] = 1
  }
  return r
}

const RESUMO: Partial<Record<TipoDeDrone, string>> = {
  inteligente: 'Obedece à voz, sem ocupar a mão, e carrega itens',
  protetor: '+5 na Defesa (+10 com Drone Guardião)',
  utilitario: 'Treina a perícia escolhida ou, se você já for treinado, +1 dado',
}

export const EFEITOS_DOS_DRONES: Record<string, EfeitoDeCena> = Object.fromEntries(
  TIPOS_DE_DRONE.map((t) => {
    const { nome, pericia } = TIPOS[t]
    return [
      `drone:${t}`,
      {
        nome: `Drone ${nome}`,
        resumo: RESUMO[t] ?? `Treina ${nomePericia(pericia!)} ou, se você já for treinado, +1 dado`,
        numeros: (_, agente) => {
          const mais = melhorado(agente, t)
          if (t === 'protetor') return { defesa: mais ? 10 : 5 }
          const p = t === 'utilitario' ? periciaDoUtilitario(agente) : pericia
          if (!p) return {}
          return emprestar(agente, t === 'espiao' && mais ? [p, 'percepcao'] : [p], mais)
        },
      } satisfies EfeitoDeCena,
    ]
  }),
)

const ligado = (agente: Agente, t: TipoDeDrone) => agente.scene.effects.includes(`drone:${t}`)

export function usosDoDrone(agente: Agente, item: Item): UsoDoItem[] {
  if (!ehDrone(item)) return []
  const doItem = tiposDoDrone(item)
  // O versátil junta tipos, e o nome pode não dizer todos.
  const tipos = doItem.length && !(temMod(item, 'as09-drone-versatil') && doItem.length < 2) ? doItem : TIPOS_DE_DRONE
  return tipos.flatMap((t): UsoDoItem[] => {
    const { nome } = TIPOS[t]
    if (!ligado(agente, t)) {
      const falta = t === 'utilitario' && !periciaDoUtilitario(agente)
      return [{ id: `ligar-${t}`, rotulo: `Ligar: ${nome}`, dica: falta ? 'Escreva a perícia no nome do item, como em "Drone utilitário (Crime)"' : 'Ajuda você até o fim da cena', cena: `drone:${t}` }]
    }
    const mais = temMod(item, TIPOS[t].mod)
    switch (t) {
      case 'espiao':
        return [{ id: t, rotulo: 'Captação', custo: mais ? 1 : 2, dica: 'Até o fim da cena: visão térmica, sem camuflagem, e Investigação para ouvir ondas de rádio (DT 20)' }]
      case 'hacker':
        return [
          { id: t, rotulo: 'Acelerar', custo: 2, dica: 'Hackeie com uma ação completa, sem penalidade. Se falhar, pode tentar mais uma vez' },
          { id: 'ocultar', rotulo: 'Ocultar', custo: 3, dica: 'Falhou por 5 ou mais: você não é rastreado' },
        ]
      case 'atirador':
        return [{ id: t, rotulo: `Atirar: +${mais ? '5d8' : '2d8'}`, custo: 2, dados: mais ? '5d8' : '2d8', dica: 'Balístico, no dano que você acabou de causar' }]
      case 'inteligente':
        return [{ id: t, rotulo: 'Fonte de dados', custo: 2, da: 'leitura', dados: '1', dica: mais ? 'Vale até o fim da missão' : 'Vale até o fim da cena' }]
      case 'medico':
        return [
          { id: t, rotulo: 'Curar 2d10', custo: 2, dados: '2d10', da: 'pv', outra: true, dica: 'Em você ou em alguém ao lado' },
          ...(mais ? [{ id: 'cirurgia', rotulo: 'Curar 4d10', custo: 4, dados: '4d10', da: 'pv' as const, outra: true, dica: 'Ou, no lugar da cura, tire uma condição que não seja morrendo' }] : []),
        ]
      case 'protetor':
        return mais ? [{ id: t, rotulo: 'Segurar 5 de dano', custo: 2, dica: 'Desconte 5 do dano que você acabou de sofrer' }] : []
      default:
        return []
    }
  })
}

/** Rolar de novo com o drone ligado: protetor, utilitário e hacker com Codificador. */
export function deNovoDoDrone(agente: Agente, pericia: string): DeNovo[] {
  const r: DeNovo[] = []
  if (ligado(agente, 'protetor') && ['fortitude', 'reflexos', 'vontade'].includes(pericia)) r.push({ nome: 'Drone protetor', custo: 2, rotulo: 'rolar de novo' })
  if (ligado(agente, 'utilitario') && pericia === periciaDoUtilitario(agente)) r.push({ nome: 'Drone utilitário', custo: melhorado(agente, 'utilitario') ? 1 : 2, rotulo: 'rolar de novo' })
  if (ligado(agente, 'hacker') && pericia === 'tecnologia' && melhorado(agente, 'hacker')) r.push({ nome: 'Drone hacker', custo: 2, rotulo: 'rolar de novo' })
  return r
}
