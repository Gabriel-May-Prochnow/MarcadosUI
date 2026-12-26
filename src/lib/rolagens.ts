// Ações da ficha aberta: juntam os dados do agente, rolam e registram no log; rituais e habilidades gastam PE.

import type { Ataque, Habilidade, Ritual } from './esquema'
import { ErroExpressao, rolarAtaque, rolarExpressao, rolarTeste, type Dado } from './dados'
import { confirmar } from './dialogos.svelte'
import { avisar, ficha, registrarRolagem, type Aviso } from './estado.svelte'
import { contaDoGasto, custoDaHabilidade, custoDoParanormal, custoDoRitual, dtParaConjurar, recursoDoGasto, type CustoDoParanormal, type FormaRitual } from './gasto'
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

const comTeste = (rotulo: string) => (ficha.modoTeste ? `${rotulo} · teste` : rotulo)

/** Rola os dados do ritual, se a forma tiver. */
function rolarRitual(ritual: Ritual, forma: FormaRitual, rotulo: string) {
  if (!ritual.forms[forma].trim()) return
  const r = rolarExpressao(ritual.forms[forma])
  registrarRolagem({
    kind: 'ritual',
    label: comTeste(rotulo),
    detail: r.detalhe,
    dice: converter(r.dados),
    modifier: r.modificador,
    total: r.total,
    attack: null,
    damage: r.total,
    critical: false,
  })
}

/** O que saiu da ficha, com um texto para o aviso e como devolver. */
interface Saida {
  texto: string
  /** Null: nada saiu. */
  devolver: (() => void) | null
}

const ehDaFicha = (id: string) => ficha.agente?.id === id

/**
 * Tira o custo do PE (ou PD) da ficha aberta. Sem o bastante, pergunta antes; null = a pessoa desistiu.
 */
async function pagar(nome: string, custo: number, conferirLimite: boolean): Promise<Saida | null> {
  if (!ficha.agente) return null
  const { id } = ficha.agente
  const { chave, sigla } = recursoDoGasto(ficha.agente)
  if (ficha.modoTeste || ficha.somenteLeitura) {
    return { texto: `${ficha.modoTeste ? 'Modo teste' : 'Somente leitura'}: nenhum ${sigla} foi gasto (custa ${custo}).`, devolver: null }
  }
  const tem = Math.max(0, ficha.agente.resources[chave].current)
  if (custo > tem) {
    const usar = await confirmar(`${nome} custa ${custo} ${sigla} e você tem ${tem}. Usando assim mesmo, você fica com 0.`, {
      titulo: `${sigla} insuficiente`,
      botao: 'Usar assim mesmo',
    })
    // Enquanto a pergunta estava aberta, a ficha pode ter sido trocada ou atualizada.
    if (!usar || !ehDaFicha(id)) return null
  }
  if (!custo) return { texto: `Usado sem gastar ${sigla}.`, devolver: null }
  const recurso = ficha.agente.resources[chave]
  const { gasto, resta } = contaDoGasto(recurso.current, custo)
  recurso.current = resta
  const limite = ficha.calc?.limitePe ?? 0
  const passou = conferirLimite && custo > limite ? ` Passa do seu limite de ${limite} ${sigla} por turno.` : ''
  return { texto: `−${gasto} ${sigla}, ficou com ${resta}.${passou}`, devolver: () => (ficha.agente!.resources[chave].current += gasto) }
}

/** Tira Sanidade da ficha aberta; a perda permanente sai também do máximo. */
function perderSanidade({ sanidade, permanente }: CustoDoParanormal): Saida {
  const agente = ficha.agente!
  if (!sanidade && !permanente) return { texto: '', devolver: null }
  const quanto = `${sanidade} de Sanidade${permanente ? ` e ${permanente} do máximo para sempre` : ''}`
  if (ficha.modoTeste || ficha.somenteLeitura) return { texto: `Perderia ${quanto}.`, devolver: null }
  if (agente.optionalRules.determination) return { texto: `Pela regra comum, perderia ${quanto}. Com Determinação, combine com o mestre.`, devolver: null }
  const { san } = agente.resources
  const [antes, maximoAntes] = [san.current, san.maxOverride]
  agente.sanityLost += permanente
  if (maximoAntes !== null) san.maxOverride = Math.max(0, maximoAntes - permanente)
  san.current = Math.min(contaDoGasto(antes, sanidade).resta, ficha.calc!.san.max)
  const saiu = antes - san.current
  const saiuDoMaximo = maximoAntes === null ? 0 : maximoAntes - san.maxOverride!
  return {
    texto: `−${sanidade} de Sanidade, ficou com ${san.current}.${permanente ? ` O máximo caiu ${permanente} para sempre.` : ''}`,
    devolver: () => {
      const a = ficha.agente!
      a.sanityLost = Math.max(0, a.sanityLost - permanente)
      if (a.resources.san.maxOverride !== null) a.resources.san.maxOverride += saiuDoMaximo
      a.resources.san.current += saiu
    },
  }
}

