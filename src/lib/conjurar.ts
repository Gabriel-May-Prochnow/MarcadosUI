// Quanto custa e o que muda ao conjurar um ritual com os poderes da ficha (puro, testado).
// Os que valem sempre (Mestre em Elemento, Ritual Potente...) estão em `habilidadesAutomaticas.ts`; aqui ficam
// os escolhidos na hora. Quem gasta é `usarRitual`, em `rolagens.ts`. Livro de Regras, p. 33 a 35;
// catalisadores e Parareligiosidade, Sobrevivendo ao Horror, p. 27 e 44.

import { totalDePontos } from './pontosTemporarios'
import { semAcento } from './agentes'
import { achar } from './efeitoRolagem'
import type { Agente, Item, Ritual } from './esquema'
import { custoDaHabilidade, custoDoRitual, recursoDoGasto, type FormaRitual } from './gasto'
import { efeitosNoRitual } from './habilidadesAutomaticas'
import { vidaDoRitual } from './vidaTemporaria'

export interface OpcaoDoRitual {
  id: string
  /** Habilidade que dá a opção, como em `nomeDaHabilidade`; '' = um item. */
  habilidade: string
  nome: string
  rotulo: string
  dica: string
  /** PE a mais. */
  custo: number
  texto: string
  /** Dados a mais iguais aos do ritual. */
  maisDados?: number
  /** Soma à DT de quem resiste. */
  dt?: number
  /** Um dado somado aos do ritual ou à DT (Catalisador Sofisticado). */
  dado?: 'dados' | 'dt'
  /** O ritual fica guardado no item, sem acontecer. */
  guarda?: boolean
  /** Item gasto ao usar. */
  item?: string
  /** Só uma destas por ritual (duas, nos catalisadores, com Domínio Esotérico). */
  exclusivo?: string
}

const OPCOES: OpcaoDoRitual[] = [
  { id: 'ampliar', habilidade: 'ampliar ritual', nome: 'Ampliar Ritual', rotulo: 'Ampliar', dica: 'Alcance um passo maior ou área em dobro.', custo: 2, texto: 'Ampliar Ritual: alcance um passo maior ou área em dobro' },
  { id: 'acelerar', habilidade: 'acelerar ritual', nome: 'Acelerar Ritual', rotulo: 'Ação livre', dica: 'Uma vez por rodada.', custo: 4, texto: 'Acelerar Ritual: ação livre' },
  { id: 'camuflar', habilidade: 'camuflar ocultismo', nome: 'Camuflar Ocultismo', rotulo: 'Escondido', dica: 'Sem gestos nem componentes à vista.', custo: 2, texto: 'Camuflar Ocultismo: sem sinais à vista' },
  { id: 'discreto', habilidade: 'poker face', nome: 'Poker Face', rotulo: 'Discreto', dica: 'Não conta como ação chamativa.', custo: 1, texto: 'Poker Face: não é ação chamativa' },
  { id: 'macula', habilidade: 'macula ritualistica', nome: 'Mácula Ritualística', rotulo: 'Sem gastar', dica: 'Só no ritual que a entidade deu a você, uma vez por cena. O que passar do custo básico ainda é pago.', custo: -1, texto: 'Mácula Ritualística: sem o custo básico' },
  { id: 'vida', habilidade: 'poder do flagelo', nome: 'Poder do Flagelo', rotulo: 'Pagar com Vida', dica: '2 de Vida por PE, que só voltam com descanso.', custo: 0, texto: 'Poder do Flagelo' },
  { id: 'vida-falta', habilidade: 'poder do flagelo', nome: 'Poder do Flagelo', rotulo: 'Vida só no que faltar', dica: '2 de Vida por PE, que só voltam com descanso.', custo: 0, texto: 'Poder do Flagelo' },
]
/** Flagelo Bem Aproveitado (Arquivos Secretos 3, p. 108) corta pela metade. */
const vidaPorPe = (agente: Agente) => (achar(agente, 'flagelo bem aproveitado') ? 1 : 2)
const EXCLUSIVAS = ['vida', 'vida-falta']

