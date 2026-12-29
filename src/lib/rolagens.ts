// Ações da ficha aberta: juntam os dados do agente, rolam e registram no log; rituais, habilidades e
// itens gastam PE; interlúdio e munição mudam o que está guardado. Todo gasto tem "Desfazer".

import type { Agente, Ataque, ChaveRecurso, Habilidade, Item, Ritual } from './esquema'
import { ErroExpressao, rolarAtaque, rolarExpressao, rolarTeste, type Dado, type ResultadoAtaque, type ResultadoTeste } from './dados'
import { confirmar } from './dialogos.svelte'
import { avisar, ficha, registrarRolagem, type Aviso } from './estado.svelte'
import { contaDoGasto, custoDaHabilidade, custoDoParanormal, dtParaConjurar, recursoDoGasto, type AcaoDoItem, type CustoDoParanormal, type FormaRitual } from './gasto'
import { NOMES_ATRIBUTOS, nomePericia, type Atributo } from './regras'
import { comEfeitos, nomeDaHabilidade, somarDano, type Efeito } from './efeitoRolagem'
import { efeitosNoAtaque, nomeBonito } from './habilidadesAutomaticas'
import type { BotaoDaHabilidade } from './acoesDeHabilidade'
import { contaDoRitual } from './conjurar'
import { contaDoUso, type ContaDoUso, type Uso } from './habilidadesClasse'
import type { DadoRolado, Rolagem } from './armazenamento'
import { calcular } from './calculos'
import { escreverTipos } from './mesa/acerto'
import { BONUS_GUARDADOS, bonusDe, bonusValeEm, ganhosDoInterludio, limiteDoBonus, recuperar, type ChaveBonus, type Interludio } from './interludio'
import { gastarUma, textoRestante } from './municao'

const converter = (dados: Dado[]): DadoRolado[] =>
  dados.map((d) => ({ value: d.valor, sides: d.lados, kept: d.mantido }))

function erro(e: unknown, contexto: string) {
  const mensagem = e instanceof ErroExpressao ? e.message : 'Erro inesperado ao rolar.'
  avisar({ tipo: 'erro', titulo: contexto, texto: mensagem })
  if (!(e instanceof ErroExpressao)) console.error(e)
}

/** Soma um dado extra ao teste. O detalhe mostra de onde veio e quanto saiu, antes do " = " (o que vem depois não aparece no aviso). */
function somarDado(r: ResultadoTeste, expressao: string, nome: string): { r: ResultadoTeste; saiu: number } {
  const extra = rolarExpressao(expressao)
  const total = r.total + extra.total
  return { r: { ...r, dados: [...r.dados, ...extra.dados], total, detalhe: `${r.detalhe.split(' = ')[0]} + ${nome} ${expressao} [${extra.total}] = ${total}` }, saiu: extra.total }
}

/** Soma o bônus de +1d6 do interlúdio ao teste, se o escolhido vale neste atributo, e o tira da ficha. */
function comBonus(r: ResultadoTeste, atributo: Atributo): { r: ResultadoTeste; saida: Saida | null } {
  const agente = ficha.agente
  const chave = ficha.bonusArmado
  if (!agente || !chave || !bonusValeEm(chave, atributo) || !agente.restBonuses[chave]) return { r, saida: null }
  const nome = bonusDe(chave).nome
  const { r: comDado, saiu } = somarDado(r, '1d6', nome)
  ficha.bonusArmado = null
  let saida: Saida = { texto: `${nome}: +${saiu}. Nada foi gasto.`, devolver: null }
  if (!ficha.modoTeste && !ficha.somenteLeitura) {
    const resta = --agente.restBonuses[chave]
    saida = {
      texto: `${nome}: +${saiu}. ${resta ? `${resta === 1 ? 'Resta' : 'Restam'} ${resta}.` : 'Era o último.'}`,
      devolver: () => ficha.agente!.restBonuses[chave]++,
    }
  }
  return { r: comDado, saida }
}