/** Texto do aviso e o botão que devolve tudo o que saiu. */
function avisoDe(id: string, saidas: Saida[]): Pick<Aviso, 'texto' | 'acao'> {
  const texto = saidas.map((s) => s.texto).filter(Boolean).join(' ')
  const devolver = saidas.flatMap((s) => s.devolver ?? [])
  if (!devolver.length) return { texto }
  return {
    texto,
    acao: {
      nome: 'Desfazer',
      fazer: () => {
        if (ehDaFicha(id)) devolver.forEach((d) => d())
        else avisar({ tipo: 'erro', titulo: 'Não foi desfeito', texto: `A ficha não está mais aberta. Abra e acerte à mão: ${texto}` })
      },
    },
  }
}

/** O teste de Ocultismo ao conjurar vale por escolha da ficha ou porque o mestre exige na campanha. */
export const fazTesteAoConjurar = () => ficha.testeExigido || !!ficha.agente?.optionalRules.ritualTest

/** Conjura: gasta o PE da forma, faz o teste de Ocultismo (se a ficha ou a campanha usam) e rola os dados dela. */
export async function usarRitual(ritual: Ritual, forma: FormaRitual) {
  const nome = `${ritual.name || 'Ritual'} (${NOMES_FORMAS[forma]})`
  try {
    // Dados escritos errado aparecem antes de gastar.
    if (ritual.forms[forma].trim()) rolarExpressao(ritual.forms[forma])
  } catch (e) {
    return erro(e, nome)
  }
  const custo = custoDoRitual(ritual, forma)
  const pago = await pagar(nome, custo, true)
  const id = ficha.agente?.id
  if (!pago || !id) return
  const pericia = ficha.calc?.pericias.ocultismo
  const dt = dtParaConjurar(ritual, custo)
  if (!fazTesteAoConjurar() || !pericia) {
    rolarRitual(ritual, forma, nome)
    avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, [pago]) })
    return
  }
  if (dt === null) {
    // Rituais de Medo não têm teste: a perda é certa.
    rolarRitual(ritual, forma, nome)
    avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, [pago, perderSanidade(custoDoParanormal(ritual, forma, custo, 0))]) }, 10_000)
    return
  }
  const r = rolarTeste(pericia.valorAtributo, pericia.bonus)
  const preco = custoDoParanormal(ritual, forma, custo, r.total)
  registrarRolagem(
    {
      kind: 'skill',
      label: comTeste(`Ocultismo, DT ${dt}: ${preco.passou ? 'passou' : 'falhou'}`),
      detail: r.detalhe,
      dice: converter(r.dados),
      modifier: r.bonus,
      total: r.total,
      attack: null,
      damage: null,
      critical: r.natural === 20,
    },
    // A Sanidade só sai quando os dados param, para não contar o resultado antes deles.
    () => {
      if (!ehDaFicha(id)) return { texto: preco.passou ? pago.texto : `A ficha foi fechada antes: tire ${preco.sanidade} de Sanidade à mão${preco.permanente ? ' e 1 do máximo' : ''}.` }
      queueMicrotask(() => rolarRitual(ritual, forma, nome))
      const aviso = avisoDe(id, [pago, perderSanidade(preco)])
      return { ...aviso, texto: `${nome}. ${aviso.texto}` }
    },
  )
}

/** `custo` maior que o da habilidade: quem gasta mais para ter um efeito maior. */
export async function usarHabilidade(h: Habilidade, custo = custoDaHabilidade(h)) {
  const nome = h.title || 'Habilidade'
  // O custo mínimo de uma habilidade sempre pode ser pago, mesmo acima do limite por turno.
  const pago = await pagar(nome, custo, custo > custoDaHabilidade(h))
  if (pago && ficha.agente) avisar({ tipo: 'info', titulo: nome, ...avisoDe(ficha.agente.id, [pago]) })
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