/** O que cada catalisador ritualístico faz. */
const CATALISADORES: { tipo: string; rotulo: string; dica: string; vale?: (r: Ritual) => boolean; maisDados?: number; dt?: number }[] = [
  { tipo: 'ampliador', rotulo: 'Ampliador', dica: 'Alcance um passo maior ou área em dobro.' },
  { tipo: 'perturbador', rotulo: 'Perturbador', dica: '+2 na DT para resistir.', dt: 2, vale: (r) => !!r.resistance.trim() },
  { tipo: 'potencializador', rotulo: 'Potencializador', dica: 'Mais um dado de dano.', maisDados: 1, vale: (r) => Object.values(r.forms).some((f) => /d\d/i.test(f)) },
  { tipo: 'prolongador', rotulo: 'Prolongador', dica: 'Duração em dobro.', vale: (r) => !/instant|sustent/.test(semAcento(r.duration)) },
]
const tipoDoCatalisador = (i: Item) => (/catalisador/.test(semAcento(`${i.catalogId} ${i.name}`)) ? CATALISADORES.find((c) => semAcento(`${i.catalogId} ${i.name}`).includes(c.tipo)) : undefined)

/** As opções da ficha; com o ritual, só as que mudam algo nele. */
export function opcoesDoRitual(agente: Agente, ritual?: Ritual): OpcaoDoRitual[] {
  let lista = OPCOES.filter((o) => achar(agente, o.habilidade)).map((o) => (o.habilidade === 'poder do flagelo' ? { ...o, dica: o.dica.replace('2 de Vida', `${vidaPorPe(agente)} de Vida`) } : o))
  if (ritual && ritual.circle !== 1) lista = lista.filter((o) => o.id !== 'macula')
  // Ritual de Medo não leva componentes, e nada o fortalece no lugar deles.
  if (ritual && semAcento(ritual.element).trim() === 'medo') return lista
  const servem = CATALISADORES.filter((c) => !ritual || !c.vale || c.vale(ritual))
  const fe = achar(agente, 'parareligiosidade')
  const vistos = new Set<string>()
  const itens = agente.inventory.items.flatMap((i): OpcaoDoRitual[] => {
    const c = i.qty > 0 ? tipoDoCatalisador(i) : undefined
    if (!c || !servem.includes(c) || vistos.has(c.tipo)) return []
    vistos.add(c.tipo)
    return [{ id: `catalisador-${c.tipo}`, habilidade: '', nome: 'Catalisador', rotulo: c.rotulo, dica: `${c.dica} É gasto.`, custo: 0, texto: `Catalisador ${c.tipo}: ${c.dica.replace(/\.$/, '').toLowerCase()}`, maisDados: c.maisDados, dt: c.dt, item: i.id, exclusivo: 'catalisador' }]
  })
  const daFe = fe
    ? servem.map((c): OpcaoDoRitual => ({ id: `fe-${c.tipo}`, habilidade: 'parareligiosidade', nome: 'Parareligiosidade', rotulo: c.rotulo, dica: c.dica, custo: custoDaHabilidade(fe) || 2, texto: `Parareligiosidade: ${c.dica.replace(/\.$/, '').toLowerCase()}`, maisDados: c.maisDados, dt: c.dt, exclusivo: 'fe' }))
    : []
  return [...lista, ...daFe, ...itens, ...dosItens(agente, ritual)]
}

export const SOFISTICADO = 'item:sofisticado'
export const NA_ANTENA = "N'A Antena"
/** Catalisador Sofisticado: três dados por cena, um por vez. A Antena: guarda um ritual por vez. */
function dosItens(agente: Agente, ritual?: Ritual): OpcaoDoRitual[] {
  const em = (id: string) => agente.inventory.items.find((i) => i.catalogId === id && i.equipped)
  const r: OpcaoDoRitual[] = []
  const restam = 3 - agente.scene.effects.filter((x) => x === SOFISTICADO).length
  if (restam > 0 && agente.inventory.items.some((i) => i.catalogId === 'as02-catalisador-sofisticado-e-horrorizado')) {
    const base = { habilidade: '', nome: 'Catalisador Sofisticado', custo: 0, dica: `Não é gasto. ${restam === 1 ? 'Resta 1 dado' : `Restam ${restam} dados`} nesta cena.`, exclusivo: 'sofisticado' }
    if (!ritual || Object.values(ritual.forms).some((f) => /d\d/i.test(f))) r.push({ ...base, id: 'sofisticado-dados', rotulo: '+1d6 nos dados', texto: 'Catalisador Sofisticado: +1d6', dado: 'dados' })
    if (!ritual || ritual.resistance.trim()) r.push({ ...base, id: 'sofisticado-dt', rotulo: '+1d6 na DT', texto: 'Catalisador Sofisticado: +1d6 na DT', dado: 'dt' })
  }
  if (em('as02-a-antena') && !agente.rituals.prepared.some((p) => p.note.startsWith(NA_ANTENA))) r.push({ id: 'antena', habilidade: '', nome: 'A Antena', rotulo: "Guardar n'A Antena", dica: 'O ritual não acontece agora: solte depois, com uma ação padrão, sem gastar PE.', custo: 0, texto: 'Guardado na Antena', guarda: true })
  return r
}