/** O que o aviso da rolagem diz quando um bônus foi gasto; sem gasto, a rolagem segue como sempre. */
function aoGastarBonus(saida: Saida | null) {
  const id = ficha.agente?.id
  return saida && id ? () => avisoDe(id, [saida]) : undefined
}

export function rolarPericia(chave: string, extra = 0, motivo = '') {
  const p = ficha.calc?.pericias[chave]
  if (!p) return
  const { r, saida } = comBonus(rolarTeste(p.valorAtributo, p.bonus + extra), p.atributo)
  registrarRolagem({
    kind: 'skill',
    label: motivo ? `${motivo}: ${nomePericia(chave)}` : nomePericia(chave),
    detail: r.detalhe,
    dice: converter(r.dados),
    modifier: r.bonus,
    total: r.total,
    attack: null,
    damage: null,
    critical: r.natural === 20,
  }, aoGastarBonus(saida))
}

/** Paga as habilidades de classe escolhidas. Null = a pessoa desistiu. */
async function pagarUso(conta: ContaDoUso): Promise<Saida | null> {
  return pagar(conta.textos.length > 1 ? 'Usar as habilidades' : conta.textos[0].split(':')[0], conta.custo, !conta.noMinimo)
}

/** O aviso começa pelo que foi usado e termina no PE. */
const comTextos = (textos: string[], pago: Saida): Saida => (!textos.length ? pago : { ...pago, texto: `${textos.join('. ')}. ${pago.texto}` })

/** Teste de perícia com habilidades de classe (Perito, Eclético, Estudo Individual...): gasta o PE e rola. */
export async function rolarPericiaCom(chave: string, uso: Uso) {
  if (!ficha.agente) return
  const conta = contaDoUso(ficha.agente, chave, uso)
  if (!conta.textos.length) return rolarPericia(chave)
  const pago = await pagarUso(conta)
  const p = ficha.calc?.pericias[conta.pericia ?? chave]
  const id = ficha.agente?.id
  if (!pago || !p || !id) return
  const atributo = conta.atributo ?? p.atributo
  const somar = (campo: 'teste' | 'dados') => conta.efeitos.reduce((t, e) => t + (e[campo] ?? 0), 0)
  let teste = rolarTeste(ficha.agente!.attributes[atributo] + somar('dados'), p.bonus + conta.bonusTeste + somar('teste'))
  let textos = conta.textos
  if (conta.dado) {
    const { r, saiu } = somarDado(teste, conta.dado, 'Perito')
    teste = r
    textos = textos.map((t) => (t.startsWith('Perito:') ? `Perito (${conta.dado}): +${saiu}` : t))
  }
  const { r, saida } = comBonus(teste, atributo)
  registrarRolagem({
    kind: 'skill',
    label: comTeste(nomePericia(chave)),
    detail: `${r.detalhe} · ${textos.join(' · ')}`,
    dice: converter(r.dados),
    modifier: r.bonus,
    total: r.total,
    attack: null,
    damage: null,
    critical: r.natural === 20,
  }, () => avisoDe(id, [comTextos(textos, pago), ...(saida ? [saida] : [])]))
}

export function rolarAtributo(atributo: Atributo) {
  const agente = ficha.agente
  if (!agente) return
  const { r, saida } = comBonus(rolarTeste(agente.attributes[atributo], 0), atributo)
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
  }, aoGastarBonus(saida))
}

