// Itens que se escolhem na hora de rolar: Munição Jurada, Projétil de Lodo, Espelho Refletor... (puro, testado).
// Aparecem com as habilidades (`opcoesDeRolagem.ts`). Livro de Regras, p. 63 e 148 a 150; Sobrevivendo ao Horror,
// p. 58 e 59; Arquivos Secretos 1, p. 55.

import type { ArmaDoAtaque } from './efeitoRolagem'
import type { Agente, Ataque, Item } from './esquema'
import type { OpcaoDeRolagem } from './opcoesDeRolagem'
import type { Atributo } from './regras'

interface Contexto {
  agente: Agente
  item: Item
  pericia: string
  atributo: Atributo
  ataque: Ataque | null
  arma: ArmaDoAtaque | null
}
type Parcial = Pick<OpcaoDeRolagem, 'id' | 'rotulo' | 'dica' | 'efeito'> & Partial<OpcaoDeRolagem>

const deTiro = (c: Contexto) => !!c.ataque && (c.arma!.tipo === 'Arma de Fogo' || c.arma!.tipo === 'Disparo')
const lodo = (c: Contexto): Parcial[] =>
  c.ataque && c.arma!.tipo === 'Arma de Fogo' ? [{ id: 'lodo', rotulo: 'Dano de Morte', dica: 'A arma se desfaz no fim da cena, se não for amaldiçoada.', efeito: { tipo: 'Morte' }, exclusivo: 'municao' }] : []

/** O ataque é feito com este item. */
const comEle = (c: Contexto) => !!c.ataque && (c.ataque.itemId === c.item.id || (!c.ataque.itemId && c.ataque.name === c.item.name))
const mirando = (c: Contexto): Parcial[] => (comEle(c) && c.agente.skills.pontaria.training >= 10 ? [{ id: `mira-${c.item.id}`, rotulo: 'Mirando: +5 na margem', dica: 'Depois de gastar a ação para mirar.', efeito: { margem: 5 } }] : [])

const ITENS: Record<string, (c: Contexto) => Parcial[]> = {
  'municao-jurada': (c) =>
    deTiro(c)
      ? [
          { id: 'jurada', rotulo: 'No alvo jurado: +10 e +6d12', dica: 'A munição serve a um alvo só. A margem dobra.', efeito: { teste: 10, margem: 21 - c.ataque!.critMargin, danoExtra: { dados: '6d12', tipo: 'Conhecimento' } }, exclusivo: 'municao' },
          { id: 'jurada-outro', rotulo: 'Em outro: −2', dica: 'Enquanto o alvo jurado existir, você ataca mal os outros.', efeito: { teste: -2 }, exclusivo: 'municao' },
        ]
      : [],
  'projetil-de-lodo-curto': lodo,
  'projetil-de-lodo-longo': lodo,
  'as01-combustivel-de-sangue': (c) => (c.ataque ? [{ id: 'combustivel', rotulo: 'Dano de Sangue, dado maior', dica: 'Só na arma que usa combustível, enquanto ele durar.', efeito: { tipo: 'Sangue', passos: 1 } }] : []),
  soqueira: (c) => (c.arma?.semArma ? [{ id: 'soqueira', rotulo: '+1 de dano', dica: 'Golpes sem arma com ela na mão. O dano vira letal.', efeito: { dano: 1 } }] : []),
  'punhos-enraivecidos': (c) => (c.arma?.semArma ? [{ id: 'punhos', rotulo: '1d8 de Sangue', dica: 'Golpes sem arma com eles vestidos. Os golpes a mais ficam no Inventário.', efeito: { dadoMinimo: '1d8', tipo: 'Sangue' } }] : []),
  'instantaneo-mortal': (c) => (c.pericia === 'investigacao' ? [{ id: 'instantaneo', rotulo: '+1d20', dica: 'Para achar pistas com a foto do lugar.', efeito: { dados: 1 }, custo: 1 }] : []),
  'espelho-refletor': (c) => (c.pericia === 'percepcao' ? [{ id: 'espelho', rotulo: '+1d20', dica: 'Olhando pelo espelho.', efeito: { dados: 1 } }] : []),
  'as02-sniper-fantasma': mirando,
  'as09-rifle-de-atirador-designado': (c) => [...mirando(c), ...(comEle(c) ? [{ id: 'dmr-longe', rotulo: 'Dobro do alcance: −5', dica: 'No lugar de um dado a menos.', efeito: { teste: -5 } }] : [])],
  'as09-espingarda-serrada': (c) => (comEle(c) ? [{ id: 'serrada-longe', rotulo: 'Alcance médio: metade do dano', dica: 'Em alcance médio ou maior.', efeito: { metade: true } }] : []),
  'as09-machado-tatico': (c) => (comEle(c) ? [{ id: 'machado-contra', rotulo: 'Contra-ataque: +2', dica: 'Só ao contra-atacar.', efeito: { teste: 2 } }] : []),
  'as02-punhal-x': (c) => (comEle(c) ? [{ id: 'punhal-x', rotulo: 'Alvo desprevenido: +5', dica: 'Se acertar, cega por uma rodada: o botão está no Inventário.', efeito: { teste: 5 }, custo: 2 }] : []),
  'tablet-do-saber-custoso': (c) => {
    const san = Math.max(0, c.agente.attributes[c.atributo])
    return c.ataque || c.agente.skills[c.pericia].training ? [] : [{ id: 'tablet', rotulo: `Como treinado: +5${san ? `, −${san} de Sanidade` : ''}`, dica: 'Um teste só, numa perícia em que você não é treinado.', efeito: { teste: 5 }, san }]
  },
}
export const ITENS_NA_ROLAGEM = Object.keys(ITENS)

export function opcoesDosItens(c: Omit<Contexto, 'item'>): OpcaoDeRolagem[] {
  const vistos = new Set<string>()
  return c.agente.inventory.items.flatMap((item) => {
    if (!Object.hasOwn(ITENS, item.catalogId)) return []
    return ITENS[item.catalogId]({ ...c, item })
      .filter((o) => !vistos.has(o.id) && vistos.add(o.id))
      .map((o) => ({ grupo: item.name || 'Item', custo: 0, texto: `${item.name}: ${o.rotulo}`, ...o }))
  })
}
