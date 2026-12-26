// Ações da ficha aberta: juntam os dados do agente, rolam e registram no log; rituais e habilidades gastam PE.

import type { Ataque, Habilidade, Ritual } from './esquema'
import { ErroExpressao, rolarAtaque, rolarExpressao, rolarTeste, type Dado } from './dados'
import { confirmar } from './dialogos.svelte'
import { avisar, ficha, registrarRolagem } from './estado.svelte'
import { contaDoGasto, custoDaHabilidade, custoDoRitual, recursoDoGasto, type FormaRitual } from './gasto'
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

export const NOMES_FORMAS: Record<FormaRitual, string> = {
  normal: 'Normal',
  discente: 'Discente',
  verdadeiro: 'Verdadeiro',
}

/** Rola os dados do ritual. Devolve false se a expressão for inválida. */
function rolarRitual(ritual: Ritual, forma: FormaRitual, rotulo: string): boolean {
  try {
    const r = rolarExpressao(ritual.forms[forma])
    registrarRolagem({
      kind: 'ritual',
      label: ficha.modoTeste ? `${rotulo} · teste` : rotulo,
      detail: r.detalhe,
      dice: converter(r.dados),
      modifier: r.modificador,
      total: r.total,
      attack: null,
      damage: r.total,
      critical: false,
    })
    return true
  } catch (e) {
    erro(e, rotulo)
    return false
  }
}

/**
 * Tira o custo do PE (ou PD) da ficha aberta e avisa, com "Desfazer". Sem o bastante, pergunta antes.
 * `antes` roda logo antes de gastar; se devolver false, nada é gasto.
 */
async function gastar(nome: string, custo: number, { antes, conferirLimite }: { antes?: () => boolean; conferirLimite: boolean }) {
  const id = ficha.agente?.id
  if (!ficha.agente) return
  const { chave, sigla } = recursoDoGasto(ficha.agente)
  const semGastar = ficha.modoTeste || ficha.somenteLeitura
  const tem = Math.max(0, ficha.agente.resources[chave].current)
  if (!semGastar && custo > tem) {
    const usar = await confirmar(`${nome} custa ${custo} ${sigla} e você tem ${tem}. Usando assim mesmo, você fica com 0.`, {
      titulo: `${sigla} insuficiente`,
      botao: 'Usar assim mesmo',
    })
    // Enquanto a pergunta estava aberta, a ficha pode ter sido trocada ou atualizada.
    if (!usar || ficha.agente?.id !== id) return
  }
  if (antes && !antes()) return
  if (semGastar) {
    const motivo = ficha.modoTeste ? 'Modo teste' : 'Somente leitura'
    avisar({ tipo: 'info', titulo: nome, texto: `${motivo}: nenhum ${sigla} foi gasto (custa ${custo}).` })
    return
  }
  if (!custo) {
    if (!antes) avisar({ tipo: 'info', titulo: nome, texto: `Usado sem gastar ${sigla}.` })
    return
  }
  const recurso = ficha.agente.resources[chave]
  const { gasto, resta } = contaDoGasto(recurso.current, custo)
  recurso.current = resta
  const limite = ficha.calc?.limitePe ?? 0
  const passou = conferirLimite && custo > limite ? ` Passa do seu limite de ${limite} ${sigla} por turno.` : ''
  avisar({
    tipo: 'info',
    titulo: `−${gasto} ${sigla}, ficou com ${resta}`,
    texto: `${nome}.${passou}`,
    acao: {
      nome: 'Desfazer',
      fazer: () => {
        if (ficha.agente?.id === id) ficha.agente!.resources[chave].current += gasto
        else avisar({ tipo: 'erro', titulo: 'Não foi desfeito', texto: `A ficha não está mais aberta. Abra e some ${gasto} ${sigla}.` })
      },
    },
  })
}

/** Conjura: gasta o PE da forma e, se ela tiver dados, rola. */
export function usarRitual(ritual: Ritual, forma: FormaRitual) {
  const nome = `${ritual.name || 'Ritual'} (${NOMES_FORMAS[forma]})`
  const antes = ritual.forms[forma].trim() ? () => rolarRitual(ritual, forma, nome) : undefined
  return gastar(nome, custoDoRitual(ritual, forma), { antes, conferirLimite: true })
}

/** `custo` maior que o da habilidade: quem gasta mais para ter um efeito maior. */
export function usarHabilidade(h: Habilidade, custo = custoDaHabilidade(h)) {
  // O custo mínimo de uma habilidade sempre pode ser pago, mesmo acima do limite por turno.
  return gastar(h.title || 'Habilidade', custo, { conferirLimite: custo > custoDaHabilidade(h) })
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