/** O teste e o dano de um ataque, ainda sem os bônus que mudam o teste depois de rolado. */
function rolarOAtaque(agente: Agente, daFicha: Ataque, conta?: ContaDoUso) {
  const { pericias, dados } = calcular(agente)
  const automaticos = efeitosNoAtaque(agente, daFicha)
  const efeitos: Efeito[] = [...automaticos.map((a) => a.efeito), ...(conta?.efeitos ?? [])]
  const ataque = comEfeitos(daFicha, efeitos)
  const { valorAtributo, atributo: daPericia, bonus } = pericias[conta?.pericia ?? ataque.skill]
  const trocado = conta?.pericia ? undefined : (conta?.atributo ?? efeitos.find((e) => e.atributo)?.atributo)
  const atributo = trocado ?? daPericia
  const r = rolarAtaque({
    valorAtributoPericia: trocado ? agente.attributes[trocado] + dados : valorAtributo,
    bonusPericia: bonus + (conta?.bonusTeste ?? 0),
    ataqueBonus: ataque.attackBonus,
    dano: ataque.damage,
    danoExtra: ataque.extraDamage,
    // Bônus fixo: não multiplica no crítico, como o do atributo.
    valorAtributoDano: (ataque.damageAttr ? agente.attributes[ataque.damageAttr] : 0) + (conta?.bonusDano ?? 0) + somarDano(efeitos),
    maximoNoCritico: efeitos.some((e) => e.maximoNoCritico),
    margemCritico: ataque.critMargin,
    multiplicadorCritico: ataque.critMult,
    tipoDano: ataque.damageType,
    danosAdicionais: ataque.additionalDamage.map((d) => ({ expressao: d.value, multiplica: d.multipliesOnCrit, tipo: d.damageType })),
    dadosAtaque: ataque.attackDice,
    tabelaDano: ataque.damageTable,
  })
  return { r, atributo, automaticos: automaticos.map((a) => a.nome) }
}

function doAtaque(ataque: Ataque, r: ResultadoAtaque, automaticos: string[], teste = r.ataque, conta?: ContaDoUso) {
  const textos = [...(conta?.textos ?? []), ...(automaticos.length ? [`Já somado: ${automaticos.join(', ')}`] : [])]
  const tabela = r.tabela ? ` (1d${r.tabela.lados} = ${r.tabela.valor}: ${r.tabela.dano})` : ''
  return {
    kind: 'attack' as const,
    label: ataque.name || 'Ataque',
    // A mesa lê os tipos do fim do detalhe, para descontar as resistências.
    detail: `Ataque ${teste.detalhe} · Dano${tabela} ${r.dano.detalhe}${r.critico ? ' · CRÍTICO' : ''}${textos.map((t) => ` · ${t}`).join('')}${escreverTipos(r.partes)}`,
    dice: converter([...teste.dados, ...r.dano.dados]),
    modifier: teste.bonus,
    total: teste.total,
    attack: teste.total,
    damage: r.dano.total,
    critical: r.critico,
  }
}

/** Rola ataque e dano. `conta` e `pago`: as habilidades de classe usadas nele, já pagas. */
export function rolarAtaqueDaFicha(ataque: Ataque, conta?: ContaDoUso, pago?: Saida) {
  const agente = ficha.agente
  if (!agente) return
  const { id } = agente
  try {
    const { r, atributo, automaticos } = rolarOAtaque(agente, ataque, conta)
    const { r: teste, saida } = comBonus(r.ataque, atributo)
    registrarRolagem(doAtaque(ataque, r, automaticos, teste, conta), pago ? () => avisoDe(id, [pago, ...(saida ? [saida] : [])]) : aoGastarBonus(saida))
  } catch (e) {
    erro(e, ataque.name || 'Ataque')
  }
}

/** Ataque de uma ficha que não está aberta (a barra "Sua vez" da mesa): só rola, e quem chama manda o resultado. */
export function rolarAtaqueDe(agente: Agente, ataque: Ataque): Rolagem | null {
  try {
    const { r, automaticos } = rolarOAtaque(agente, ataque)
    return { ...doAtaque(ataque, r, automaticos), sheetId: agente.id, characterName: agente.info.name || 'Agente sem nome', createdAt: new Date().toISOString() }
  } catch (e) {
    erro(e, ataque.name || 'Ataque')
    return null
  }
}