/** Quantas do mesmo grupo cabem: Domínio Esotérico junta dois catalisadores; Especialista Esotérico, três. */
const cabem = (agente: Agente, grupo: string) => (grupo !== 'catalisador' ? 1 : achar(agente, 'especialista esoterico') ? 3 : achar(agente, 'dominio esoterico') ? 2 : 1)

export function alternarOpcaoDoRitual(marcadas: string[], id: string, agente?: Agente): string[] {
  if (marcadas.includes(id)) return marcadas.filter((x) => x !== id)
  const grupoDe = (x: string) => (EXCLUSIVAS.includes(x) ? 'vida' : x.startsWith('sofisticado-') ? 'sofisticado' : (/^(fe|catalisador)-/.exec(x)?.[1] ?? x))
  const grupo = grupoDe(id)
  const doGrupo = marcadas.filter((x) => grupoDe(x) === grupo)
  const saem = doGrupo.slice(0, Math.max(0, doGrupo.length + 1 - (agente ? cabem(agente, grupo) : 1)))
  return [...marcadas.filter((x) => !saem.includes(x)), id]
}

/** "3d8+3" com mais dois dados: "5d8+3". */
export const comMaisDados = (expressao: string, quantos: number) => (quantos ? expressao.replace(/(\d*)d(\d+)/i, (_, n, lados) => `${Number(n || 1) + quantos}d${lados}`) : expressao)

export interface ContaDoRitual {
  /** O custo em PE, que também entra na DT do teste de Ocultismo. */
  custo: number
  /** Quanto dele sai do PE e quanto da Vida. */
  pe: number
  pv: number
  /** Soma aos dados do ritual. */
  dano: number
  /** Dados a mais iguais aos do ritual. */
  maisDados: number
  /** Dado somado aos do ritual ou à DT, só nesta conjuração. */
  dado: 'dados' | 'dt' | null
  /** Fica guardado no item. */
  guarda: boolean
  /** Soma à DT de quem resiste. */
  dt: number
  /** Soma ao limite de PE por turno, só para rituais. */
  limite: number
  textos: string[]
  /** Itens gastos: os catalisadores. */
  itens: string[]
  /** Quanto da DT só esta conjuração tem, além do que vale sempre. */
  dtAMais: number
  /** O que já veio somado: "Mestre em Elemento: −1 PE". */
  automaticos: string[]
}

export function contaDoRitual(agente: Agente, ritual: Ritual, forma: FormaRitual, opcoes: string[] = []): ContaDoRitual {
  const grupos: Record<string, number> = {}
  const usadas = opcoesDoRitual(agente, ritual).filter((o) => opcoes.includes(o.id) && (!o.exclusivo || (grupos[o.exclusivo] = (grupos[o.exclusivo] ?? 0) + 1) <= cabem(agente, o.exclusivo)))
  const dtAMais = usadas.reduce((t, o) => t + (o.dt ?? 0), 0)
  const auto = efeitosNoRitual(agente, ritual)
  const vida = vidaDoRitual(ritual, forma)
  const custo = Math.max(0, Math.max(0, custoDoRitual(ritual, forma) + auto.custo) + usadas.reduce((t, o) => t + o.custo, 0))
  const tem = Math.max(0, agente.resources[recursoDoGasto(agente).chave].current) + totalDePontos(agente.scene)
  const comVida = usadas.some((o) => o.id === 'vida') ? custo : usadas.some((o) => o.id === 'vida-falta') ? Math.max(0, custo - tem) : 0
  return {
    custo,
    // O ritual dado por Canalizar o Medo já vem com a forma básica paga.
    pe: Math.max(0, custo - comVida - (ritual.temporary === 'once' ? custoDoRitual(ritual, 'normal') : 0)),
    pv: comVida * vidaPorPe(agente),
    // Dados que viram vida temporária não são dano.
    dano: vida && !vida.porSer ? 0 : auto.dano,
    maisDados: vida && !vida.porSer ? usadas.reduce((t, o) => t + (o.maisDados ?? 0), 0) : auto.maisDados + usadas.reduce((t, o) => t + (o.maisDados ?? 0), 0),
    dado: usadas.find((o) => o.dado)?.dado ?? null,
    guarda: usadas.some((o) => o.guarda),
    dt: auto.dt + dtAMais,
    dtAMais,
    itens: usadas.flatMap((o) => o.item ?? []),
    limite: auto.limite,
    textos: usadas.filter((o) => !EXCLUSIVAS.includes(o.id) || comVida).map((o) => o.texto),
    automaticos: auto.textos,
  }
}
