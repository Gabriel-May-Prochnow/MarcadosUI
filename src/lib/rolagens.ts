// Ações de rolagem da ficha aberta: juntam os dados do agente, rolam e registram no log.

import type { Ataque, Ritual } from './esquema'
import { ErroExpressao, rolarAtaque, rolarExpressao, rolarTeste, type Dado } from './dados'
import { avisar, ficha, registrarRolagem } from './estado.svelte'
import { NOMES_ATRIBUTOS, nomePericia, type Atributo } from './regras'
import type { DadoRolado } from './armazenamento'

const converter = (dados: Dado[]): DadoRolado[] =>
  dados.map((d) => ({ value: d.valor, sides: d.lados, kept: d.mantido }))

function erro(e: unknown, contexto: string) {
  const mensagem = e instanceof ErroExpressao ? e.message : 'Erro inesperado ao rolar.'
  avisar({ tipo: 'erro', titulo: contexto, texto: mensagem })
  if (!(e instanceof ErroExpressao)) console.error(e)
}

export function rolarPericia(chave: string) {
  const p = ficha.calc?.pericias[chave]
  if (!p) return
  const r = rolarTeste(p.valorAtributo, p.bonus)
  registrarRolagem({
    kind: 'skill',
    label: nomePericia(chave),
    detail: r.detalhe,
    dice: converter(r.dados),
    modifier: r.bonus,
    total: r.total,
    attack: null,
    damage: null,
    critical: r.natural === 20,
  })
}

export function rolarAtributo(atributo: Atributo) {
  const agente = ficha.agente
  if (!agente) return
  const r = rolarTeste(agente.attributes[atributo], 0)
  registrarRolagem({
    kind: 'attribute',
    label: NOMES_ATRIBUTOS[atributo],
    detail: r.detalhe,
    dice: converter(r.dados),
    modifier: 0,
    total: r.total,
    attack: null,
    damage: null,
    critical: r.natural === 20,
  })
}

export function rolarAtaqueDaFicha(ataque: Ataque) {
  const agente = ficha.agente
  const pericia = ficha.calc?.pericias[ataque.skill]
  if (!agente || !pericia) return
  try {
    const r = rolarAtaque({
      valorAtributoPericia: pericia.valorAtributo,
      bonusPericia: pericia.bonus,
      ataqueBonus: ataque.attackBonus,
      dano: ataque.damage,
      danoExtra: ataque.extraDamage,
      valorAtributoDano: ataque.damageAttr ? agente.attributes[ataque.damageAttr] : 0,
      margemCritico: ataque.critMargin,
      multiplicadorCritico: ataque.critMult,
      danosAdicionais: ataque.additionalDamage.map((d) => ({ expressao: d.value, multiplica: d.multipliesOnCrit })),
      dadosAtaque: ataque.attackDice,
      tabelaDano: ataque.damageTable,
    })
    const tabela = r.tabela ? ` (1d${r.tabela.lados} = ${r.tabela.valor}: ${r.tabela.dano})` : ''
    registrarRolagem({
      kind: 'attack',
      label: ataque.name || 'Ataque',
      detail: `Ataque ${r.ataque.detalhe} · Dano${tabela} ${r.dano.detalhe}${r.critico ? ' · CRÍTICO' : ''}`,
      dice: converter([...r.ataque.dados, ...r.dano.dados]),
      modifier: r.ataque.bonus,
      total: r.ataque.total,
      attack: r.ataque.total,
      damage: r.dano.total,
      critical: r.critico,
    })
  } catch (e) {
    erro(e, ataque.name || 'Ataque')
  }
}

export type FormaRitual = 'normal' | 'discente' | 'verdadeiro'
export const NOMES_FORMAS: Record<FormaRitual, string> = {
  normal: 'Normal',
  discente: 'Discente',
  verdadeiro: 'Verdadeiro',
}

export function rolarRitual(ritual: Ritual, forma: FormaRitual) {
  const expressao = ritual.forms[forma]
  const rotulo = `${ritual.name || 'Ritual'} (${NOMES_FORMAS[forma]})`
  try {
    const r = rolarExpressao(expressao)
    registrarRolagem({
      kind: 'ritual',
      label: rotulo,
      detail: r.detalhe,
      dice: converter(r.dados),
      modifier: r.modificador,
      total: r.total,
      attack: null,
      damage: r.total,
      critical: false,
    })
  } catch (e) {
    erro(e, rotulo)
  }
}

/** Rolagem livre por expressão. Devolve false se a expressão for inválida. */
export function rolarLivre(expressao: string): boolean {
  try {
    const r = rolarExpressao(expressao)
    registrarRolagem({
      kind: 'free',
      label: expressao.replace(/\s+/g, ''),
      detail: r.detalhe,
      dice: converter(r.dados),
      modifier: r.modificador,
      total: r.total,
      attack: null,
      damage: null,
      critical: false,
    })
    return true
  } catch (e) {
    erro(e, 'Rolagem livre')
    return false
  }
}