/** Ataque com habilidades de classe (Ataque Especial, Eclético...): gasta o PE e rola. True = rolou. */
export async function rolarAtaqueCom(ataque: Ataque, uso: Uso): Promise<boolean> {
  if (!ficha.agente) return false
  const conta = contaDoUso(ficha.agente, ataque.skill, uso, ataque)
  if (!conta.textos.length) {
    rolarAtaqueDaFicha(ataque)
    return true
  }
  try {
    // Dano escrito errado aparece antes de gastar.
    for (const e of [ataque.damage, ...ataque.damageTable, ataque.extraDamage.replace(/^\+/, ''), ...ataque.additionalDamage.map((d) => d.value)]) if (e.trim()) rolarExpressao(e)
  } catch (e) {
    erro(e, ataque.name || 'Ataque')
    return false
  }
  const pago = await pagarUso(conta)
  if (!pago) return false
  if (uso.opcoes.includes('assassinar')) ficha.alvoAnalisado = false
  rolarAtaqueDaFicha(ataque, conta, { ...comTextos(conta.textos, pago), seErrar: pago.devolver && conta.aoAcertar ? conta.aoAcertar : undefined })
  return true
}

export const NOMES_FORMAS: Record<FormaRitual, string> = {
  normal: 'Normal',
  discente: 'Discente',
  verdadeiro: 'Verdadeiro',
}

const comTeste = (rotulo: string) => (ficha.modoTeste ? `${rotulo} · teste` : rotulo)

/** Rola os dados do ritual, se a forma tiver. */
function rolarRitual(ritual: Ritual, forma: FormaRitual, rotulo: string, mais: number) {
  if (!ritual.forms[forma].trim()) return
  const r = rolarExpressao(ritual.forms[forma], { bonus: mais })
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
  /** Habilidade que só se paga quando o ataque acerta: o aviso ganha um botão para devolver o custo dela. */
  seErrar?: { custo: number; nome: string }
}

const ehDaFicha = (id: string) => ficha.agente?.id === id

/**
 * Tira o custo do PE (ou PD) da ficha aberta. Sem o bastante, pergunta antes; null = a pessoa desistiu.
 */
async function pagar(nome: string, custo: number, conferirLimite: boolean, limiteAMais = 0): Promise<Saida | null> {
  if (!ficha.agente) return null
  const { id } = ficha.agente
  const { chave, sigla } = recursoDoGasto(ficha.agente)
  if (ficha.modoTeste || ficha.somenteLeitura) {
    return { texto: `${ficha.modoTeste ? 'Modo teste' : 'Somente leitura'}: nenhum ${sigla} foi gasto (custa ${custo}).`, devolver: null }
  }
  const tem = Math.max(0, ficha.agente.resources[chave].current) + ficha.agente.scene.tempPe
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
  const { scene } = ficha.agente
  // Os temporários são sempre os primeiros a sair.
  const temporarios = Math.min(scene.tempPe, custo)
  scene.tempPe -= temporarios
  const { gasto, resta } = contaDoGasto(recurso.current, custo - temporarios)
  recurso.current = resta
  const limite = (ficha.calc?.limitePe ?? 0) + limiteAMais
  const passou = conferirLimite && custo > limite ? ` Passa do seu limite de ${limite} ${sigla} por turno.` : ''
  return {
    texto: `−${gasto + temporarios} ${sigla}${temporarios ? ` (${temporarios} ${temporarios > 1 ? 'temporários' : 'temporário'})` : ''}, ficou com ${resta}${scene.tempPe ? ` e ${scene.tempPe} ${scene.tempPe > 1 ? 'temporários' : 'temporário'}` : ''}.${passou}`,
    devolver: () => {
      ficha.agente!.resources[chave].current += gasto
      ficha.agente!.scene.tempPe += temporarios
    },
  }
}

/** Tira Vida da ficha aberta, para pagar um ritual (Poder do Flagelo). */
async function pagarComVida(nome: string, custo: number): Promise<Saida | null> {
  const id = ficha.agente!.id
  if (ficha.modoTeste || ficha.somenteLeitura) return { texto: `Pagaria ${custo} de Vida.`, devolver: null }
  const tem = Math.max(0, ficha.agente!.resources.pv.current)
  if (custo >= tem) {
    const usar = await confirmar(`${nome} custa ${custo} de Vida e você tem ${tem}. Você fica com 0.`, { titulo: 'Vida insuficiente', botao: 'Usar assim mesmo', perigo: true })
    if (!usar || !ehDaFicha(id)) return null
  }
  return perderVida(custo)
}

function perderVida(quanto: number): Saida {
  const { pv } = ficha.agente!.resources
  const { gasto, resta } = contaDoGasto(pv.current, quanto)
  pv.current = resta
  return { texto: `−${gasto} de Vida, ficou com ${resta}.`, devolver: () => (ficha.agente!.resources.pv.current += gasto) }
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
function avisoDe(id: string, saidas: Saida[]): Pick<Aviso, 'texto' | 'acao' | 'outra'> {
  const texto = saidas.map((s) => s.texto).filter(Boolean).join(' ')
  const devolver = saidas.flatMap((s) => s.devolver ?? [])
  if (!devolver.length) return { texto }
  const naFicha = (fazer: () => void) => () => {
    if (ehDaFicha(id)) fazer()
    else avisar({ tipo: 'erro', titulo: 'Não foi desfeito', texto: `A ficha não está mais aberta. Abra e acerte à mão: ${texto}` })
  }
  const acao = { nome: 'Desfazer', fazer: naFicha(() => devolver.forEach((d) => d())) }
  const errou = saidas.find((s) => s.seErrar)?.seErrar
  if (!errou) return { texto, acao }
  const { chave, sigla } = recursoDoGasto(ficha.agente!)
  return { texto, acao, outra: { nome: `Errei: devolver ${errou.custo} ${sigla}`, fazer: naFicha(() => (ficha.agente!.resources[chave].current += errou.custo)) } }
}

/** O teste de Ocultismo ao conjurar vale por escolha da ficha ou porque o mestre exige na campanha. */
export const fazTesteAoConjurar = () => ficha.testeExigido || !!ficha.agente?.optionalRules.ritualTest

/** Conjura: gasta o PE da forma, faz o teste de Ocultismo (se a ficha ou a campanha usam) e rola os dados dela. */
export async function usarRitual(ritual: Ritual, forma: FormaRitual, opcoes: string[] = []): Promise<boolean> {
  const nome = `${ritual.name || 'Ritual'} (${NOMES_FORMAS[forma]})`
  try {
    // Dados escritos errado aparecem antes de gastar.
    if (ritual.forms[forma].trim()) rolarExpressao(ritual.forms[forma])
  } catch (e) {
    erro(e, nome)
    return false
  }
  if (!ficha.agente) return false
  const { id } = ficha.agente
  const conta = contaDoRitual(ficha.agente, ritual, forma, opcoes)
  const { custo } = conta
  const daVida = conta.pv ? await pagarComVida(nome, conta.pv) : null
  if (conta.pv && !daVida) return false
  const doEsforco = conta.pe || !daVida ? await pagar(nome, conta.pe, true, conta.limite) : null
  if (!ehDaFicha(id) || (!doEsforco && !daVida)) return false
  if (!doEsforco && conta.pe) {
    // Desistiu na pergunta do PE: a Vida volta.
    daVida?.devolver?.()
    return false
  }
  const partes = [doEsforco, daVida].filter((x) => !!x)
  const pago = comTextos(conta.textos, { texto: partes.map((x) => x.texto).join(' '), devolver: partes.some((x) => x.devolver) ? () => partes.forEach((x) => x.devolver?.()) : null })
  const pericia = ficha.calc?.pericias.ocultismo
  const dt = dtParaConjurar(ritual, custo)
  if (!fazTesteAoConjurar() || !pericia) {
    rolarRitual(ritual, forma, nome, conta.dano)
    avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, [pago]) })
    return true
  }
  if (dt === null) {
    // Rituais de Medo não têm teste: a perda é certa.
    rolarRitual(ritual, forma, nome, conta.dano)
    avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, [pago, perderSanidade(custoDoParanormal(ritual, forma, custo, 0))]) }, 10_000)
    return true
  }
  const { r, saida: bonus } = comBonus(rolarTeste(pericia.valorAtributo, pericia.bonus), pericia.atributo)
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
      queueMicrotask(() => rolarRitual(ritual, forma, nome, conta.dano))
      const aviso = avisoDe(id, [pago, perderSanidade(preco), ...(bonus ? [bonus] : [])])
      return { ...aviso, texto: `${nome}. ${aviso.texto}` }
    },
  )
  return true
}

/** `custo` maior que o da habilidade: quem gasta mais para ter um efeito maior. */
export async function usarHabilidade(h: Habilidade, custo = custoDaHabilidade(h)) {
  const nome = h.title || 'Habilidade'
  const analisar = nomeDaHabilidade(h) === 'assassinar'
  // O custo mínimo de uma habilidade sempre pode ser pago, mesmo acima do limite por turno.
  const pago = await pagar(nome, custo, custo > custoDaHabilidade(h))
  if (!pago || !ficha.agente) return
  if (analisar) ficha.alvoAnalisado = true
  avisar({ tipo: 'info', titulo: nome, ...avisoDe(ficha.agente.id, [pago, ...(analisar ? [{ texto: 'Alvo analisado: o próximo Ataque Furtivo vem com os dados em dobro.', devolver: () => (ficha.alvoAnalisado = false) }] : [])]) })
}

/** Cura, PE temporários ou efeito de cena da habilidade: paga o custo e faz. */
export async function usarAcao(h: Habilidade, b: BotaoDaHabilidade, danoSofrido = 0) {
  const nome = nomeBonito(h) || 'Habilidade'
  // Dano menor que 2 não tem metade a tirar, mas a pessoa decide se paga.
  const pago = await pagar(nome, b.custo, false)
  const id = ficha.agente?.id
  if (!pago || !id) return
  // Sem custo, não há o que dizer sobre o PE.
  const pagos = b.custo ? [pago] : []
  const semMudar = ficha.modoTeste || ficha.somenteLeitura
  const dizer = (saida: Saida) => avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, [...pagos, saida]) }, 10_000)
  if (b.faz === 'metade') {
    const resta = Math.floor(danoSofrido / 2)
    return dizer(semMudar ? { texto: `De ${danoSofrido} para ${resta} de dano.`, devolver: null } : comTextos([`De ${danoSofrido} para ${resta} de dano`], perderVida(resta)))
  }
  if (b.faz === 'cena') {
    const chave = nomeDaHabilidade(h)
    if (semMudar) return dizer({ texto: 'Valeria até o fim da cena.', devolver: null })
    const antes = [...ficha.agente!.scene.effects]
    ficha.agente!.scene.effects = [...antes.filter((x) => x !== chave), ...Array<string>(b.forca).fill(chave)]
    return dizer({ texto: 'Já somado na ficha. Tire em "Nesta cena" quando acabar.', devolver: () => (ficha.agente!.scene.effects = antes) })
  }
  if (b.faz === 'temporarios' && !b.dados.includes('d')) {
    return dizer(semMudar ? { texto: `Ganharia ${b.dados} PE temporários.`, devolver: null } : ganharTemporarios(Number(b.dados), b.limite))
  }
  const r = rolarExpressao(b.dados)
  registrarRolagem(
    { kind: 'free', label: comTeste(nome), detail: r.detalhe, dice: converter(r.dados), modifier: r.modificador, total: r.total, attack: null, damage: null, critical: false },
    () => {
      if (!ehDaFicha(id)) return { texto: 'A ficha foi fechada antes: some o resultado à mão.' }
      if (b.faz === 'temporarios') return avisoDe(id, [...pagos, semMudar ? { texto: `Ganharia ${r.total} PE temporários.`, devolver: null } : ganharTemporarios(r.total, b.limite)])
      const recurso = b.recurso === 'pe' ? recursoDoGasto(ficha.agente!).chave : b.recurso
      const oque = NOMES_RECURSOS[recurso]
      if (semMudar) return avisoDe(id, [...pagos, { texto: `Cura ${r.total} de ${oque}.`, devolver: null }])
      if (b.quem === 'mim') return avisoDe(id, [...pagos, ganhar(recurso, r.total)])
      const aviso = avisoDe(id, [...pagos, { texto: `Cura ${r.total} de ${oque}.`, devolver: null }])
      if (b.quem === 'outra') return aviso
      return {
        ...aviso,
        outra: {
          nome: 'Curar em mim',
          fazer: () => {
            if (ehDaFicha(id)) avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, [...pagos, ganhar(recurso, r.total)]) })
          },
        },
      }
    },
  )
}

function ganharTemporarios(quantos: number, limite?: number): Saida {
  const { scene } = ficha.agente!
  const { sigla } = recursoDoGasto(ficha.agente!)
  const veio = limite === undefined ? quantos : Math.max(0, Math.min(quantos, limite - scene.tempGained))
  if (!veio) return { texto: `Já ganhou o máximo desta cena (${limite}).`, devolver: null }
  scene.tempPe += veio
  if (limite !== undefined) scene.tempGained += veio
  return {
    texto: `+${veio} ${sigla} ${veio > 1 ? 'temporários' : 'temporário'}, até o fim da cena.`,
    devolver: () => {
      const cena = ficha.agente!.scene
      cena.tempPe = Math.max(0, cena.tempPe - veio)
      if (limite !== undefined) cena.tempGained = Math.max(0, cena.tempGained - veio)
    },
  }
}

/** Tira um efeito da cena ou, sem nome, tudo o que valia só nela. */
export function acabarCena(efeito?: string) {
  const agente = ficha.agente
  if (!agente || ficha.somenteLeitura) return
  const antes = { ...agente.scene, effects: [...agente.scene.effects] }
  if (efeito) agente.scene.effects = agente.scene.effects.filter((x) => x !== efeito)
  else {
    agente.scene = { effects: [], tempPe: 0, tempGained: 0 }
    avisar({ tipo: 'info', titulo: 'Fim da cena', ...avisoDe(agente.id, [{ texto: 'Os efeitos e os PE temporários acabaram.', devolver: () => (ficha.agente!.scene = antes) }]) })
  }
}

/** Rola os dados do efeito de um item, sem gastar nada. */
export function rolarEfeito(nome: string, dados: string) {
  try {
    const r = rolarExpressao(dados)
    registrarRolagem({ kind: 'free', label: nome, detail: r.detalhe, dice: converter(r.dados), modifier: r.modificador, total: r.total, attack: null, damage: null, critical: false })
  } catch (e) {
    erro(e, nome)
  }
}

/** Usa a maldição ou o efeito de um item: gasta o PE e, se o efeito cura, rola e recupera os PV. */
export async function usarItem(item: Item, acao: AcaoDoItem, custo = acao.custo) {
  const nome = acao.id === item.id ? acao.nome : `${acao.nome} (${item.name || 'item'})`
  const pago = await pagar(nome, custo, true)
  const id = ficha.agente?.id
  if (!pago || !id) return
  if (!acao.cura || !acao.dados) return avisar({ tipo: 'info', titulo: nome, ...comLembrete(avisoDe(id, [pago]), acao.resumo) })
  const r = rolarExpressao(acao.dados)
  registrarRolagem(
    { kind: 'free', label: comTeste(nome), detail: r.detalhe, dice: converter(r.dados), modifier: r.modificador, total: r.total, attack: null, damage: null, critical: false },
    () => {
      if (!ehDaFicha(id)) return { texto: `A ficha foi fechada antes: some ${r.total} de Vida à mão.` }
      const semMudar = ficha.modoTeste || ficha.somenteLeitura
      return avisoDe(id, [pago, semMudar ? { texto: `Recuperaria ${r.total} de Vida.`, devolver: null } : ganhar('pv', r.total)])
    },
  )
}

const comLembrete = (aviso: Pick<Aviso, 'texto' | 'acao' | 'outra'>, lembrete: string) => (lembrete ? { ...aviso, texto: `${aviso.texto} ${lembrete}.` } : aviso)

const NOMES_RECURSOS: Record<ChaveRecurso, string> = { pv: 'Vida', san: 'Sanidade', pe: 'PE', pd: 'PD' }

/** Recupera sem passar do máximo. */
function ganhar(chave: ChaveRecurso, quanto: number): Saida {
  const recurso = ficha.agente!.resources[chave]
  const antes = recurso.current
  recurso.current = recuperar(antes, quanto, ficha.calc![chave].max)
  const veio = recurso.current - antes
  if (!veio) return { texto: `${NOMES_RECURSOS[chave]} já estava no máximo.`, devolver: null }
  return { texto: `+${veio} de ${NOMES_RECURSOS[chave]}, ficou com ${recurso.current}.`, devolver: () => (ficha.agente!.resources[chave].current -= veio) }
}

function guardarBonus(chave: ChaveBonus, quantos: number): Saida {
  const agente = ficha.agente!
  const antes = agente.restBonuses[chave]
  const limite = limiteDoBonus(agente, chave)
  const cabe = Math.max(0, Math.min(quantos, limite - antes))
  const { nome } = bonusDe(chave)
  if (!cabe) return { texto: `${nome}: já está no máximo (${limite}).`, devolver: null }
  agente.restBonuses[chave] += cabe
  return { texto: `${nome}: +${cabe} bônus de 1d6.`, devolver: () => (ficha.agente!.restBonuses[chave] = Math.max(0, ficha.agente!.restBonuses[chave] - cabe)) }
}

/** Faz o interlúdio na ficha aberta: recupera, guarda os bônus e rola a revisão do caso. */
export function fazerInterludio(i: Interludio) {
  const agente = ficha.agente
  if (!agente || !ficha.calc || ficha.somenteLeitura) return
  const g = ganhosDoInterludio(i, ficha.calc.limitePe)
  const saidas: Saida[] = []
  if (i.dormir) saidas.push(ganhar('pv', g.pv))
  if (agente.optionalRules.determination) {
    if (i.pd) saidas.push(ganhar('pd', i.pd))
  } else {
    if (i.dormir) saidas.push(ganhar('pe', g.pe))
    if (i.relaxar) saidas.push(ganhar('san', g.san))
  }
  if (i.exercitar) saidas.push(guardarBonus('exercise', i.exercitar))
  if (i.ler) saidas.push(guardarBonus('reading', i.ler))
  if (saidas.length) avisar({ tipo: 'info', titulo: 'Interlúdio', ...avisoDe(agente.id, saidas) }, 15_000)
  for (const pericia of i.revisar) rolarPericia(pericia, g.revisar, 'Revisar caso')
}

/** Os bônus guardados valem só até o fim da missão. */
export function acabarMissao() {
  const agente = ficha.agente
  if (!agente || ficha.somenteLeitura) return
  const antes = { ...agente.restBonuses }
  for (const { chave } of BONUS_GUARDADOS) agente.restBonuses[chave] = 0
  ficha.bonusArmado = null
  avisar({ tipo: 'info', titulo: 'Fim da missão', ...avisoDe(agente.id, [{ texto: 'Os bônus do interlúdio foram apagados.', devolver: () => (ficha.agente!.restBonuses = antes) }]) }, 10_000)
}

const itemDaFicha = (id: string) => ficha.agente?.inventory.items.find((x) => x.id === id)

/** Gasta uma cena de munição (o pacote dura cenas, não tiros). */
export function gastarMunicao(item: Item) {
  const agente = ficha.agente
  if (!agente || ficha.somenteLeitura) return
  if (ficha.modoTeste) return avisar({ tipo: 'info', titulo: item.name, texto: 'Modo teste: nenhuma munição foi gasta.' })
  const antes = { qty: item.qty, packSpent: item.packSpent }
  Object.assign(item, gastarUma(item))
  const resta = textoRestante(item)
  const devolver = () => {
    const agora = itemDaFicha(item.id)
    if (agora) Object.assign(agora, antes)
  }
  avisar({ tipo: 'info', titulo: item.name || 'Munição', ...avisoDe(agente.id, [{ texto: resta === 'acabou' ? 'Gasta. Acabou: adicione outro pacote ou toque em "Repor".' : `Gasta. Ainda dá para ${resta}.`, devolver }]) })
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
