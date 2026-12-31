// Ações da ficha aberta: juntam os dados do agente, rolam e registram no log; rituais, habilidades e
// itens gastam PE; interlúdio e munição mudam o que está guardado. Todo gasto tem "Desfazer".

import { pontosDePossessao, recuperaDePossessao } from './monstruoso'
import { gastarPontos, totalDePontos } from './pontosTemporarios'
import type { Agente, Ataque, ChaveRecurso, Habilidade, Item, Ritual, RitualPreparado } from './esquema'
import { novoAtaque } from './esquema'
import { ErroExpressao, formatarDetalhe, rolarAtaque, rolarExpressao, rolarTeste, type Dado, type ResultadoAtaque, type ResultadoTeste } from './dados'
import { confirmar } from './dialogos.svelte'
import { avisar, ficha, registrarRolagem, type Aviso } from './estado.svelte'
import { FORMAS_RITUAL, contaDoGasto, custoDaHabilidade, custoDoParanormal, custoDoRitual, dtParaConjurar, nomeDaForma, recursoDoGasto, type AcaoDoItem, type CustoDoParanormal, type FormaRitual } from './gasto'
import { NOMES_ATRIBUTOS, nomePericia, type Atributo } from './regras'
import { achar, comEfeitos, nomeDaHabilidade, somarDano, type Efeito } from './efeitoRolagem'
import { anotarTreinos, efeitosNoAtaque, nomeBonito } from './habilidadesAutomaticas'
import type { BotaoDaHabilidade, Consequencia } from './acoesDeHabilidade'
import { desastre, dtParaAprender, pontosPresos, type Desastre, type EfeitoComplexo } from './conjuracaoComplexa'
import { comCondicao, condicoesDaFicha, mudarCondicaoNaFicha, nomeCondicao } from './condicoes'
import { danoQuePassa } from './mesa/acerto'
import { defesasDaFicha } from './mesa/ataques'
import { ACOES_DE_HACKING, dtDaAcao, fecharRodada, impedimento, programar, quebrar, testar, type AcaoDeHacking } from './hacking'
import { hacking, mudarHacking } from './hacking.svelte'
import { bonusDeManobra, confrontoPor, morreNoGolpe, semArma } from './manobras'
import { marcaDeUso } from './acoesDaVez'
import { daVez, ganharAcao } from './acoesDaVez.svelte'
import { ANDAR, contaDoUsoDePericia, resultadoDoUso, type Dificuldade, type Escolhas, type UsoDePericia } from './usosDePericia'
import { PERIGOS, dadosDaQueda, dtDoPerigo, enfrentar, periciaDoPerigo, perigoDe, trocarPerigo, type DepoisDoTeste, escreverVeneno } from './perigos'
import { semAcento } from './texto'
import { efeitoDaCena, efeitosEmUso } from './efeitosDeCena'
import { chaveDoRitual, chaveSustentada, comRitual, comSustento, limiteSustentados, ritualQueFica, semNada, semRitual, type EscolhasDoRitual } from './efeitosDeRitual'
import { lerResistencia } from './mesa/rituais'
import { areaDoRitual } from './rituaisDeArea'
import { dadosSoDepois, ritualNoAlvo } from './rituaisNoAlvo'
import { ritualNoCatalogo } from './ritualNoCatalogo'
import { aprenderEscolhido, aprenderFixos, vagasQueFaltam } from './aprendizados'
import { poderPorId, ritualPorId } from './criacao'
import { descricaoDe } from './descricoes.svelte'
import { comoResiste, SEM_BATERIA, curaDoRitual, type UsoDoItem } from './usosDeItem'
import { ITENS_DE_AREA } from './itensNaMesa'
import { PODERES_NO_ALVO } from './poderesNoAlvo'
import { custoNaHora } from './itemNaHora'
import { nomeDoSelo, seloDe, type UsoDoSelo } from './selos'
import type { ItemCatalogo } from './catalogo'
import { descontosDasCondicoes, somaDosDescontos, type Desconto, type TesteComCondicao } from './condicoesNoTeste'
import { opcoesDeNovo, trocarPior, umParaRolar, type DeNovo } from './rolarDeNovo'
import { alcanceDoAtaque } from './mesa/alcance'
import { comMaisDados, contaDoRitual, NA_ANTENA, SOFISTICADO } from './conjurar'
import { contaDoUso, semUso, type ContaDoUso, type Uso } from './habilidadesClasse'
import { ID_CAOS, limiteDoCaos } from './opcoesDeRolagem'
import { resistenciaMental } from './mesa/presenca'
import { escreverDt, partesDoRitual } from './mesa/rituais'
import type { DadoRolado } from './armazenamento'
import { calcular } from './calculos'
import { escreverTipos } from './mesa/acerto'
import { chaveDaCanalizacao, maximoDaTransfusao, NOMES_ATE, ROTULO_DISSIPAR, tirarEmprestados, type Ate } from './emprestados'
import { BONUS_GUARDADOS, bonusDe, bonusValeEm, ganhosDoInterludio, dadoDoBonus, dadosDoMuniciador, limiteDoBonus, recuperar, type ChaveBonus, type Estudo, type Interludio } from './interludio'
import { EFEITOS_DE_MEDO, passaComSanidade, qualMedo, somaDoMedo } from './medo'
import { custoDoFarmaceutico, dtParaFabricar, type Fabricacao } from './fabricar'
import { DT_FOLGA, resultadoDaFolga, type Folga } from './folga'
import { gastarUma, textoRestante } from './municao'
import { gastarVida, ganharTemporaria, totalTemporaria, vidaDoRitual, vidaPeloNome, type VidaDoRitual } from './vidaTemporaria'

/** Cópia solta do que está na ficha (o arquivo não é .svelte.ts). */
const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x))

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

/** Soma o que se junta a qualquer teste: o bônus guardado e os dados de efeitos da cena (Pé de Coelho). */
function comBonus(r: ResultadoTeste, atributo: Atributo): { r: ResultadoTeste; saida: Saida | null } {
  const guardado = comBonusGuardado(r, atributo)
  if (!ficha.agente) return guardado
  let teste = guardado.r
  const saidas = guardado.saida ? [guardado.saida] : []
  for (const { chave, efeito } of efeitosEmUso(ficha.agente)) {
    if (efeito.umDado && ficha.dadoArmado === chave) {
      const { dados, tiraSanidade } = efeito.umDado
      ficha.dadoArmado = ''
      const soma = somarDado(teste, dados, efeito.nome)
      teste = soma.r
      const gasta = semMudarNada() ? null : tirarUmaVez(chave)
      const cobrou = soma.saiu === Number(dados.split('d')[1])
      saidas.push(juntas([{ texto: `${efeito.nome}: +${soma.saiu}.`, devolver: gasta }, ...(cobrou ? [perderSanidade({ dt: null, passou: false, sanidade: tiraSanidade, permanente: 0 }, efeito.nome)] : [])]))
    }
    if (!efeito.somaDado) continue
    const { dados, impar } = efeito.somaDado
    const soma = somarDado(teste, dados, efeito.nome)
    teste = soma.r
    if (!impar || soma.saiu % 2 === 0) continue
    const perda = rolarExpressao(impar).total
    saidas.push(semMudarNada() ? { texto: `${efeito.nome}: saiu ${soma.saiu}, e você perderia ${perda} de Vida.`, devolver: null } : comTextos([`${efeito.nome}: saiu ${soma.saiu}, ímpar`], perderVida(perda)))
  }
  if (!saidas.length) return { r: teste, saida: null }
  const voltas = saidas.flatMap((s) => s.devolver ?? [])
  return { r: teste, saida: { texto: saidas.map((s) => s.texto).join(' '), devolver: voltas.length ? () => voltas.forEach((v) => v()) : null } }
}

/** Várias saídas numa só, com um "Desfazer" para todas. */
function juntas(saidas: Saida[]): Saida {
  const voltas = saidas.flatMap((s) => s.devolver ?? [])
  return { texto: saidas.map((s) => s.texto).filter(Boolean).join(' '), devolver: voltas.length ? () => voltas.forEach((v) => v()) : null }
}

/** Tira uma das vezes de um efeito da cena; devolve como desfazer. */
export function tirarUmaVez(chave: string): (() => void) | null {
  const efeitos = ficha.agente?.scene.effects
  const i = efeitos?.indexOf(chave) ?? -1
  if (!efeitos || i < 0 || ficha.somenteLeitura) return null
  efeitos.splice(i, 1)
  return () => ficha.agente!.scene.effects.push(chave)
}

/** O ritual passa a valer em outra arma da ficha. */
export function trocarArmaDoRitual(chave: string, ataque: string) {
  const nova = efeitoDaCena(chave)?.naArma?.com(ataque)
  if (nova && ficha.agente && !ficha.somenteLeitura) ficha.agente.scene.effects = comRitual(ficha.agente.scene.effects.filter((x) => x !== chave), nova)
}

/** Gasta o bônus guardado que a pessoa escolheu, para o teste ou para o dano. Null = nenhum. */
function gastarBonus(onde: 'teste' | 'dano', atributo?: Atributo): { nome: string; dados: string; saida: (saiu?: number) => Saida } | null {
  const agente = ficha.agente
  const chave = ficha.bonusArmado
  if (!agente || !chave || ficha.bonusNoDano !== (onde === 'dano') || !agente.restBonuses[chave] || (atributo && !bonusValeEm(agente, chave, atributo))) return null
  const { nome } = bonusDe(chave)
  const pago = ficha.bonusPago
  const dados = dadoDoBonus(agente, chave, pago ? 1 : 0)
  ficha.bonusArmado = null
  ficha.bonusPago = null
  const veio = (saiu?: number) => `${nome}: ${saiu === undefined ? `+${dados} no dano` : `+${saiu}`}.`
  if (semMudarNada()) return { nome, dados, saida: (saiu) => ({ texto: `${veio(saiu)} Nada foi gasto.`, devolver: null }) }
  const resta = --agente.restBonuses[chave]
  return {
    nome,
    dados,
    saida: (saiu) => ({
      texto: `${veio(saiu)} ${resta ? `${resta === 1 ? 'Resta' : 'Restam'} ${resta}.` : 'Era o último.'}`,
      devolver: () => {
        ficha.agente!.restBonuses[chave]++
        pago?.devolver?.()
      },
    }),
  }
}

/** Soma o bônus guardado ao teste, se o escolhido vale neste atributo, e o tira da ficha. */
function comBonusGuardado(r: ResultadoTeste, atributo: Atributo): { r: ResultadoTeste; saida: Saida | null } {
  const bonus = gastarBonus('teste', atributo)
  if (!bonus) return { r, saida: null }
  const { r: comDado, saiu } = somarDado(r, bonus.dados, bonus.nome)
  return { r: comDado, saida: bonus.saida(saiu) }
}

/** Escolhe (ou larga) o bônus que entra na próxima rolagem. `mais`: paga 2 PE por um dado a mais. */
export async function armarBonus(chave: ChaveBonus | null, noDano = false, mais = false) {
  const id = ficha.agente?.id
  if (!id) return
  ficha.bonusPago?.devolver?.()
  ficha.bonusPago = null
  ficha.bonusArmado = null
  if (!chave) return
  const pago = mais ? await pagar(bonusDe(chave).nome, 2, false) : null
  if ((mais && !pago) || !ehDaFicha(id)) return
  if (pago) ficha.bonusPago = { devolver: pago.devolver ?? null }
  ficha.bonusNoDano = noDano
  ficha.bonusArmado = chave
}

/** Rola o bônus sozinho, para somar à mão numa cura ou no dano de um ritual. */
export function rolarBonus(chave: ChaveBonus) {
  const id = ficha.agente?.id
  if (!id) return
  void armarBonus(chave, true)
  const bonus = gastarBonus('dano')
  if (!bonus) return
  const r = rolarExpressao(bonus.dados)
  registrarRolagem({ kind: 'free', label: comTeste(bonus.nome), detail: r.detalhe, dice: converter(r.dados), modifier: 0, total: r.total, attack: null, damage: null, critical: false }, () => avisoDe(id, [bonus.saida(r.total)]))
}

/** O que o aviso da rolagem diz quando um bônus foi gasto; sem gasto, a rolagem segue como sempre. */
function aoGastarBonus(saida: Saida | null) {
  const id = ficha.agente?.id
  return saida && id ? () => avisoDe(id, [saida]) : undefined
}

/** O que as condições da ficha tiram deste teste, menos as que a pessoa desligou. */
function descontos(teste: TesteComCondicao): Desconto[] {
  const agente = ficha.agente
  // Engolir o Choro: em Furtividade, as condições não pesam.
  if (!agente || (teste.pericia === 'furtividade' && achar(agente, 'engolir o choro'))) return []
  const deRituais = teste.ataque ? agente.hazards.flatMap((h): Desconto[] => { const p = perigoDe(h.key); return p?.ataque && !ficha.semCondicoes.includes(h.key) ? [{ chave: h.key, dados: p.ataque }] : [] }) : []
  return [...descontosDasCondicoes(condicoesDaFicha(agente.conditions), teste, ficha.semCondicoes), ...deRituais]
}
/** Quantos d20 o teste rola agora, com as condições. */
export function dadosComCondicoes(pericia: string): number {
  const p = ficha.calc!.pericias[pericia]
  return p.valorAtributo + somaDosDescontos(descontos({ atributo: p.atributo, pericia }))
}
const textosDosDescontos = (d: Desconto[]) => d.map((x) => `${perigoDe(x.chave)?.nome ?? nomeCondicao(x.chave)}: −${-x.dados}d20`)
/** O motivo antes do " = ": é a parte do detalhe que aparece nos avisos e nos resultados. */
const comMotivo = (detalhe: string, motivos: string[]) => (motivos.length ? detalhe.replace(' = ', ` · ${motivos.join(' · ')} = `) : detalhe)

/** Os botões de quem pode rolar de novo depois de ver o resultado. O teste refeito não tem outros. */
function depoisDoTeste(chave: string, r: ResultadoTeste, valor: number): Pick<Aviso, 'depois'> {
  const { agente } = ficha
  if (!agente) return {}
  const { sigla } = recursoDoGasto(agente)
  const lista = opcoesDeNovo(agente, chave, r)
  return lista.length ? { depois: lista.map((d) => ({ nome: `${d.nome}: ${d.rotulo}${d.custo ? ` (${d.custo} ${sigla})` : ''}`, fazer: () => void rolarOTesteDeNovo(chave, r, valor, d, agente.id) })) } : {}
}

async function rolarOTesteDeNovo(chave: string, antes: ResultadoTeste, valor: number, d: DeNovo, id: string) {
  if (!ehDaFicha(id)) return
  const pago = await pagar(d.nome, d.custo, false)
  if (!pago || !ehDaFicha(id)) return
  let r: ResultadoTeste
  let como = d.pericia ? `com ${nomePericia(d.pericia)}` : 'rolado de novo'
  if (d.umDado) {
    const novo = trocarPior(antes, valor <= 0, d.melhor)
    como = `um dado de novo, saiu ${novo.saiu}`
    r = novo
  } else if (d.pericia) {
    const p = ficha.calc!.pericias[d.pericia]
    r = rolarTeste(p.valorAtributo + somaDosDescontos(descontos({ atributo: p.atributo, pericia: d.pericia })), p.bonus)
  } else {
    // O que não é d20 (Perito, interlúdio) já foi gasto e continua valendo.
    const aMais = antes.total - antes.natural - antes.bonus
    const novo = rolarTeste(valor, antes.bonus)
    r = { ...novo, total: novo.total + aMais }
  }
  const ficouComAntes = !!d.melhor && antes.total > r.total
  const vale = ficouComAntes ? antes : r
  registrarRolagem({
    kind: 'skill',
    label: comTeste(nomePericia(chave)),
    detail: comMotivo(formatarDetalhe(r.dados, r.total - r.natural, r.total), [`${d.nome}: ${como}, antes ${antes.total}${ficouComAntes ? ', que era melhor' : ''}`]),
    dice: converter(r.dados),
    modifier: vale.bonus,
    total: vale.total,
    attack: null,
    damage: null,
    critical: vale.natural === 20,
  }, () => avisoDe(id, [{ texto: `${d.nome}: ${como}. Antes, ${antes.total}${ficouComAntes ? ', que era melhor' : ''}.`, devolver: null }, ...(d.custo ? [pago] : [])]))
}

/** O que se sabe do teste antes de rolar, para quem pediu a rolagem. */
interface DoTeste {
  dt?: number
  /** Dados de d20 a mais ou a menos. */
  dados?: number
  /** No lugar do da perícia. */
  atributo?: Atributo
  /** O resultado em palavras, quando nada muda na ficha: ainda dá para rolar de novo. */
  diz?: (total: number) => string
  /** Outros botões no resultado. */
  botoes?: Aviso['depois']
  /** Quando os dados param: o que mudou na ficha. */
  aoFim?: (passou: boolean, total: number) => Saida[]
}

export function rolarPericia(chave: string, extra = 0, motivo = '', { dt, dados = 0, aoFim, diz, botoes = [], atributo }: DoTeste = {}) {
  const daFicha = ficha.calc?.pericias[chave]
  const p = daFicha && atributo ? { ...daFicha, atributo, valorAtributo: ficha.calc!.atributos[atributo] + daFicha.dados } : daFicha
  const id = ficha.agente?.id
  if (!p || !id) return
  const menos = descontos({ atributo: p.atributo, pericia: chave })
  const valor = p.valorAtributo + somaDosDescontos(menos) + dados
  const { r, saida } = comBonus(rolarTeste(valor, p.bonus + extra), p.atributo)
  // Com o fim já contado, rolar de novo mudaria o que saiu da ficha.
  const deNovo = aoFim ? {} : depoisDoTeste(chave, r, valor)
  const depois = botoes.length ? { depois: [...botoes, ...(deNovo.depois ?? [])] } : deNovo
  const gastou = aoGastarBonus(saida)
  const passou = dt === undefined || r.total >= dt
  const fim = aoFim ? () => (ehDaFicha(id) ? avisoDe(id, [...(saida ? [saida] : []), ...aoFim(passou, r.total)]) : { texto: 'A ficha foi fechada antes: acerte à mão.' }) : diz ? () => avisoDe(id, [...(saida ? [saida] : []), { texto: `${diz(r.total)}.`, devolver: null }]) : gastou
  registrarRolagem({
    kind: 'skill',
    label: `${motivo ? `${motivo}: ` : ''}${nomePericia(chave)}${dt === undefined ? '' : `, DT ${dt}: ${passou ? 'passou' : 'falhou'}`}`,
    detail: comMotivo(r.detalhe, textosDosDescontos(menos)),
    dice: converter(r.dados),
    modifier: r.bonus,
    total: r.total,
    attack: null,
    damage: null,
    critical: r.natural === 20,
  }, fim || depois.depois ? () => ({ ...fim?.(), ...depois }) : undefined)
}

/** Um uso da perícia (`usosDePericia.ts`): paga, rola com a DT do livro e conta o que aconteceu. `emOutro`: o efeito não é nesta ficha. */
export async function usarPericia(pericia: string, u: UsoDePericia, d: Dificuldade | null, escolhas: Escolhas, { emOutro = false, aoPassar }: { emOutro?: boolean; aoPassar?: () => void } = {}) {
  const pago = await pagar(u.nome, u.custo ?? 0, false)
  if (!pago || !ficha.agente) return
  const { id } = ficha.agente
  const conta = contaDoUsoDePericia(u, escolhas)
  const naFicha = !emOutro && !semMudarNada()
  if (!d) {
    const entrar = (nome: string, efeito: string) => ({ nome, fazer: () => void (ehDaFicha(id) && avisar({ tipo: 'info', titulo: u.nome, ...avisoDe(id, [ligarNaCena(efeito)]) })) })
    const botoes = u.efeito && naFicha ? [entrar('Venci', u.efeito.passa), ...(u.efeito.falha ? [entrar('Perdi', u.efeito.falha)] : [])] : []
    return rolarPericia(pericia, conta.bonus, u.nome, { dados: conta.dados, botoes, diz: (total) => (u.contra === ANDAR ? `Anda o deslocamento mais ${total} quadrados` : `Compare com: ${u.contra}`) })
  }
  const dt = d.dt + conta.dt
  const muda = !!u.custo || !!u.efeito || !!u.tira || !!u.aliado
  rolarPericia(pericia, conta.bonus, u.nome, {
    dt,
    dados: conta.dados,
    diz: (total) => resultadoDoUso(u, total, dt),
    ...(muda ? { aoFim: (passou, total) => {
      const deitado = passou && naFicha && u.tira && ficha.agente!.conditions.active.includes(u.tira)
      if (deitado) mudarCondicaoNaFicha(ficha.agente!.conditions, u.tira!, false)
      if (passou && !semMudarNada()) aoPassar?.()
      const efeito = passou ? u.efeito?.passa : u.efeito?.falha
      return [
        ...(u.custo ? [pago] : []),
        { texto: `${resultadoDoUso(u, total, dt)}.`, devolver: deitado ? () => mudarCondicaoNaFicha(ficha.agente!.conditions, u.tira!, true) : null },
        ...(efeito && naFicha ? [ligarNaCena(efeito, passou ? (u.efeito?.forca?.(total, dt) ?? 1) : 1)] : []),
      ]
    } } : {}),
  })
}

/** Paga as habilidades de classe escolhidas. Null = a pessoa desistiu. */
async function pagarUso(conta: ContaDoUso): Promise<Saida | null> {
  const pago = await pagarOUso(conta)
  if (!pago || !conta.san) return pago
  const san = perderSanidade({ dt: null, passou: false, sanidade: conta.san, permanente: 0 }, conta.textos.at(-1)!.split(':')[0])
  return { ...pago, texto: `${conta.custo || conta.pv ? `${pago.texto} ` : ''}${san.texto}`, devolver: () => (san.devolver?.(), pago.devolver?.()) }
}

async function pagarOUso(conta: ContaDoUso): Promise<Saida | null> {
  const nome = conta.textos.length > 1 ? 'Usar as habilidades' : conta.textos[0].split(':')[0]
  if (!conta.pv) return pagar(nome, conta.custo, !conta.noMinimo, 0, conta.pagas)
  const daVida = await pagarComVida(nome, conta.pv)
  if (!daVida || !conta.custo) return daVida
  const pago = await pagar(nome, conta.custo, !conta.noMinimo, 0, conta.pagas)
  if (!pago) {
    daVida.devolver?.()
    return null
  }
  return { ...pago, texto: `${daVida.texto} ${pago.texto}`, devolver: () => (daVida.devolver?.(), pago.devolver?.()) }
}

/** Soma ao teste os dados das habilidades (+1d6, +1d10) e conta quanto saiu em cada uma. */
function somarDados(r: ResultadoTeste, conta: Pick<ContaDoUso, 'dado' | 'efeitos' | 'textos'>): { r: ResultadoTeste; textos: string[] } {
  const lista = [...(conta.dado ? [{ dados: conta.dado, nome: 'Perito' }] : []), ...conta.efeitos.flatMap((e) => e.somaDado ?? [])]
  let { textos } = conta
  for (const { dados, nome } of lista) {
    const soma = somarDado(r, dados, nome)
    r = soma.r
    textos = textos.map((t) => (t.startsWith(`${nome}:`) ? `${nome} (${dados}): +${soma.saiu}` : t))
  }
  return { r, textos }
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
  const menos = descontos({ atributo, pericia: conta.pericia ?? chave })
  const valor = ficha.calc!.atributos[atributo] + p.dados + somar('dados') + somaDosDescontos(menos)
  const rolado = rolarTeste(valor, p.bonus + conta.bonusTeste + somar('teste'))
  const caos = uso.opcoes.includes(ID_CAOS) && conta.efeitos.some((e) => e.dados) ? rolado.dados.at(-1)!.valor : null
  const { r: teste, textos } = somarDados(rolado, conta)
  const { r, saida } = comBonus(teste, atributo)
  const depois = depoisDoTeste(conta.pericia ?? chave, r, valor)
  registrarRolagem({
    kind: 'skill',
    label: comTeste(nomePericia(chave)),
    detail: `${comMotivo(r.detalhe, textosDosDescontos(menos))} · ${textos.join(' · ')}`,
    dice: converter(r.dados),
    modifier: r.bonus,
    total: r.total,
    attack: null,
    damage: null,
    critical: r.natural === 20,
  }, () => {
    const saidas = [comTextos(textos, pago), ...(saida ? [saida] : [])]
    if (caos === null || !ehDaFicha(id)) return { ...avisoDe(id, saidas), ...depois }
    // A ficha não sabe a DT: se o dado a mais foi alto, a pessoa diz se falhou.
    const perdeu = caos <= limiteDoCaos(ficha.agente!)
    const aviso = avisoDe(id, [...saidas, pagarOCaos(caos, !perdeu)])
    return perdeu ? aviso : { ...aviso, outra: { nome: 'Falhei: perder 1d4', fazer: () => ehDaFicha(id) && avisar({ tipo: 'info', titulo: 'Valer-se do Caos', ...avisoDe(id, [pagarOCaos(caos, false)]) }) } }
  })
}

export function rolarAtributo(atributo: Atributo, motivo = '', dt?: number, pagos: Saida[] = []) {
  const agente = ficha.agente
  if (!agente) return
  const menos = descontos({ atributo })
  const { r, saida } = comBonus(rolarTeste(ficha.calc!.atributos[atributo] + somaDosDescontos(menos), 0), atributo)
  registrarRolagem({
    kind: 'attribute',
    label: `${motivo ? `${motivo}: ` : ''}${NOMES_ATRIBUTOS[atributo]}${dt === undefined ? '' : `, DT ${dt}: ${r.total >= dt ? 'passou' : 'falhou'}`}`,
    detail: comMotivo(r.detalhe, textosDosDescontos(menos)),
    dice: converter(r.dados),
    modifier: 0,
    total: r.total,
    attack: null,
    damage: null,
    critical: r.natural === 20,
  }, pagos.length ? () => (ehDaFicha(agente.id) ? avisoDe(agente.id, [...pagos, ...(saida ? [saida] : [])]) : { texto: 'A ficha foi fechada antes: acerte à mão.' }) : aoGastarBonus(saida))
}

/** O teste e o dano de um ataque, ainda sem os bônus que mudam o teste depois de rolado. */
function rolarOAtaque(agente: Agente, daFicha: Ataque, conta?: ContaDoUso, daMesa = false, aMais: Efeito[] = []) {
  const { pericias, atributos } = calcular(agente)
  const automaticos = efeitosNoAtaque(agente, daFicha)
  const efeitos: Efeito[] = [...automaticos.map((a) => a.efeito), ...(conta?.efeitos ?? []), ...aMais]
  const ataque = comEfeitos(daFicha, efeitos)
  const { dados, atributo: daPericia, bonus } = pericias[conta?.pericia ?? ataque.skill]
  const trocado = conta?.pericia ? undefined : (conta?.atributo ?? efeitos.find((e) => e.atributo)?.atributo)
  const atributo = trocado ?? daPericia
  const alcance = alcanceDoAtaque(daFicha)
  const perto = alcance ? alcance === 'toque' : daFicha.skill === 'luta'
  // Na vez do jogador, a mesa já contou as condições junto do flanco.
  const menos = daMesa ? [] : descontos({ atributo, pericia: conta?.pericia ?? ataque.skill, ataque: perto ? 'perto' : 'longe' })
  const r = rolarAtaque({
    valorAtributoPericia: atributos[atributo] + dados + somaDosDescontos(menos),
    bonusPericia: bonus + (conta?.bonusTeste ?? 0),
    ataqueBonus: ataque.attackBonus,
    dano: ataque.damage,
    danoExtra: ataque.extraDamage,
    // Bônus fixo: não multiplica no crítico, como o do atributo.
    valorAtributoDano: (ataque.damageAttr ? atributos[ataque.damageAttr] : 0) + (conta?.bonusDano ?? 0) + somarDano(efeitos),
    maximoNoCritico: efeitos.some((e) => e.maximoNoCritico),
    margemCritico: ataque.critMargin,
    multiplicadorCritico: ataque.critMult,
    tipoDano: ataque.damageType,
    danosAdicionais: ataque.additionalDamage.map((d) => ({ expressao: d.value, multiplica: d.multipliesOnCrit, tipo: d.damageType })),
    dadosAtaque: ataque.attackDice,
    tabelaDano: ataque.damageTable,
  })
  if (efeitos.some((e) => e.metade)) {
    r.partes = r.partes.map((p) => ({ ...p, valor: Math.floor(p.valor / 2) }))
    const total = r.partes.reduce((t, p) => t + p.valor, 0)
    r.dano = { ...r.dano, total, detalhe: `${r.dano.detalhe}, metade: ${total}` }
  }
  return { r, atributo, menos, automaticos: automaticos.map((a) => a.nome) }
}

function doAtaque(ataque: Ataque, r: ResultadoAtaque, automaticos: string[], teste = r.ataque, conta?: ContaDoUso, menos: Desconto[] = []) {
  const textos = [...textosDosDescontos(menos), ...(conta?.textos ?? []), ...(automaticos.length ? [`Já somado: ${automaticos.join(', ')}`] : [])]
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

/** Afortunado: um 1 do dano ou da cura pode ser rolado de novo, uma vez. */
function afortunado(dados: Dado[], id: string): Pick<Aviso, 'depois'> {
  const lados = ficha.agente && umParaRolar(ficha.agente, dados)
  if (!lados) return {}
  return { depois: [{ nome: `Afortunado: rolar o 1 do d${lados} de novo`, fazer: () => {
    if (!ehDaFicha(id)) return
    const r = rolarExpressao(`1d${lados}`)
    registrarRolagem({ kind: 'free', label: comTeste('Afortunado'), detail: r.detalhe, dice: converter(r.dados), modifier: 0, total: r.total, attack: null, damage: null, critical: false }, () => ({ texto: r.total > 1 ? `Some ${r.total - 1} ao resultado de antes.` : 'Saiu 1 de novo: nada muda.' }))
  } }] }
}

/** Rola ataque e dano. `conta` e `pago`: as habilidades de classe usadas nele, já pagas. */
export function rolarAtaqueDaFicha(ataque: Ataque, { conta, pago, daMesa }: { conta?: ContaDoUso; pago?: Saida; /** As condições já vêm contadas nos dados do ataque. */ daMesa?: boolean } = {}) {
  const agente = ficha.agente
  if (!agente) return
  const { id } = agente
  try {
    const noDano = gastarBonus('dano')
    const { r, atributo, automaticos, menos } = rolarOAtaque(agente, ataque, conta, daMesa, noDano ? [{ danoExtra: { dados: noDano.dados } }] : [])
    if (noDano) automaticos.push(noDano.nome)
    // Frase de Efeito só se paga no crítico.
    const volta = conta?.noCritico && !r.critico && pago?.devolver && !semMudarNada() ? conta.noCritico : null
    if (volta) {
      const { chave, sigla } = recursoDoGasto(agente)
      const devolverTudo = pago!.devolver!
      agente.resources[chave].current += volta.custo
      pago = { ...pago!, texto: `${pago!.texto} Sem crítico, ${volta.nome} não custou: +${volta.custo} ${sigla}.`, devolver: () => {
        ficha.agente!.resources[chave].current -= volta.custo
        devolverTudo()
      } }
    }
    const { r: teste, saida: doTeste } = comBonus(r.ataque, atributo)
    const saida = noDano ? comTextos(doTeste ? [doTeste.texto.replace(/\.$/, '')] : [], noDano.saida()) : doTeste
    const sorte = afortunado(r.dano.dados, id)
    const paga = pago
    const gastou = paga ? () => avisoDe(id, [paga, ...(saida ? [saida] : [])]) : aoGastarBonus(saida)
    const veneno = agente.scene.poisons.find((v) => v.attack === ataque.id && PERIGOS[v.key])
    // A mesa lê o veneno do detalhe e pede o teste a quem for atingido.
    const comVeneno = veneno ? ({ ...conta, textos: [...(conta?.textos ?? []), escreverVeneno(veneno.key)] } as ContaDoUso) : conta
    const doVeneno = (): Pick<Aviso, 'depois'> => {
      if (!veneno || !ehDaFicha(id) || ficha.somenteLeitura) return sorte
      const { nome, dt } = PERIGOS[veneno.key]
      return { depois: [{ nome: `Acertou: ${nome}, Fortitude DT ${dt}. Gastar`, fazer: () => ehDaFicha(id) && passarVeneno(ataque.id, '') }, ...(sorte.depois ?? [])] }
    }
    registrarRolagem(doAtaque(ataque, r, automaticos, teste, comVeneno, menos), gastou || sorte.depois || veneno ? () => ({ ...gastou?.(), ...doVeneno() }) : undefined)
  } catch (e) {
    erro(e, ataque.name || 'Ataque')
  }
}

/** Passa um veneno na arma, até acertar um ataque ou a cena acabar; '' = tira. */
export function passarVeneno(ataque: string, chave: string) {
  if (!ficha.agente || ficha.somenteLeitura) return
  const outros = ficha.agente.scene.poisons.filter((v) => v.attack !== ataque)
  ficha.agente.scene.poisons = chave ? [...outros, { attack: ataque, key: chave }].slice(-20) : outros
}

/** Manobra de combate: um teste de ataque corpo a corpo, sem dano, contra o do alvo. Sem ataque = desarmado. */
export function rolarManobra(chave: string, ataque: Ataque | null, daMesa = false) {
  const agente = ficha.agente
  const m = confrontoPor(chave)
  if (!agente || !m) return
  const { id } = agente
  const com = !ataque || semArma(chave) ? { ...novoAtaque(), name: 'desarmado', skill: 'luta', damage: '1', attackDice: ataque?.attackDice ?? 0 } : ataque
  const mais = bonusDeManobra(agente)
  try {
    const { r, atributo, automaticos, menos } = rolarOAtaque(agente, com, undefined, daMesa, mais ? [{ teste: mais }] : [])
    const { r: teste, saida } = comBonus(r.ataque, atributo)
    registrarRolagem(
      {
        kind: 'skill',
        label: `${m.nome}: ${nomePericia(com.skill)}`,
        detail: comMotivo(teste.detalhe, [com.name || 'Ataque', ...textosDosDescontos(menos), ...(mais ? ['Técnicas de Contenção +5'] : []), ...(automaticos.length ? [`Já somado: ${automaticos.join(', ')}`] : [])]),
        dice: converter(teste.dados),
        modifier: teste.bonus,
        total: teste.total,
        attack: null,
        damage: null,
        critical: false,
      },
      () => (ehDaFicha(id) ? avisoDe(id, [...(saida ? [saida] : []), { texto: 'Compare com Luta do alvo. No empate, rolem de novo.', devolver: null }]) : {}),
    )
  } catch (e) {
    erro(e, m.nome)
  }
}

/** Investida: +1d20 no ataque e −5 na Defesa até o próximo turno. */
export function rolarInvestida(ataque: Ataque, daMesa = false) {
  if (!ficha.agente) return
  rolarAtaqueDaFicha({ ...ataque, attackDice: ataque.attackDice + 1 }, { daMesa, pago: ligarNaCena('acao:investida') })
}

/** Golpe de misericórdia: crítico certo, e um d4 para saber se a vítima morre na hora. */
export function rolarMisericordia(ataque: Ataque) {
  const agente = ficha.agente
  if (!agente) return
  const { id } = agente
  try {
    // Todo resultado do d20 fica na margem: o crítico é automático, e o teste não vale.
    const { r, automaticos } = rolarOAtaque(agente, { ...ataque, critMargin: 1 })
    const d4 = rolarExpressao('1d4')
    const { dano } = r
    registrarRolagem(
      {
        kind: 'attack',
        label: `${ataque.name || 'Ataque'}, golpe de misericórdia`,
        detail: `Dano ${dano.detalhe} · CRÍTICO${automaticos.length ? ` · Já somado: ${automaticos.join(', ')}` : ''}${escreverTipos(r.partes)}`,
        dice: converter([...dano.dados, ...d4.dados]),
        modifier: 0,
        total: dano.total,
        attack: null,
        damage: dano.total,
        critical: true,
      },
      () => (ehDaFicha(id) ? avisoDe(id, [{ texto: `1d4 = ${d4.total}. ${morreNoGolpe(d4.total)}.`, devolver: null }]) : {}),
    )
  } catch (e) {
    erro(e, ataque.name || 'Ataque')
  }
}

/** Ataque com habilidades de classe (Ataque Especial, Eclético...): gasta o PE e rola. True = rolou. */
export async function rolarAtaqueCom(ataque: Ataque, uso: Uso, daMesa = false): Promise<boolean> {
  if (!ficha.agente) return false
  const conta = contaDoUso(ficha.agente, ataque.skill, uso, ataque)
  if (!conta.textos.length) {
    rolarAtaqueDaFicha(ataque, { daMesa })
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
  rolarAtaqueDaFicha(ataque, { conta, daMesa, pago: { ...comTextos(conta.textos, pago), seErrar: pago.devolver && conta.aoAcertar ? conta.aoAcertar : undefined } })
  return true
}

const comTeste = (rotulo: string) => (ficha.modoTeste ? `${rotulo} · teste` : rotulo)

/** O que o ritual com este rótulo faz em quem é atingido. */
function alvoDoRitual(rotulo: string, doSelo?: Ritual) {
  for (const r of [...(ficha.agente?.rituals.list ?? []), ...(doSelo ? [doSelo] : [])]) {
    for (const [i, forma] of FORMAS_RITUAL.entries()) {
      if (nomeDaForma(r, forma) !== rotulo) continue
      const id = ritualNoCatalogo(r)?.id ?? ''
      const area = areaDoRitual(id, i)
      if (area) return { pericia: lerResistencia(r.resistance)?.chave ?? null, soDepois: !!area.depois || (!area.partes && !area.opcoes) }
      const alvo = ritualNoAlvo(id, i)
      return alvo && { pericia: alvo.pericia, soDepois: dadosSoDepois(r, i) }
    }
  }
  return null
}

/** Ritual sem dano ao conjurar: a mesa recebe a DT, e o mestre rola por quem foi atingido. */
function anunciarRitual(rotulo: string, pericia: string | null, maisDt: number, dados: string, mais: number) {
  const dt = ficha.calc!.dtRituais + maisDt
  registrarRolagem(
    { kind: 'ritual', label: comTeste(rotulo), detail: `${pericia ? `${nomePericia(pericia)} para resistir` : 'DT do ritual'}${escreverDt(maisDt)}`, dice: [], modifier: 0, total: dt, attack: null, damage: null, critical: false },
    () => ({
      texto: pericia ? `DT ${dt} para resistir.` : `DT ${dt}.`,
      ...(dados.trim() && { outra: { nome: `Rolar ${dados}`, fazer: () => {
        const r = rolarExpressao(dados, { bonus: mais })
        registrarRolagem({ kind: 'free', label: rotulo.replace(/\s*\([^)]*\)$/, ''), detail: r.detalhe, dice: converter(r.dados), modifier: r.modificador, total: r.total, attack: null, damage: null, critical: false })
      } } }),
    }),
  )
}

function rolarRitual(dados: string, rotulo: string, mais: number, maisDt = 0, vida?: { fonte: string; regra: VidaDoRitual }, ritual?: Ritual) {
  const alvo = alvoDoRitual(rotulo, ritual)
  if (alvo && (!dados.trim() || alvo.soDepois)) return anunciarRitual(rotulo, alvo.pericia, maisDt, dados, mais)
  if (!dados.trim()) return
  const id = ficha.agente?.id
  const r = rolarExpressao(dados, { bonus: mais })
  // "Hemofagia (Normal)": o nome vem antes da forma.
  const cura = curaDoRitual(rotulo.replace(/\s*\([^)]*\)$/, ''))
  registrarRolagem({
    kind: 'ritual',
    label: comTeste(rotulo),
    // A mesa lê a DT a mais do fim do detalhe.
    detail: r.detalhe + escreverDt(maisDt),
    dice: converter(r.dados),
    modifier: r.modificador,
    total: r.total,
    attack: null,
    // Dados que só dão vida a quem conjura não são dano para ninguém na mesa.
    damage: vida && !vida.regra.porSer ? null : r.total,
    critical: false,
  }, cura && id ? () => {
    const quanto = cura === 'metade' ? Math.floor(r.total / 2) : r.total
    if (!ehDaFicha(id) || semMudarNada()) return { texto: `Cura ${quanto} de Vida.` }
    return { texto: cura === 'metade' ? 'Você recupera metade do dano causado.' : `Cura ${quanto} de Vida.`, outra: { nome: cura === 'metade' ? `Recuperar ${quanto}` : 'Curar em mim', fazer: () => ehDaFicha(id) && avisar({ tipo: 'info', titulo: rotulo, ...avisoDe(id, [ganhar('pv', quanto)]) }, 10_000) } }
  } : !vida || vida.regra.valor !== null || !id ? undefined : () => {
    if (!ehDaFicha(id)) return { texto: `A ficha foi fechada antes: some ${r.total} de vida temporária à mão.` }
    if (!vida.regra.porSer) return avisoDe(id, [ganharVida(vida.fonte, r.total)])
    const porSer = (): Pick<Aviso, 'texto' | 'outra'> => ({ texto: 'Vida temporária: some uma vez para cada ser atingido.', outra: { nome: `+${r.total} por um ser`, fazer: () => {
      if (!ehDaFicha(id)) return
      const { texto, acao } = avisoDe(id, [ganharVida(vida.fonte, r.total, false, true)])
      avisar({ tipo: 'info', titulo: vida.fonte, texto, acao, outra: porSer().outra }, 15_000)
    } } })
    return porSer()
  })
}

/** Vida temporária de um ritual ou poder, até o fim da cena. */
function ganharVida(fonte: string, quanto: number, soFisica = false, somar = false): Saida {
  const oque = `${quanto} de Vida temporária${soFisica ? ', só contra dano físico' : ''}`
  if (semMudarNada()) return { texto: `Ganharia ${oque}.`, devolver: null }
  const antes = copia(ficha.agente!.scene.tempPv)
  const depois = ganharTemporaria(antes, { source: fonte, amount: quanto, physical: soFisica }, somar)
  const veio = totalTemporaria(depois) - totalTemporaria(antes)
  ficha.agente!.scene.tempPv = depois
  if (!veio) return { texto: 'A Vida temporária desta fonte já era igual ou maior.', devolver: null }
  return { texto: `+${oque}, até o fim da cena.`, devolver: () => (ficha.agente!.scene.tempPv = antes) }
}

/** Vida temporária escrita à mão. */
export function adicionarVidaTemporaria(quanto: number, soFisica: boolean) {
  const agente = ficha.agente
  if (!agente || ficha.somenteLeitura || quanto <= 0) return
  agente.scene.tempPv = ganharTemporaria(agente.scene.tempPv, { source: soFisica ? 'Contra dano físico' : 'Temporária', amount: quanto, physical: soFisica }, true)
}

export function tirarVidaTemporaria(fonte: string) {
  if (ficha.agente && !ficha.somenteLeitura) ficha.agente.scene.tempPv = ficha.agente.scene.tempPv.filter((v) => v.source !== fonte)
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
async function pagar(nome: string, custo: number, conferirLimite: boolean, limiteAMais = 0, pagas = 1): Promise<Saida | null> {
  if (!ficha.agente) return null
  // Alquebrado: 1 PE a mais em cada habilidade ou ritual.
  const aMais = custo && ficha.agente.conditions.active.includes('alquebrado') && !ficha.semCondicoes.includes('alquebrado') ? pagas : 0
  custo += aMais
  const { id } = ficha.agente
  const { chave, sigla } = recursoDoGasto(ficha.agente)
  if (ficha.modoTeste || ficha.somenteLeitura) {
    return { texto: `${ficha.modoTeste ? 'Modo teste' : 'Somente leitura'}: nenhum ${sigla} foi gasto (custa ${custo}).`, devolver: null }
  }
  const tem = Math.max(0, ficha.agente.resources[chave].current) + totalDePontos(ficha.agente.scene)
  if (custo > tem) {
    const usar = await confirmar(`${nome} custa ${custo} ${sigla} e você tem ${tem}. Usando assim mesmo, você fica com 0.`, {
      titulo: `${sigla} insuficiente`,
      botao: 'Usar assim mesmo',
    })
    // Enquanto a pergunta estava aberta, a ficha pode ter sido trocada ou atualizada.
    if (!usar || !ehDaFicha(id)) return null
  }
  if (!custo) return { texto: `Usado sem gastar ${sigla}.`, devolver: null }
  const saida = tirarPontos(custo)
  const limite = (ficha.calc?.limitePe ?? 0) + limiteAMais
  const passou = conferirLimite && custo > limite ? ` Passa do seu limite de ${limite} ${sigla} por turno.` : ''
  return { ...saida, texto: `${saida.texto}${aMais ? ` Alquebrado: ${aMais} a mais.` : ''}${passou}` }
}

/** Tira do PE (ou PD) o que houver, primeiro dos temporários. */
function tirarPontos(custo: number): Saida {
  const { chave, sigla } = recursoDoGasto(ficha.agente!)
  const recurso = ficha.agente!.resources[chave]
  const { scene } = ficha.agente!
  const g = gastarPontos(scene, recurso.current, custo)
  scene.tempPe -= g.daCena
  scene.lastingPe -= g.dosQueFicam
  recurso.current = g.resta
  const sobra = totalDePontos(scene)
  return {
    texto: `−${g.daFicha + g.temporarios} ${sigla}${g.temporarios ? ` (${g.temporarios} ${plural(g.temporarios)})` : ''}, ficou com ${g.resta}${sobra ? ` e ${sobra} ${plural(sobra)}` : ''}.`,
    devolver: () => {
      ficha.agente!.resources[chave].current += g.daFicha
      ficha.agente!.scene.tempPe += g.daCena
      ficha.agente!.scene.lastingPe += g.dosQueFicam
    },
  }
}
const plural = (n: number) => (n > 1 ? 'temporários' : 'temporário')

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

/** Custo pago com Vida: a temporária não paga. */
function perderVida(quanto: number): Saida {
  const { pv } = ficha.agente!.resources
  const { gasto, resta } = contaDoGasto(pv.current, quanto)
  pv.current = resta
  return { texto: `−${gasto} de Vida, ficou com ${resta}.`, devolver: () => (ficha.agente!.resources.pv.current += gasto) }
}

/** Dano sofrido: gasta a vida temporária antes. */
function levarDano(quanto: number, fisico = true): Saida {
  const { resources, scene } = ficha.agente!
  const antes = copia(scene.tempPv)
  const { lista, segurou } = gastarVida(antes, resources.pv.current, quanto, fisico ? quanto : 0)
  if (!segurou) return perderVida(quanto)
  scene.tempPv = lista
  const saida = perderVida(quanto - segurou)
  const sobra = totalTemporaria(lista)
  return {
    texto: `−${segurou} de Vida temporária${sobra ? `, restam ${sobra}` : ', que acabou'}. ${quanto > segurou ? saida.texto : ''}`.trim(),
    devolver: () => {
      saida.devolver?.()
      ficha.agente!.scene.tempPv = antes
    },
  }
}

/** Tira Sanidade da ficha aberta; a perda permanente sai também do máximo. Com Determinação, tudo sai dos PD. */
function perderSanidade({ sanidade, permanente }: CustoDoParanormal, motivo = 'Custo do Paranormal'): Saida {
  const agente = ficha.agente!
  if (!sanidade && !permanente) return { texto: '', devolver: null }
  const comPD = agente.optionalRules.determination
  const quanto = comPD ? `mais ${sanidade + permanente} PD` : `${sanidade} de Sanidade${permanente ? ` e ${permanente} do máximo para sempre` : ''}`
  if (ficha.modoTeste || ficha.somenteLeitura) return { texto: `Perderia ${quanto}.`, devolver: null }
  if (comPD) {
    const saida = tirarPontos(sanidade + permanente)
    return { ...saida, texto: `${motivo}: ${saida.texto}` }
  }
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
  const acao = { nome: 'Desfazer', fazer: naFicha(() => [...devolver].reverse().forEach((d) => d())) }
  const errou = saidas.find((s) => s.seErrar)?.seErrar
  if (!errou) return { texto, acao }
  const { chave, sigla } = recursoDoGasto(ficha.agente!)
  return { texto, acao, outra: { nome: `Errei: devolver ${errou.custo} ${sigla}`, fazer: naFicha(() => (ficha.agente!.resources[chave].current += errou.custo)) } }
}

/** O teste de Ocultismo ao conjurar vale por escolha da ficha ou porque o mestre exige na campanha. */
export const fazTesteAoConjurar = () => ficha.testeExigido || !!ficha.agente?.optionalRules.ritualTest

/** O que a pessoa junta ao teste de Ocultismo de uma conjuração: habilidades e um ajuste à mão (aliado, mestre). */
export interface AjusteDoTeste {
  uso: Uso
  dados: number
  bonus: number
}
export const semAjuste = (): AjusteDoTeste => ({ uso: semUso(), dados: 0, bonus: 0 })

interface MaisDaConjuracao {
  teste?: AjusteDoTeste
  /** O que as etapas da conjuração complexa somam. Com ela, falhar no teste desperdiça o ritual. */
  complexa?: EfeitoComplexo
  /** Guarda o ritual no corpo ou na arma, em vez de conjurar. */
  guardar?: 'corpo' | 'arma' | null
  /** Como reação, em vez de dar vida temporária (Tela de Ruído): o dano que levou, ou null se não foi escrito. */
  reacao?: { sofrido: number | null }
  /** Quem recebe o que o ritual deixa somado, e em quê. */
  fica?: { emMim: boolean; escolhas?: Partial<EscolhasDoRitual> }
  /** Sede de Adrenalina: a perícia que falhou, refeita com Presença. */
  refazer?: 'acrobacia' | 'atletismo'
  /** Vem de um selo: só a forma avançada custa, e o selo se gasta. */
  selo?: { item: string; custo: number; maisDt: number; maisDados: number }
  /** O ritual funcionou: hora de contar à mesa quem recebeu. */
  aoValer?: () => void
  /** Quando os dados param. */
  aoFim?: (passou: boolean) => void
}

const agenteDaCena = (chave: string) => ficha.agente!.scene.effects.filter((x) => x === chave).length

/** Conjura: gasta o PE da forma, faz o teste de Ocultismo (se a ficha ou a campanha usam) e rola os dados dela. */
export async function usarRitual(ritual: Ritual, forma: FormaRitual, opcoes: string[] = [], { teste = semAjuste(), complexa, guardar = null, reacao, fica = { emMim: true }, refazer, selo, aoValer, aoFim }: MaisDaConjuracao = {}): Promise<boolean> {
  const nome = nomeDaForma(ritual, forma)
  try {
    // Dados escritos errado aparecem antes de gastar.
    if (ritual.forms[forma].trim()) rolarExpressao(ritual.forms[forma])
  } catch (e) {
    erro(e, nome)
    return false
  }
  if (!ficha.agente) return false
  const { id } = ficha.agente
  const semSelo = contaDoRitual(ficha.agente, ritual, forma, opcoes)
  const conta = selo ? { ...semSelo, pe: selo.custo, pv: 0, dtAMais: semSelo.dtAMais + selo.maisDt, maisDados: semSelo.maisDados + selo.maisDados } : semSelo
  const { custo } = conta
  const dtDoRitual = dtParaConjurar(ritual, custo)
  // Na conjuração complexa, até os rituais de Medo pedem o teste para funcionar.
  const testa = !!complexa || (fazTesteAoConjurar() && dtDoRitual !== null)
  const usos = testa ? contaDoUso(ficha.agente, 'ocultismo', teste.uso) : null
  const daVida = conta.pv ? await pagarComVida(nome, conta.pv) : null
  if (conta.pv && !daVida) return false
  const dosPontos = conta.pe + (usos?.custo ?? 0)
  const doEsforco = dosPontos || (!daVida && !selo) ? await pagar(nome, dosPontos, true, conta.limite + (complexa?.limite ?? 0), 1 + (usos?.pagas ?? 0)) : null
  if (!ehDaFicha(id) || (!doEsforco && !daVida && !(selo && !dosPontos))) return false
  if (!doEsforco && dosPontos) {
    // Desistiu na pergunta do PE: a Vida volta.
    daVida?.devolver?.()
    return false
  }
  const partes = [doEsforco, daVida, ritual.temporary === 'once' ? gastarEmprestado(ritual) : null, conta.dado ? { ...ligarNaCena(SOFISTICADO, agenteDaCena(SOFISTICADO) + 1), texto: '' } : null, conta.itens.length || selo ? gastarItens([...conta.itens, ...(selo ? [selo.item] : [])]) : null].filter((x) => !!x)
  const pago = comTextos([...conta.textos, ...(usos?.textos ?? [])], { texto: partes.map((x) => x.texto).filter(Boolean).join(' '), devolver: partes.some((x) => x.devolver) ? () => partes.forEach((x) => x.devolver?.()) : null })
  const pericia = ficha.calc?.pericias.ocultismo
  const doCatalisador = conta.dado === 'dt' ? rolarExpressao('1d6').total : 0
  const maisDt = conta.dtAMais + (complexa?.dt ?? 0) + doCatalisador
  const daForma = comMaisDados(ritual.forms[forma].trim(), conta.maisDados + (complexa?.maisDados ?? 0))
  const dados = conta.dado === 'dados' && daForma ? `${daForma}+1d6` : daForma
  const vida = vidaDoRitual(ritual, forma)
  const comReacao = reacao && vida?.reacao ? { ...reacao, segura: vida.reacao } : null
  const fonte = ritual.name || 'Ritual'
  const deixa = ritualQueFica(ritual, forma)
  const ligado = deixa && !semNada(deixa, fica.escolhas ?? {}) ? chaveDoRitual(deixa, ritual.element, fica.escolhas) : ''
  const sustentado = chaveSustentada(ritual, forma)
  const ligar = (): Saida[] => {
    if (comReacao) return []
    const efeito = !ligado ? [] : fica.emMim ? [ligarNaCena(ligado, deixa!.vezes)] : [{ texto: `Em quem recebeu: ${efeitoDaCena(ligado)!.resumo}.`, devolver: null }]
    return [...efeito, ...(sustentado ? [sustentar(sustentado)] : [])]
  }
  // Os dados de Amaldiçoar Arma são da arma, a cada ataque: não são rolados ao conjurar.
  const daArma = !!deixa?.arma && !!dados
  const rolar = () => {
    if (!daArma) rolarRitual(dados, nome, conta.dano, maisDt, vida ? { fonte, regra: vida } : undefined, ritual)
    aoValer?.()
    if (refazer && !comReacao && ehDaFicha(id)) rolarPericia(refazer, 0, `${fonte}, de novo`, { atributo: 'PRE' })
  }
  /** O que o ritual faz na própria ficha, sem dados. */
  const naFicha = () => (comReacao ? [segurarDano(comReacao.segura, comReacao.sofrido), ...(vida!.valor === 0 && !semMudarNada() ? [ficarCom('atordoado')] : [])] : [...(vida?.valor ? [ganharVida(fonte, vida.valor, vida.soFisica)] : []), ...ligar()])
  const lembretes = [...(complexa?.aoPassar ?? []), ...(maisDt ? [`+${maisDt} na DT para resistir`] : [])]
  const lembrar = lembretes.length ? [{ texto: `${lembretes.join('. ')}.`, devolver: null }] : []
  const naAntena = (): Saida => comTextos(["Guardado n'A Antena, sem prender PE"], { ...guardarRitual({ name: nome, element: ritual.element, dice: somarNaExpressao(dados, conta.dano), dt: maisDt, cost: 0, note: NA_ANTENA, inWeapon: true }), texto: '' })
  if (!testa || !pericia) {
    if (!conta.guarda) rolar()
    // Rituais de Medo não têm teste: a perda é certa.
    const medo = fazTesteAoConjurar() && dtDoRitual === null ? [perderSanidade(custoDoParanormal(ritual, forma, custo, 0))] : []
    avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, [pago, ...(conta.guarda ? [naAntena()] : naFicha()), ...medo, ...lembrar]) }, medo.length ? 10_000 : undefined)
    aoFim?.(true)
    return true
  }
  const dt = 20 + custo + (complexa?.dtOcultismo ?? 0)
  const efeitos = usos?.efeitos ?? []
  const somar = (campo: 'teste' | 'dados') => efeitos.reduce((t, e) => t + (e[campo] ?? 0), 0)
  const usada = usos?.pericia ? ficha.calc!.pericias[usos.pericia] : pericia
  const atributo = usos?.atributo ?? usada.atributo
  const menosNoTeste = descontos({ atributo, pericia: usos?.pericia ?? 'ocultismo' })
  const valor = ficha.calc!.atributos[atributo] + usada.dados + somaDosDescontos(menosNoTeste) + somar('dados') + teste.dados + (complexa?.dados ?? 0)
  let rolado = rolarTeste(valor, usada.bonus + somar('teste') + (usos?.bonusTeste ?? 0) + teste.bonus + (complexa?.bonus ?? 0))
  const oCaos = teste.uso.opcoes.includes(ID_CAOS) && usos?.textos.some((t) => t.startsWith('Valer-se')) ? rolado.dados.at(-1)!.valor : null
  if (usos) rolado = somarDados(rolado, usos).r
  const { r, saida: bonus } = comBonus(rolado, atributo)
  const passou = r.total >= dt
  const preco = custoDoParanormal(ritual, forma, custo, r.total - (dt - 20 - custo))
  const motivos = [...textosDosDescontos(menosNoTeste), ...(usos?.textos ?? []), ...(complexa?.motivos ?? []), ...(teste.dados || teste.bonus ? [`Ajuste: ${[teste.dados && `${comSinal(teste.dados)}d20`, teste.bonus && comSinal(teste.bonus)].filter(Boolean).join(' e ')}`] : [])]
  registrarRolagem(
    {
      kind: 'skill',
      label: comTeste(`Ocultismo, DT ${dt}: ${passou ? 'passou' : 'falhou'}`),
      detail: `${r.detalhe}${motivos.map((m) => ` · ${m}`).join('')}`,
      dice: converter(r.dados),
      modifier: r.bonus,
      total: r.total,
      attack: null,
      damage: null,
      critical: r.natural === 20,
    },
    // A Sanidade só sai quando os dados param, para não contar o resultado antes deles.
    () => {
      if (!ehDaFicha(id)) return { texto: preco.sanidade ? `A ficha foi fechada antes: tire ${preco.sanidade} de Sanidade à mão${preco.permanente ? ' e 1 do máximo' : ''}.` : pago.texto }
      const funciona = passou || !complexa
      const guardado = funciona && conta.guarda ? [naAntena()] : funciona && guardar ? [guardarRitual({ name: nome, element: ritual.element, dice: somarNaExpressao(dados, conta.dano), dt: maisDt, cost: custo, note: complexa?.aoPassar.join('. ') ?? '', inWeapon: guardar === 'arma' })] : []
      const acontece = funciona && !guardar && !conta.guarda
      if (acontece) queueMicrotask(rolar)
      const cura = passou && complexa?.cura ? [curarComDados(complexa.cura)] : []
      const caos = oCaos === null ? [] : [pagarOCaos(oCaos, passou)]
      const aviso = avisoDe(id, [...(funciona ? [] : [{ texto: 'O ritual não funcionou, e o custo foi pago.', devolver: null }]), pago, perderSanidade(preco), ...(acontece ? naFicha() : []), ...guardado, ...cura, ...caos, ...(bonus ? [bonus] : []), ...(funciona && !guardar ? lembrar : [])])
      queueMicrotask(() => aoFim?.(passou))
      return { ...aviso, texto: `${nome}. ${aviso.texto}` }
    },
  )
  return true
}

/** Resistência contra um dano só. Sem o dano escrito, a pessoa faz a conta. */
function segurarDano(segura: number, sofrido: number | null): Saida {
  if (!sofrido) return { texto: `Resistência ${segura}, só contra este dano.`, devolver: null }
  const resta = Math.max(0, sofrido - segura)
  const texto = `De ${sofrido} para ${resta} de dano`
  return semMudarNada() || !resta ? { texto: `${texto}.`, devolver: null } : comTextos([texto], levarDano(resta))
}

const comSinal = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)
const somarNaExpressao = (dados: string, mais: number) => (dados && mais ? `${dados}${mais > 0 ? '+' : ''}${mais}` : dados)
const semMudarNada = () => ficha.modoTeste || ficha.somenteLeitura

/** O ritual dado por Canalizar o Medo sai da ficha depois de usado. */
function gastarEmprestado(ritual: Ritual): Saida {
  if (semMudarNada()) return { texto: '', devolver: null }
  const lugar = ficha.agente!.rituals.list.findIndex((r) => r.id === ritual.id)
  if (lugar < 0) return { texto: '', devolver: null }
  const [tirado] = ficha.agente!.rituals.list.splice(lugar, 1)
  return { texto: 'O ritual que você recebeu foi usado e saiu da ficha.', devolver: () => ficha.agente!.rituals.list.splice(lugar, 0, tirado) }
}

/** Gasta uma unidade de cada item. */
function gastarItens(ids: string[]): Saida {
  if (semMudarNada()) return { texto: '', devolver: null }
  const nomes: string[] = []
  // A última unidade tira o item da lista: a ficha não aceita quantidade zero.
  const voltas = ids.flatMap((id) => {
    const lista = ficha.agente!.inventory.items
    const lugar = lista.findIndex((i) => i.id === id)
    if (lugar < 0) return []
    const item = lista[lugar]
    nomes.push(item.name)
    if (item.qty > 1) {
      item.qty--
      return () => {
        const i = itemDaFicha(id)
        if (i) i.qty++
      }
    }
    const [tirado] = lista.splice(lugar, 1)
    return () => ficha.agente!.inventory.items.splice(lugar, 0, tirado)
  })
  return { texto: `Gasto: ${nomes.join(' e ')}.`, devolver: () => voltas.reverse().forEach((volta) => volta()) }
}

function curarComDados(dados: string): Saida {
  const { total } = rolarExpressao(dados)
  return semMudarNada() ? { texto: `Recuperaria ${total} de Vida.`, devolver: null } : ganhar('pv', total)
}

/** Valer-se do Caos: o dado a mais baixo, ou a falha no teste, custa 1d4 de Sanidade. */
function pagarOCaos(dado: number, passou: boolean): Saida {
  if (passou && dado > limiteDoCaos(ficha.agente!)) return { texto: `Valer-se do Caos: o dado a mais deu ${dado}, sem perda.`, devolver: null }
  const saida = perderSanidade({ dt: null, passou: false, sanidade: rolarExpressao('1d4').total, permanente: 0 }, 'Valer-se do Caos')
  return { ...saida, texto: saida.texto.startsWith('Valer-se') ? saida.texto : `Valer-se do Caos: ${saida.texto}` }
}

function guardarRitual(dados: Omit<RitualPreparado, 'id'>): Saida {
  if (semMudarNada()) return { texto: 'Ficaria guardado.', devolver: null }
  const novo = { ...dados, id: crypto.randomUUID() }
  ficha.agente!.rituals.prepared.push(novo)
  return { texto: `Guardado ${dados.inWeapon ? 'na arma' : 'no corpo'}. Os ${dados.cost} pontos só voltam depois de soltar.`, devolver: () => tirarPreparado(novo.id) }
}

function tirarPreparado(id: string) {
  const { rituals } = ficha.agente!
  rituals.prepared = rituals.prepared.filter((x) => x.id !== id)
}

/** Solta um ritual guardado: rola os dados dele, sem gastar de novo. */
export function soltarRitual(r: RitualPreparado) {
  const agente = ficha.agente
  if (!agente || ficha.somenteLeitura) return
  if (!ficha.modoTeste) tirarPreparado(r.id)
  const guardado = vidaPeloNome(agente.rituals.list, r.name)
  // Os dados de Amaldiçoar Arma são da arma.
  if (!/^amaldicoar arma \(/.test(semAcento(r.name))) rolarRitual(r.dice, r.name, 0, r.dt, guardado ? { fonte: guardado.ritual.name, regra: guardado.vida } : undefined)
  const vida = guardado?.vida.valor ? [ganharVida(guardado.ritual.name, guardado.vida.valor, guardado.vida.soFisica)] : []
  const deixa = agente.rituals.list.flatMap((x) => FORMAS_RITUAL.flatMap((f) => (nomeDaForma(x, f) === r.name ? [{ x, fica: ritualQueFica(x, f) }] : [])))[0]
  if (deixa?.fica) vida.push(ligarNaCena(chaveDoRitual(deixa.fica, deixa.x.element), deixa.fica.vezes))
  const antes = { ...r }
  avisar({ tipo: 'info', titulo: r.name, ...avisoDe(agente.id, [{ texto: [r.note, r.dt ? `+${r.dt} na DT para resistir` : '', 'Solto. Os pontos gastos nele já podem voltar'].filter(Boolean).join('. ') + '.', devolver: ficha.modoTeste ? null : () => ficha.agente!.rituals.prepared.push(antes) }, ...vida]) })
}

/** Rola um dano que cai em quem conjurou (os desastres) e tira da ficha: Vida, ou Sanidade (PD) no dano mental. */
export function sofrerDano(nome: string, dados: string, em: 'pv' | 'mental') {
  const agente = ficha.agente
  if (!agente || !ficha.calc) return
  const { id } = agente
  const r = rolarExpressao(dados)
  const segura = em === 'mental' ? Math.max(resistenciaMental(agente), ficha.calc.mental) : 0
  const total = Math.max(0, r.total - segura)
  registrarRolagem(
    { kind: 'free', label: nome, detail: r.detalhe, dice: converter(r.dados), modifier: r.modificador, total: r.total, attack: null, damage: null, critical: false },
    () => {
      if (!ehDaFicha(id)) return { texto: 'A ficha foi fechada antes: tire o dano à mão.' }
      const saida = em === 'mental' ? perderSanidade({ dt: null, passou: false, sanidade: total, permanente: 0 }, nome) : semMudarNada() ? { texto: `Perderia ${total} de Vida.`, devolver: null } : levarDano(total, false)
      return avisoDe(id, [...(segura ? [{ texto: `A resistência mental segurou ${Math.min(segura, r.total)}.`, devolver: null }] : []), saida])
    },
  )
}

/** Aplica o que um perigo fez: o dano já rolado, as condições e como ele continua na ficha. */
const emRodadas = (n: number) => `${n} ${n === 1 ? 'rodada' : 'rodadas'}`

function aplicarPerigo(chave: string, d: DepoisDoTeste, dano: { total: number; detalhe: string } | null): Saida[] {
  const agente = ficha.agente!
  const p = perigoDe(chave)!
  const saidas: Saida[] = []
  const semTipo = !d.golpe?.tipo || d.golpe.semResistencia
  const conta = dano && danoQuePassa(dano.total, semTipo ? [] : partesDoRitual(dano.total, d.golpe!.tipo!.split(' + ')), defesasNaFicha(agente), d.metade)
  // Sem tipo, é perda de Vida: resistência nenhuma segura.
  const passou = !dano ? 0 : semTipo ? (d.metade ? Math.floor(dano.total / 2) : dano.total) : conta!.valor
  const mental = d.golpe?.tipo === 'Mental' || !!d.golpe?.zeraSanidade
  const valor = mental ? 0 : d.golpe?.deixaUm ? Math.min(passou, Math.max(0, agente.resources.pv.current - 1)) : passou
  const comoFoi = dano ? `${dano.detalhe}${d.metade ? ', metade' : ''}${d.golpe?.tipo && conta!.motivos.length ? `, ${conta!.motivos.join(', ')}` : ''}.` : ''
  const texto = (oque: string) => saidas.push({ texto: oque, devolver: null })
  if (semMudarNada()) {
    if (dano) texto(`Perderia ${valor} de Vida.`)
    if (d.golpe?.condicoes) texto(`Ficaria ${d.golpe.condicoes.map((c) => nomeCondicao(c).toLowerCase()).join(', ')}.`)
    return [...saidas, { texto: d.golpe?.texto ?? '', devolver: null }]
  }
  const antes = copia({ hazards: agente.hazards, conditions: agente.conditions })
  if (dano) {
    texto(comoFoi)
    if (valor) saidas.push(d.golpe?.tipo ? levarDano(valor, conta!.fisico > 0) : perderVida(valor))
  }
  if (mental) {
    const recurso = agente.optionalRules.determination ? 'pd' : 'san'
    const tem = Math.max(0, agente.resources[recurso].current)
    const sai = d.golpe!.zeraSanidade ? tem : Math.min(tem, Math.max(0, passou - Math.max(resistenciaMental(agente), ficha.calc!.mental)))
    if (sai) saidas.push(perderSanidade({ dt: null, passou: false, sanidade: sai, permanente: 0 }, p.nome))
  }
  if (d.golpe?.metadeDaVida) saidas.push(perderVida(Math.floor(Math.max(0, agente.resources.pv.current) / 2)))
  if (d.golpe?.derruba) saidas.push(perderVida(Math.max(0, agente.resources.pv.current)))
  let perdeu = 0
  if (d.tiraDoMaximo && d.fica) {
    perdeu = rolarExpressao(d.tiraDoMaximo).total
    d.fica.lost += perdeu
  }
  for (const c of d.saem) mudarCondicaoNaFicha(agente.conditions, c, false)
  const novas = [...(d.golpe?.condicoes ?? []), ...(d.golpe?.derruba ? ['morrendo', 'inconsciente'] : [])].filter((c) => !condicoesDaFicha(agente.conditions).includes(c))
  for (const c of novas) mudarCondicaoNaFicha(agente.conditions, c, true)
  if (d.fica) d.fica.conditions = [...d.fica.conditions.filter((c) => !d.saem.includes(c)), ...novas]
  agente.hazards = trocarPerigo(agente.hazards, chave, d.fica)
  const vida = agente.resources.pv.current
  if (perdeu) agente.resources.pv.current = Math.min(vida, Math.max(0, calcular(agente).pv.max))
  const caiu = vida - agente.resources.pv.current
  const nomes = (lista: string[]) => lista.map((c) => nomeCondicao(c).toLowerCase()).join(' e ')
  saidas.push({
    texto: [
      novas.length ? `Ficou ${nomes(novas)}${d.golpe?.dura ? ` por ${emRodadas(rolarExpressao(d.golpe.dura).total)}` : ''}.` : '',
      d.golpe?.some ? `Fora da cena por ${emRodadas(rolarExpressao(d.golpe.some).total)}.` : '',
      d.saem.length ? `Saiu de ${nomes(d.saem)}.` : '',
      perdeu ? `−${perdeu} de Vida máxima.` : '',
      d.golpe?.texto,
      d.curou ? (antes.hazards.some((h) => h.key === chave) ? 'Curou-se da doença.' : 'Resistiu à doença.') : '',
      d.fica && p.grupo === 'doenca' ? (d.golpe ? `Estágio ${d.fica.stage}: no fim de cada cena, teste de novo.` : 'Não piorou. Falta passar em mais um teste.') : '',
      !d.golpe && !d.curou && p.grupo !== 'doenca' ? 'Passou: nada acontece.' : '',
    ].filter(Boolean).join(' '),
    devolver: () => {
      const f = ficha.agente!
      f.hazards = antes.hazards
      f.conditions = antes.conditions
      f.resources.pv.current += caiu
    },
  })
  return saidas
}

const defesasNaFicha = (agente: Agente) => {
  const d = defesasDaFicha(agente)
  return { ...d, resistencias: [...d.resistencias, ...ficha.calc!.resistencias] }
}

/** Expõe a ficha a um perigo, ou passa para a vez seguinte de um que já está nela. */
export function enfrentarPerigo(chave: string, { ajuda = 0, metros = 0, agua = false }: { ajuda?: number; metros?: number; agua?: boolean } = {}) {
  const agente = ficha.agente
  const p = perigoDe(chave)
  if (!agente || !p || ficha.somenteLeitura) return
  const { id } = agente
  const antes = agente.hazards.find((h) => h.key === chave)
  const depois = (passou: boolean, margem = 0) => enfrentar(chave, antes ? copia(antes) : undefined, passou, (dados) => rolarExpressao(dados).total, margem)
  const dt = dtDoPerigo(chave, antes)
  if (dt !== null) {
    rolarPericia(periciaDoPerigo(p, antes)!, ajuda, p.nome, { dt, aoFim: (passou, total) => {
      const d = depois(passou, total - dt)
      const r = d.golpe?.dano ? rolarExpressao(d.golpe.dano) : null
      return aplicarPerigo(chave, d, r && { total: r.total, detalhe: `${d.golpe!.dano}: ${r.total}${d.golpe!.tipo ? ` de ${d.golpe!.tipo.toLowerCase()}` : ''}` })
    } })
    return
  }
  const d = depois(false)
  const dados = p.altura ? `${dadosDaQueda(metros, agua)}d6` : d.golpe?.dano
  if (!dados || dados === '0d6') return avisar({ tipo: 'info', titulo: p.nome, texto: 'Sem dano.' })
  const r = rolarExpressao(dados)
  registrarRolagem(
    { kind: 'free', label: comTeste(p.altura ? `Queda de ${String(metros).replace('.', ',')} m` : p.nome), detail: r.detalhe, dice: converter(r.dados), modifier: r.modificador, total: r.total, attack: null, damage: null, critical: false },
    () => (ehDaFicha(id) ? avisoDe(id, aplicarPerigo(chave, d, { total: r.total, detalhe: `${dados}: ${r.total}${d.golpe?.tipo ? ` de ${d.golpe.tipo.toLowerCase()}` : ''}` })) : { texto: 'A ficha foi fechada antes: tire o dano à mão.' }),
  )
}

/** O perigo acabou ou a doença foi curada: saem ele e as condições que vieram dele. */
export function sairDoPerigo(chave: string) {
  const agente = ficha.agente
  const e = agente?.hazards.find((h) => h.key === chave)
  if (!agente || !e || ficha.somenteLeitura) return
  const antes = copia({ hazards: agente.hazards, conditions: agente.conditions })
  agente.hazards = agente.hazards.filter((h) => h.key !== chave)
  for (const c of e.conditions) mudarCondicaoNaFicha(agente.conditions, c, false)
  avisar({ tipo: 'info', titulo: perigoDe(chave)?.nome ?? 'Perigo', ...avisoDe(agente.id, [{ texto: e.conditions.length ? `Acabou. Saiu de ${e.conditions.map((c) => nomeCondicao(c).toLowerCase()).join(' e ')}.` : 'Acabou.', devolver: () => {
    ficha.agente!.hazards = antes.hazards
    ficha.agente!.conditions = antes.conditions
  } }]) })
}

/** Perde 1 de um atributo para sempre e fica com a condição: os desastres de ritual desconhecido. */
export function sofrerPerda(nome: string, atributo: Atributo, condicao: string) {
  const agente = ficha.agente
  if (!agente || semMudarNada()) return
  const antes = agente.attributes[atributo]
  const ativas = [...agente.conditions.active]
  agente.attributes[atributo] = Math.max(0, antes - 1)
  agente.conditions.active = comCondicao(ativas, condicao, true)
  avisar({ tipo: 'info', titulo: nome, ...avisoDe(agente.id, [{ texto: `${NOMES_ATRIBUTOS[atributo]}: de ${antes} para ${agente.attributes[atributo]}. ${nomeCondicao(condicao)} até o fim da cena.`, devolver: () => {
    ficha.agente!.attributes[atributo] = antes
    if (!ativas.includes(condicao)) ficha.agente!.conditions.active = comCondicao(ficha.agente!.conditions.active, condicao, false)
  } }]) }, 15_000)
}

/** O desastre de quem falha num ritual desconhecido: 1d8, à vista no registro. */
export function rolarDesastre(ritual: Ritual, aoParar: (d: Desastre) => void) {
  const agente = ficha.agente
  const r = rolarExpressao('1d8')
  const d = desastre(r.total, ritual, agente?.nex ?? 5, ficha.calc?.dtRituais ?? 10)
  registrarRolagem({ kind: 'free', label: comTeste(`Desastre paranormal: ${d.nome}`), detail: r.detalhe, dice: converter(r.dados), modifier: 0, total: r.total, attack: null, damage: null, critical: false }, () => {
    aoParar(d)
    return { texto: d.texto }
  })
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
export async function usarAcao(h: Habilidade, b: BotaoDaHabilidade, danoSofrido = 0): Promise<boolean> {
  const id = ficha.agente?.id
  const usou = await fazerAcao(h, b, danoSofrido)
  // Em teste, ou só olhando, nada vai para os aliados.
  return usou && ehDaFicha(id ?? '') && !ficha.modoTeste && !ficha.somenteLeitura
}

/** Conta a ação a mais e anota o uso das que têm limite. Repetida, avisa e continua. */
function marcarUso(h: Habilidade, b: BotaoDaHabilidade): Saida[] {
  if (semMudarNada()) return []
  const nome = nomeDaHabilidade(h)
  const naMesa = !!daVez.chave
  const vez = daVez.chave
  const daMesmaVez = () => daVez.chave === vez
  if (b.ganha && naMesa) ganharAcao(b.ganha)
  const devolverAcao = () => b.ganha && naMesa && daMesmaVez() && ganharAcao(b.ganha, -1)
  if (b.limite === 'cena') {
    const marca = marcaDeUso(nome)
    const repetida = ficha.agente!.scene.effects.includes(marca)
    if (!repetida) ficha.agente!.scene.effects.push(marca)
    return [{ texto: repetida ? 'Já tinha usado nesta cena.' : '', devolver: () => {
      devolverAcao()
      if (!repetida) ficha.agente!.scene.effects = ficha.agente!.scene.effects.filter((x) => x !== marca)
    } }]
  }
  const repetida = naMesa && b.limite === 'rodada' && daVez.usadas.includes(nome)
  if (naMesa && b.limite === 'rodada' && !repetida) daVez.usadas.push(nome)
  if (!repetida && !(b.ganha && naMesa)) return []
  return [{ texto: repetida ? 'Já tinha usado nesta rodada.' : '', devolver: () => {
    devolverAcao()
    if (!repetida && daMesmaVez()) daVez.usadas = daVez.usadas.filter((x) => x !== nome)
  } }]
}

async function fazerAcao(h: Habilidade, b: BotaoDaHabilidade, danoSofrido: number): Promise<boolean> {
  const nome = nomeBonito(h) || 'Habilidade'
  // Dano menor que 2 não tem metade a tirar, mas a pessoa decide se paga.
  const pago = await pagar(nome, b.custo, false)
  const id = ficha.agente?.id
  if (!pago || !id) return false
  const semMudar = ficha.modoTeste || ficha.somenteLeitura
  // Sem custo, não há o que dizer sobre o PE.
  const pagos = [...marcarUso(h, b), ...(b.custo ? [pago] : []), ...(b.pp && !semMudar ? [gastarPossessao(b.pp)] : []), ...(b.sanMax ? [perderSanidade({ dt: null, passou: false, sanidade: 0, permanente: b.sanMax }, nome)] : []), ...(b.san1 ? [perderSanidade({ dt: null, passou: false, sanidade: rolarExpressao(b.san1).total, permanente: 0 }, nome)] : [])]
  const dizer = (saida: Saida) => (avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, [...pagos, saida]) }, 10_000), true)
  if (b.faz === 'metade' && b.menos) {
    const resta = Math.max(0, danoSofrido - b.menos)
    const antes = [...ficha.agente!.scene.effects]
    if (!semMudar && b.usos) ficha.agente!.scene.effects = [...antes, b.usos]
    const aviso = avisoDe(id, [...pagos, { texto: `De ${danoSofrido} para ${resta} de dano.`, devolver: semMudar ? null : () => (ficha.agente!.scene.effects = antes) }])
    // O dano pode ser mental: aí sai da Sanidade, e a pessoa tira à mão.
    const tirar = { nome: `Tirar ${resta} da Vida`, fazer: () => ehDaFicha(id) && avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, [levarDano(resta, false)]) }, 10_000) }
    avisar({ tipo: 'info', titulo: nome, ...aviso, ...(resta && !semMudar ? { outra: tirar } : {}) }, 10_000)
    return true
  }
  if (b.faz === 'metade') {
    const resta = Math.floor(danoSofrido / 2)
    return dizer(semMudar ? { texto: `De ${danoSofrido} para ${resta} de dano.`, devolver: null } : comTextos([`De ${danoSofrido} para ${resta} de dano`], levarDano(resta)))
  }
  if (b.faz === 'teste') {
    const dt = b.dt + (b.dtDado ? rolarExpressao(b.dtDado).total : 0)
    const depois = (c: Consequencia): Saida[] => [
      { texto: `${c.texto}.`, devolver: null },
      ...(c.san ? [perderSanidade({ dt: null, passou: false, sanidade: rolarExpressao(c.san).total, permanente: 0 }, nome)] : []),
      ...(c.cena ? [ligarNaCena(c.cena)] : []),
    ]
    rolarPericia(b.pericia, 0, nome, {
      dt,
      aoFim: (passou, total) => [...pagos, ...(passou && b.tatica ? [guardarTatica(3 + Math.floor((total - dt) / 5), b.tatica)] : depois(passou ? b.passa : b.falha))],
    })
    return true
  }
  if (b.faz === 'ajuda' && b.daTatica) {
    if (semMudar) return dizer({ texto: 'Daria um dado de tática.', devolver: null })
    ficha.agente!.restBonuses.tactics--
    return dizer({ texto: `Deu um dado de tática. Você fica com ${ficha.agente!.restBonuses.tactics}.`, devolver: () => ficha.agente!.restBonuses.tactics++ })
  }
  if (b.faz === 'guarda') return dizer(semMudar ? { texto: 'Guardaria o bônus.', devolver: null } : guardarBonus(b.bonus, 1))
  // A janela do catálogo é que escolhe o item.
  if (b.faz === 'item' || b.faz === 'empresta') return false
  if (b.faz === 'alvo') {
    const { partes, lembrete = '' } = PODERES_NO_ALVO[b.nome]
    const resiste = b.dt === null ? lembrete : `${comoResiste(partes, b.dt)}. ${lembrete}`
    const dano = /^\d+d\d+/.exec(partes)?.[0]
    const r = dano ? rolarExpressao(dano) : null
    registrarRolagem(
      { kind: 'free', label: comTeste(b.nome), detail: r?.detalhe ?? comoResiste(partes, b.dt ?? 0), dice: r ? converter(r.dados) : [], modifier: 0, total: r?.total ?? b.dt ?? 0, attack: null, damage: r?.total ?? null, critical: false },
      () => (ehDaFicha(id) ? avisoDe(id, [{ texto: resiste, devolver: null }, ...pagos]) : { texto: resiste }),
    )
    return true
  }
  if (b.faz === 'entra') return dizer(entrarEm(b.condicoes))
  if (b.faz === 'limpa') {
    const saiu = sairDe(b.condicoes)
    return dizer(saiu.texto ? saiu : { texto: 'Nenhuma dessas condições estava na ficha.', devolver: null })
  }
  if (b.faz === 'ajuda') return dizer({ texto: 'O bônus é dos aliados.', devolver: null })
  if (b.faz === 'sacrifica') {
    if (semMudar) return dizer({ texto: b.texto, devolver: null })
    const { id: qual } = h
    const mudar = (n: number) => {
      const a = ficha.agente!.abilities.find((x) => x.id === qual)
      if (!a) return
      const alvo = `${b.recurso}.max` as const
      const total = a.automation.filter((x) => x.target === alvo).reduce((t, x) => t + x.flat, 0) + n
      a.automation = [...a.automation.filter((x) => x.target !== alvo), ...(total ? [{ target: alvo, perNex: 0, flat: total }] : [])]
    }
    mudar(-1)
    return dizer({ texto: `${b.texto} O máximo caiu 1.`, devolver: () => mudar(1) })
  }
  if (b.faz === 'avisa') return dizer({ texto: b.texto, devolver: null })
  if (b.faz === 'atributo') return rolarAtributo(b.atributo, nome, b.dt, pagos), true
  if (b.faz === 'cena') {
    const chave = b.chave ?? nomeDaHabilidade(h)
    if (semMudar) return dizer({ texto: 'Valeria até o fim da cena.', devolver: null })
    const antes = [...ficha.agente!.scene.effects]
    ficha.agente!.scene.effects = [...antes.filter((x) => b.chave || x !== chave), ...Array<string>(b.forca).fill(chave)]
    return dizer({ texto: 'Já somado na ficha. Tire em "Nesta cena" quando acabar.', devolver: () => (ficha.agente!.scene.effects = antes) })
  }
  if (b.faz === 'temporarios' && !b.dados.includes('d')) {
    if (semMudar) return dizer({ texto: `Ganharia ${b.dados} ${recursoDoGasto(ficha.agente!).sigla} temporários.`, devolver: null })
    const pe = ganharTemporarios(Number(b.dados), b)
    const vida = b.comVida ? ganharVida(nome, Number(b.dados)) : null
    return dizer(vida ? { texto: `${pe.texto} ${vida.texto}`, devolver: () => (pe.devolver?.(), vida.devolver?.()) } : pe)
  }
  if (b.faz === 'vida' && !b.dados.includes('d')) return dizer(semMudar ? { texto: `Ganharia ${b.dados} de Vida temporária.`, devolver: null } : ganharVida(nome, Number(b.dados)))
  if (b.faz === 'fica1') return dizer(semMudar ? { texto: `Ficaria com 1 de ${NOMES_RECURSOS[b.recurso]}.`, devolver: null } : ficarCom1(b.recurso, b.pv ?? 0))
  if (b.faz === 'cura' && b.quem === 'mim' && !b.dados.includes('d')) return dizer(semMudar ? { texto: `Cura ${b.dados}.`, devolver: null } : ganhar(b.recurso === 'pe' ? recursoDoGasto(ficha.agente!).chave : b.recurso, b.ateMetade ? Math.max(0, Math.min(Number(b.dados), Math.floor(ficha.calc!.pv.max / 2) - ficha.agente!.resources.pv.current)) : Number(b.dados)))
  const r = rolarExpressao(b.dados)
  registrarRolagem(
    { kind: 'free', label: comTeste(nome), detail: r.detalhe, dice: converter(r.dados), modifier: r.modificador, total: r.total, attack: null, damage: null, critical: false },
    () => {
      if (!ehDaFicha(id)) return { texto: 'A ficha foi fechada antes: some o resultado à mão.' }
      if (b.faz === 'rola') return avisoDe(id, [...pagos, { texto: b.diz(r.total), devolver: null }])
      if (b.faz === 'vida') return avisoDe(id, [...pagos, semMudar ? { texto: `Ganharia ${r.total} de Vida temporária.`, devolver: null } : ganharVida(nome, r.total)])
      if (b.faz === 'temporarios') return avisoDe(id, [...pagos, semMudar ? { texto: `Ganharia ${r.total} ${recursoDoGasto(ficha.agente!).sigla} temporários.`, devolver: null } : ganharTemporarios(r.total, b)])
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
  return true
}

/** Pontos de possessão da trilha Possuído; menos que zero = recupera. */
function gastarPossessao(quantos: number): Saida {
  const antes = ficha.agente!.possession
  ficha.agente!.possession = Math.max(0, antes + quantos)
  const resta = pontosDePossessao(ficha.agente!) - ficha.agente!.possession
  return { texto: quantos > 0 ? `Gastou ${quantos} de possessão, restam ${resta}.` : `Recuperou ${-quantos} de possessão.`, devolver: () => (ficha.agente!.possession = antes) }
}

/** Tática de Abordagem: os dados do plano novo, no lugar dos que sobraram do anterior. */
function guardarTatica(quantos: number, lados: number): Saida {
  if (semMudarNada()) return { texto: `Ganharia ${quantos}d${lados} de tática.`, devolver: null }
  const { tactics, tacticsDie } = ficha.agente!.restBonuses
  Object.assign(ficha.agente!.restBonuses, { tactics: quantos, tacticsDie: lados })
  return { texto: `${quantos} dados de tática (d${lados}). Estão no Status, para usar em testes, dano e cura.`, devolver: () => Object.assign(ficha.agente!.restBonuses, { tactics, tacticsDie }) }
}

/** O dano que derrubaria não derruba: fica com 1, sai de Morrendo e paga o que a habilidade cobra em Vida. */
function ficarCom1(recurso: 'pv' | 'san', pv: number): Saida {
  const agente = ficha.agente!
  const antes = agente.resources[recurso].current
  const morrendo = agente.conditions.dying
  const custo = pv ? perderVida(pv) : null
  agente.resources[recurso].current = 1
  if (recurso === 'pv') agente.conditions.dying = false
  return {
    texto: `Ficou com 1 de ${NOMES_RECURSOS[recurso]}. ${custo?.texto ?? ''}`.trim(),
    devolver: () => {
      ficha.agente!.resources[recurso].current = antes
      ficha.agente!.conditions.dying = morrendo
      custo?.devolver?.()
    },
  }
}

/** `ficam`: não acabam com a cena. */
function ganharTemporarios(quantos: number, { maximo: limite, ficam }: { maximo?: number; ficam?: boolean } = {}): Saida {
  const { scene } = ficha.agente!
  const { sigla } = recursoDoGasto(ficha.agente!)
  const veio = limite === undefined ? quantos : Math.max(0, Math.min(quantos, limite - scene.tempGained))
  if (!veio) return { texto: `Já ganhou o máximo desta cena (${limite}).`, devolver: null }
  const onde = ficam ? 'lastingPe' : 'tempPe'
  scene[onde] += veio
  if (limite !== undefined) scene.tempGained += veio
  return {
    texto: `+${veio} ${sigla} ${plural(veio)}, até ${ficam ? 'gastar' : 'o fim da cena'}.`,
    devolver: () => {
      const cena = ficha.agente!.scene
      cena[onde] = Math.max(0, cena[onde] - veio)
      if (limite !== undefined) cena.tempGained = Math.max(0, cena.tempGained - veio)
    },
  }
}

/** PE (ou PD) temporários escritos à mão. */
export function adicionarPontosTemporarios(quantos: number, ficam: boolean) {
  if (ficha.agente && !ficha.somenteLeitura && quantos > 0) ganharTemporarios(quantos, { ficam })
}

export function tirarPontosTemporarios(qual: 'tempPe' | 'lastingPe') {
  if (ficha.agente && !ficha.somenteLeitura) ficha.agente.scene[qual] = 0
}

/** Tira um efeito da cena ou, sem nome, tudo o que valia só nela. */
export function acabarCena(efeito?: string) {
  const agente = ficha.agente
  if (!agente || ficha.somenteLeitura) return
  const { id } = agente
  const antes = copia({ scene: agente.scene, condicoes: agente.conditions, hazards: agente.hazards, itens: agente.inventory.items, ataques: agente.attacks, habilidades: agente.abilities, rituais: agente.rituals.list })
  const emprestados = efeito ? [] : tirarEmprestados(agente, 'scene')
  // O que foi improvisado deixa de funcionar.
  const improvisados = efeito ? [] : agente.inventory.items.filter((i) => i.temporary).map((i) => ({ id: i.id, nome: i.name }))
  if (improvisados.length) {
    const sai = (x: string | null) => improvisados.some((i) => i.id === x)
    agente.inventory.items = agente.inventory.items.filter((i) => !sai(i.id))
    agente.attacks = agente.attacks.filter((a) => !sai(a.itemId))
  }
  const acabaram = efeitosEmUso(agente).filter((x) => !efeito || x.chave === efeito).flatMap(({ efeito: e }) => (e.aoFim ? [e.aoFim] : []))
  // Os rituais que estavam nesta pessoa acabam com a cena, com as condições que trouxeram.
  if (!efeito) {
    const rituais = agente.hazards.filter((h) => perigoDe(h.key)?.grupo === 'ritual')
    for (const c of rituais.flatMap((h) => h.conditions)) mudarCondicaoNaFicha(agente.conditions, c, false)
    if (rituais.length) agente.hazards = agente.hazards.filter((h) => !rituais.includes(h))
  }
  if (efeito) agente.scene.effects = semRitual(agente.scene.effects, efeito)
  else agente.scene = { ...cenaNova(agente.scene.lastingPe), effects: agente.scene.effects.filter((x) => efeitoDaCena(x)?.dia) }
  for (const { condicao } of acabaram) if (condicao) agente.conditions.active = comCondicao(agente.conditions.active, condicao, true)
  if (efeito && !acabaram.length) return
  const comTestes = acabaram.filter((x) => x.teste)
  const volta: Saida = {
    texto: [efeito ? '' : 'Os efeitos, a Vida e os PE temporários acabaram.', improvisados.length ? `Fora do inventário: ${improvisados.map((i) => i.nome).join(', ')}.` : '', emprestados.length ? `Fora da ficha: ${emprestados.join(', ')}.` : '', ...acabaram.map((x) => `${x.texto}.`)].filter(Boolean).join(' '),
    devolver: () => {
      ficha.agente!.scene = antes.scene
      ficha.agente!.hazards = antes.hazards
      ficha.agente!.conditions = antes.condicoes
      if (emprestados.length) {
        ficha.agente!.abilities = antes.habilidades
        ficha.agente!.rituals.list = antes.rituais
      }
      if (improvisados.length) {
        ficha.agente!.inventory.items = antes.itens
        ficha.agente!.attacks = antes.ataques
      }
    },
  }
  avisar({
    tipo: 'info',
    titulo: efeito ? 'Fim do efeito' : 'Fim da cena',
    ...avisoDe(id, [volta]),
    ...(comTestes.length && { depois: comTestes.map(({ texto, teste }) => ({ nome: `${texto.split(':')[0]}: ${nomePericia(teste!.pericia)} DT ${teste!.dt}`, fazer: () => ehDaFicha(id) && rolarPericia(teste!.pericia, 0, texto.split(':')[0], { dt: teste!.dt, aoFim: (passou, total) => (passou ? [{ texto: 'Passou: nada acontece.', devolver: null }] : [ficarCom(total <= teste!.dt - 5 ? 'morrendo' : 'fatigado')]) }) })) }),
  }, acabaram.length ? 20_000 : undefined)
}

const cenaNova = (lastingPe: number): Agente['scene'] => ({ effects: [], tempPe: 0, lastingPe, tempGained: 0, tempPv: [], poisons: [], fear: [], gaveIn: false })

/** Com 0 de Sanidade: rola o efeito de medo e já liga o que ele faz. `entregar`: a segunda rolagem, de quem se entrega. */
export function sentirMedo(entregar = false) {
  const agente = ficha.agente
  if (!agente || ficha.somenteLeitura) return
  const { id } = agente
  const r = rolarExpressao(`2d10+${somaDoMedo(agente.scene.fear, entregar)}`)
  const n = qualMedo(r.total, agente.scene.fear)
  const e = EFEITOS_DE_MEDO[n]
  registrarRolagem({ kind: 'free', label: comTeste(`Medo: ${e.nome}`), detail: r.detalhe, dice: converter(r.dados), modifier: r.modificador, total: r.total, attack: null, damage: null, critical: false }, () => {
    if (!ehDaFicha(id) || semMudarNada()) return { texto: e.texto }
    const f = ficha.agente!
    const antes = copia({ fear: f.scene.fear, gaveIn: f.scene.gaveIn, effects: f.scene.effects, conditions: f.conditions, pv: f.resources.pv.current, san: f.resources.san.current })
    const extra: string[] = []
    f.scene.fear.push({ effect: n, active: true })
    if (entregar) {
      f.scene.gaveIn = true
      extra.push('Na próxima rodada, toque em recuperar a Sanidade.')
    }
    if (e.condicao) mudarCondicaoNaFicha(f.conditions, e.condicao, true)
    if (e.cena) f.scene.effects = [...f.scene.effects.filter((x) => x !== e.cena), e.cena]
    if (n === 2) {
      const volta = Math.min(Math.floor(f.nex / 5), Math.max(0, ficha.calc!.san.max - f.resources.san.current))
      f.resources.san.current += volta
      extra.push(`+${volta} de Sanidade.`)
    }
    if (n === 10 || n === 15 || n === 18) extra.push(`Dura ${rolarExpressao('1d4').total} rodadas.`)
    if (n === 18) {
      const d = rolarExpressao('1d6').total
      extra.push(d < 6 ? `Trauma: saiu ${d}, e você perde 1 ponto permanente do atributo que o mestre disser.` : 'Trauma: saiu 6, sem perda de atributo.')
    }
    if (n === 20) f.resources.pv.current = Math.min(0, f.resources.pv.current)
    return avisoDe(id, [{ texto: [e.texto, ...extra].join(' '), devolver: () => {
      const g = ficha.agente!
      Object.assign(g.scene, { fear: antes.fear, gaveIn: antes.gaveIn, effects: antes.effects })
      g.conditions = antes.conditions
      g.resources.pv.current = antes.pv
      g.resources.san.current = antes.san
    } }])
  })
}

/** O medo passou: solta os efeitos que somem com a Sanidade. As vezes ficam na conta da cena. */
export function passarMedo() {
  const f = ficha.agente
  if (!f || ficha.somenteLeitura) return
  const { id } = f
  const antes = copia({ fear: f.scene.fear, effects: f.scene.effects, conditions: f.conditions })
  for (const m of f.scene.fear.filter((m) => m.active && passaComSanidade(m.effect))) {
    const e = EFEITOS_DE_MEDO[m.effect]
    m.active = false
    if (e.condicao) mudarCondicaoNaFicha(f.conditions, e.condicao, false)
    if (e.cena) f.scene.effects = f.scene.effects.filter((x) => x !== e.cena)
  }
  avisar({ tipo: 'info', titulo: 'O medo passou', ...avisoDe(id, [{ texto: 'Os efeitos saíram da ficha.', devolver: () => {
    Object.assign(ficha.agente!.scene, { fear: antes.fear, effects: antes.effects })
    ficha.agente!.conditions = antes.conditions
  } }]) })
}

/** A rodada depois de se entregar: 1d4 de Sanidade por nível, e o medo passa. */
export function voltarDoMedo() {
  const f = ficha.agente
  if (!f?.scene.gaveIn || ficha.somenteLeitura) return
  const { id } = f
  const r = rolarExpressao(`${Math.max(1, Math.ceil(f.nex / 5))}d4`)
  registrarRolagem({ kind: 'free', label: comTeste('Entregue ao medo: Sanidade'), detail: r.detalhe, dice: converter(r.dados), modifier: 0, total: r.total, attack: null, damage: null, critical: false }, () => {
    if (!ehDaFicha(id) || semMudarNada()) return { texto: `Recuperaria ${r.total} de Sanidade.` }
    const { san } = ficha.agente!.resources
    san.current = Math.min(Math.max(san.current, ficha.calc!.san.max), Math.max(0, san.current) + r.total)
    ficha.agente!.scene.gaveIn = false
    passarMedo()
    return { texto: `+${r.total} de Sanidade.` }
  })
}

/** Liga uma condição na ficha. */
function ficarCom(condicao: string): Saida {
  const nome = nomeCondicao(condicao)
  if (semMudarNada()) return { texto: `Ficaria ${nome.toLowerCase()}.`, devolver: null }
  const antes = copia(ficha.agente!.conditions)
  mudarCondicaoNaFicha(ficha.agente!.conditions, condicao, true)
  return { texto: `${nome}.`, devolver: () => (ficha.agente!.conditions = antes) }
}

/** Tira condições da ficha. */
function sairDe(condicoes: string[]): Saida {
  const tem = condicoes.filter((c) => condicoesDaFicha(ficha.agente!.conditions).includes(c))
  const nomes = tem.map(nomeCondicao).join(' e ')
  if (!tem.length || semMudarNada()) return { texto: tem.length ? `Tiraria ${nomes}.` : '', devolver: null }
  const antes = copia(ficha.agente!.conditions)
  for (const c of tem) mudarCondicaoNaFicha(ficha.agente!.conditions, c, false)
  return { texto: `Saiu de ${nomes}.`, devolver: () => (ficha.agente!.conditions = antes) }
}

function entrarEm(condicoes: string[]): Saida {
  const novas = condicoes.filter((c) => !condicoesDaFicha(ficha.agente!.conditions).includes(c))
  const nomes = novas.map(nomeCondicao).join(' e ')
  if (!novas.length || semMudarNada()) return { texto: novas.length ? `Ficaria ${nomes}.` : 'Já estava assim.', devolver: null }
  const antes = copia(ficha.agente!.conditions)
  for (const c of novas) mudarCondicaoNaFicha(ficha.agente!.conditions, c, true)
  return { texto: `Ficou ${nomes}.`, devolver: () => (ficha.agente!.conditions = antes) }
}

/** Liga um efeito até o fim da cena, uma vez. */
function ligarNaCena(chave: string, forca = 1): Saida {
  const efeito = efeitoDaCena(chave)!
  const texto = `${efeito.nome}: ${efeito.resumo.charAt(0).toLowerCase()}${efeito.resumo.slice(1)}, em "Nesta cena".`
  if (semMudarNada()) return { texto, devolver: null }
  const antes = [...ficha.agente!.scene.effects]
  ficha.agente!.scene.effects = chave.startsWith('ritual:') ? comRitual(antes, chave, forca) : [...antes.filter((x) => x !== chave), ...Array<string>(forca).fill(chave)]
  return { texto, devolver: () => (ficha.agente!.scene.effects = antes) }
}

/** Passa a sustentar o ritual; o mais antigo acaba quando não cabem os dois. */
function sustentar(chave: string): Saida {
  const { sigla } = recursoDoGasto(ficha.agente!)
  if (semMudarNada()) return { texto: `Sustentado: 1 ${sigla} no começo de cada turno.`, devolver: null }
  const antes = [...ficha.agente!.scene.effects]
  const { efeitos, acabaram } = comSustento(antes, chave, limiteSustentados(ficha.agente!))
  ficha.agente!.scene.effects = efeitos
  return { texto: `Sustentado: 1 ${sigla} no começo de cada turno.${acabaram.length ? ` ${acabaram.map((x) => efeitoDaCena(x)!.nome).join(' e ')} acabou, para dar lugar a este.` : ''}`, devolver: () => (ficha.agente!.scene.effects = antes) }
}

/** O começo do turno de quem sustenta: 1 PE e, em alguns rituais, dano que nada segura. */
export async function manterRitual(chave: string): Promise<boolean> {
  const efeito = efeitoDaCena(chave)
  if (!ficha.agente || !efeito?.sustentada) return false
  const { id } = ficha.agente
  const pago = await pagar(`Sustentar ${efeito.nome}`, 1, false)
  if (!pago || !ehDaFicha(id)) return false
  const saidas = [pago]
  if (efeito.preco) {
    const { dados, tipo } = efeito.preco
    const { total } = rolarExpressao(dados)
    saidas.push(semMudarNada() ? { texto: `Sofreria ${total} de ${tipo}.`, devolver: null } : comTextos([`${total} de ${tipo}`], levarDano(total, false)))
  }
  avisar({ tipo: 'info', titulo: `${efeito.nome}: mantido`, ...avisoDe(id, saidas) })
  return true
}

/** Muda o que o item guarda ou quantas vezes foi usado hoje. */
function mudarItem(id: string, mudar: (i: Item) => void, texto = ''): Saida {
  const item = itemDaFicha(id)
  if (!item || semMudarNada()) return { texto: '', devolver: null }
  const { charge, usesToday } = item
  mudar(item)
  return { texto, devolver: () => {
    const i = itemDaFicha(id)
    if (i) Object.assign(i, { charge, usesToday })
  } }
}

const comTexto = (s: Saida, texto: string): Saida => ({ ...s, texto })

/** Usa um item: gasta, rola e muda a ficha. O que serve a outra pessoa só entra nesta ficha por "Em mim". */
export async function usarDoItem(item: Item, uso: UsoDoItem, peAMais = 0): Promise<void> {
  const agente = ficha.agente
  if (!agente || ficha.somenteLeitura) return
  const { id } = agente
  const nome = item.name || 'Item'
  const custo = (uso.custo ?? 0) + peAMais
  const pago = custo ? await pagar(nome, custo, true, 0, 0) : null
  if ((custo && !pago) || !ehDaFicha(id) || (!uso.solto && !itemDaFicha(item.id))) return
  const { teste, naMesa } = uso
  // Cada PE a mais é um dado igual a mais.
  const dados = uso.dados?.replace(/^\d+/, (n) => String(Number(n) + peAMais))
  const saidas: Saida[] = pago ? [pago] : []
  if (uso.risco) {
    const { total } = rolarExpressao(uso.risco.dados)
    saidas.push({ texto: `${uso.risco.dados}: ${total}${total <= uso.risco.ate ? `. ${uso.risco.texto}!` : ''}`.replace('!!', '!'), devolver: null })
  }
  if (uso.vezes) {
    const ultima = item.charge + 1 >= uso.vezes
    saidas.push(ultima && ['spray-de-pimenta', 'as07-sal-dourado'].includes(item.catalogId) ? comTextos(['Acabou'], gastarItens([item.id])) : mudarItem(item.id, (i) => i.charge++, ultima ? 'Era o último: recarregue.' : `Resta ${uso.vezes - item.charge - 1}.`))
  }
  if (uso.gasta || uso.junto) saidas.push(gastarItens([...(uso.gasta ? [item.id] : []), ...(uso.junto ? [uso.junto] : [])]))
  if (uso.conta) saidas.push(mudarItem(item.id, (i) => i.usesToday++))
  if (uso.carga === 'guarda') {
    const quanto = Math.min(20, Math.max(0, ficha.agente!.resources.pv.current - 1))
    if (!semMudarNada()) saidas.push(perderVida(quanto), mudarItem(item.id, (i) => (i.charge = quanto), `O frasco guarda ${quanto}.`))
  } else if (uso.carga === 'recarrega') saidas.push(mudarItem(item.id, (i) => (i.charge = 0)))
  else if (uso.carga && uso.carga !== 'bateria') saidas.push(mudarItem(item.id, (i) => (i.charge = uso.carga === 'solta' ? 0 : Math.max(0, i.charge + (uso.carga === 'mais' ? 1 : -1)))))

  const emMim = (total: number): Saida[] => [
    ...(uso.da ? [semMudarNada() ? { texto: uso.da === 'mental' ? `Tiraria ${total}.` : `Daria ${total}.`, devolver: null } : darNaFicha(uso.da, total, nome)] : []),
    ...(uso.tambem && !semMudarNada() ? uso.tambem.map((da) => darNaFicha(da, total, nome)) : []),
    ...(uso.tira ? [sairDe(uso.tira)] : []),
    ...(uso.cena ? [ligarNaCena(uso.cena)] : []),
  ]
  const rolarTesteDoItem = () => {
    if (!ehDaFicha(id) || !teste) return
    const tirou = uso.tira && !uso.dados ? sairDe(uso.tira) : null
    if (teste.dt === undefined) return rolarPericia(teste.pericia, teste.bonus ?? 0, teste.nome ?? nome, tirou?.texto ? { aoFim: () => [tirou] } : {})
    rolarPericia(teste.pericia, teste.bonus ?? 0, nome, {
      dt: teste.dt,
      aoFim: (passou) => (passou ? [{ texto: 'Passou.', devolver: null }] : [...(teste.explode && !semMudarNada() ? [explodirNaMesa(teste.explode, ITENS_DE_AREA[item.catalogId].area.partes ?? '')] : []), teste.acaba && itemDaFicha(item.id) ? comTextos(['Falhou: o item se perde'], gastarItens([item.id])) : { texto: 'Falhou.', devolver: null }]),
    })
  }
  const botaoDoTeste = teste ? [{ nome: `Rolar ${nomePericia(teste.pericia)}${teste.bonus ? ` +${teste.bonus}` : ''}${teste.dt ? `, DT ${teste.dt}` : ''}`, fazer: rolarTesteDoItem }] : []
  // Granada dupla e remédio com emulsificante: o segundo efeito, depois do primeiro.
  const segue = uso.segue
  if (segue) botaoDoTeste.push({ nome: segue.rotulo, fazer: () => void (ehDaFicha(id) && usarDoItem(item, segue)) })
  /** O aviso final: já entrou na ficha ou, para o que serve a outra pessoa, espera o "Em mim". */
  const aviso = (total: number): Pick<Aviso, 'texto' | 'acao' | 'outra' | 'depois'> => {
    if (uso.carga === 'bateria') saidas.push(comTexto(mudarItem(item.id, (i) => (i.charge = total === 1 ? SEM_BATERIA : i.charge + 1)), total === 1 ? 'Saiu 1: a bateria acabou.' : 'Ainda tem bateria.'))
    const espera = uso.outra && (uso.da || uso.cena)
    const base = comLembrete(avisoDe(id, [...saidas, ...(espera ? [] : uso.outra ? [] : emMim(total))]), uso.dica)
    return {
      ...base,
      ...(espera && !semMudarNada() && { outra: { nome: 'Em mim', fazer: () => ehDaFicha(id) && avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, emMim(total)) }, 10_000) } }),
      ...(botaoDoTeste.length && { depois: botaoDoTeste }),
    }
  }
  if (teste?.direto) {
    if (saidas.length) avisar({ tipo: 'info', titulo: nome, ...comLembrete(avisoDe(id, saidas), uso.dica) }, 10_000)
    return rolarTesteDoItem()
  }
  if (naMesa && !dados) {
    return registrarRolagem(
      { kind: 'free', label: comTeste(naMesa.nome), detail: naMesa.resiste, dice: [], modifier: 0, total: naMesa.semTeste ? 0 : naMesa.dt, attack: null, damage: null, critical: false },
      () => ({ ...aviso(0), texto: [`${naMesa.resiste}.`, aviso(0).texto].join(' ') }),
    )
  }
  if (!dados?.includes('d')) return avisar({ tipo: 'info', titulo: nome, ...aviso(Number(dados ?? 0)) }, 20_000)
  const r = rolarExpressao(dados)
  const disse = uso.diz?.(r.total)
  registrarRolagem(
    { kind: 'free', label: comTeste(naMesa?.nome ?? nome), detail: r.detalhe, dice: converter(r.dados), modifier: r.modificador, total: r.total, attack: null, damage: naMesa ? r.total : null, critical: false },
    () => {
      if (!ehDaFicha(id)) return { texto: 'A ficha foi fechada antes: some o resultado à mão.' }
      if (disse) saidas.push(disse.acaba ? comTextos([disse.texto], gastarItens([item.id])) : { texto: `${disse.texto}.`, devolver: null })
      const a = aviso(r.total)
      return naMesa ? { ...a, texto: `${naMesa.resiste}. ${a.texto}` } : a
    },
  )
}

function darNaFicha(da: NonNullable<UsoDoItem['da']>, total: number, fonte: string): Saida {
  if (da === 'vida') return ganharVida(fonte, total)
  if (da === 'tempPe') return ganharTemporarios(total)
  if (da === 'pvSobra') {
    // O que passar do máximo vira Vida temporária.
    const { pv } = ficha.agente!.resources
    const cabe = Math.max(0, Math.min(total, ficha.calc!.pv.max - pv.current))
    const partes = [...(cabe ? [ganhar('pv', cabe)] : []), ...(total > cabe ? [ganharVida(fonte, total - cabe)] : [])]
    return { texto: partes.map((x) => x.texto).join(' '), devolver: () => partes.forEach((x) => x.devolver?.()) }
  }
  if (da === 'mental') {
    const sofre = Math.max(0, total - Math.max(resistenciaMental(ficha.agente!), ficha.calc!.mental))
    return sofre ? perderSanidade({ dt: null, passou: false, sanidade: sofre, permanente: 0 }, fonte) : { texto: 'A resistência mental segurou tudo.', devolver: null }
  }
  if (da === 'leitura') {
    ficha.agente!.restBonuses.reading += total
    return { texto: '+1d6 guardado no Status, para um teste de Intelecto ou Presença.', devolver: () => (ficha.agente!.restBonuses.reading -= total) }
  }
  return ganhar(da === 'pe' ? recursoDoGasto(ficha.agente!).chave : da, total)
}

/** Deu errado: os dados do dano vão para a mesa, que acha a área pelo nome. */
function explodirNaMesa(nome: string, partes: string): Saida {
  const r = rolarExpressao(/^\d+d\d+/.exec(partes)![0])
  registrarRolagem({ kind: 'free', label: nome, detail: r.detalhe, dice: converter(r.dados), modifier: 0, total: r.total, attack: null, damage: r.total, critical: false })
  return { texto: `Explodiu: ${r.total} de dano em volta.`, devolver: null }
}

/** Usa um selo: quem não conhece o ritual faz um teste antes, e o selo se gasta passe ou não. */
export async function usarSelo(item: Item, uso: UsoDoSelo, mais: Omit<MaisDaConjuracao, 'selo'> = {}): Promise<boolean> {
  const { agente } = ficha
  if (!agente || !item.seal || ficha.somenteLeitura) return false
  const { id } = agente
  const ritual = copia(item.seal.ritual)
  const conjurar = () => usarRitual(ritual, uso.forma, [], { ...mais, selo: { item: item.id, custo: uso.custo, maisDt: uso.maisDt, maisDados: uso.maisDados } })
  if (uso.dt === null) return conjurar()
  rolarPericia('ocultismo', 0, item.name || 'Selo', {
    dt: uso.dt,
    aoFim: (passou) => {
      if (!passou) return [comTextos(['O selo queima sem efeito'], gastarItens([item.id]))]
      if (ehDaFicha(id)) queueMicrotask(() => void conjurar())
      return [{ texto: 'O ritual acontece.', devolver: null }]
    },
  })
  return true
}

/** Improvisar, Preparado para Tudo...: paga e adiciona o item do catálogo; na troca, o antigo sai. */
export async function criarNaHora(h: Habilidade, b: Extract<BotaoDaHabilidade, { faz: 'item' }>, modelo: ItemCatalogo, trocado = ''): Promise<boolean> {
  const nome = nomeBonito(h) || 'Habilidade'
  const id = ficha.agente?.id
  const { itemDoCatalogo } = await import('./catalogo')
  const pago = await pagar(nome, custoNaHora(b.item, b.custo, modelo), false)
  if (!pago || !id || !ehDaFicha(id)) return false
  const { sufixo = '', some = false } = b.item
  const novo = itemDoCatalogo(modelo)
  const saidas = [...marcarUso(h, b), pago]
  if (semMudarNada()) saidas.push({ texto: `${modelo.nome} entraria no inventário.`, devolver: null })
  else {
    const { items } = ficha.agente!.inventory
    const lugar = items.findIndex((i) => i.id === trocado)
    if (lugar >= 0) {
      const antigo = copia(items[lugar])
      const ataques = copia(ficha.agente!.attacks)
      items.splice(lugar, 1)
      ficha.agente!.attacks = ficha.agente!.attacks.filter((a) => a.itemId !== trocado)
      saidas.push({ texto: `Saiu: ${antigo.name}.`, devolver: () => {
        ficha.agente!.inventory.items.splice(lugar, 0, antigo)
        ficha.agente!.attacks = ataques
      } })
    }
    saidas.push(colocarItem({ ...novo, id: crypto.randomUUID(), name: `${novo.name.slice(0, 60 - sufixo.length)}${sufixo}`, temporary: some }, `${modelo.nome} no inventário${some ? ', até o fim da cena' : ''}.`))
  }
  avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, saidas) }, 15_000)
  return true
}

/** O que veio de outra pessoa: habilidades, um ritual ou um efeito de cena. */
export interface Emprestado {
  nome: string
  habilidades?: Habilidade[]
  ritual?: Ritual
  efeito?: string
}

/** Truque de Mestre, Multifacetado, Transmissões...: paga e coloca na ficha por um tempo. Quando é para outra pessoa, só paga. */
export async function emprestar(h: Habilidade, b: Extract<BotaoDaHabilidade, { faz: 'empresta' }>, x: Emprestado): Promise<boolean> {
  const nome = nomeBonito(h) || 'Habilidade'
  const id = ficha.agente?.id
  const pago = await pagar(nome, b.custo, false)
  if (!pago || !id || !ehDaFicha(id)) return false
  const { ate, outro } = b.empresta
  const saidas = [...marcarUso(h, b), ...(b.custo ? [pago] : []), ...(b.san ? [perderSanidade({ dt: null, passou: false, sanidade: b.san, permanente: 0 }, nome)] : [])]
  if (outro) saidas.push({ texto: `${x.nome}, para a outra pessoa, ${ate === 'rest' ? NOMES_ATE.rest : 'até você se recuperar'}.`, devolver: null })
  else if (semMudarNada()) saidas.push({ texto: `${x.nome} entraria na ficha, ${NOMES_ATE[ate]}.`, devolver: null })
  else if (x.efeito) saidas.push(ligarNaCena(x.efeito))
  else saidas.push(receber(x, ate))
  avisar({ tipo: 'info', titulo: nome, ...avisoDe(id, saidas) }, 15_000)
  return !semMudarNada()
}

function receber({ nome, habilidades = [], ritual }: Emprestado, ate: Ate): Saida {
  const novas = habilidades.map((x) => ({ ...copia(x), id: crypto.randomUUID(), temporary: ate }))
  const r = ritual && { ...copia(ritual), id: crypto.randomUUID(), temporary: ate }
  ficha.agente!.abilities.push(...novas)
  if (r) ficha.agente!.rituals.list.push(r)
  return { texto: `${nome} na ficha, ${NOMES_ATE[ate]}.`, devolver: () => {
    ficha.agente!.abilities = ficha.agente!.abilities.filter((h) => !novas.some((n) => n.id === h.id))
    if (r) ficha.agente!.rituals.list = ficha.agente!.rituals.list.filter((y) => y.id !== r.id)
  } }
}

// ---------- O que as habilidades ensinam (`aprendizados.ts`) ----------

/** Muda a ficha com `fazer` e avisa. O "Desfazer" tira só o que entrou agora. */
function ensinar(h: Habilidade, fazer: () => string[]) {
  const a = ficha.agente!
  if (ficha.somenteLeitura) return
  const tinha = new Set([...a.abilities, ...a.rituals.list, ...a.inventory.items].map((x) => x.id))
  const antes = { learned: [...h.learned], proficiencias: a.proficiencies }
  const nomes = fazer()
  anotarTreinos(a)
  if (!nomes.length) return
  const depois = a.proficiencies
  const desfazer = () => {
    const f = ficha.agente!
    f.abilities = f.abilities.filter((x) => tinha.has(x.id))
    f.rituals.list = f.rituals.list.filter((x) => tinha.has(x.id))
    f.inventory.items = f.inventory.items.filter((x) => tinha.has(x.id))
    if (f.proficiencies === depois) f.proficiencies = antes.proficiencias
    const dona = f.abilities.find((x) => x.id === h.id)
    if (dona) dona.learned = antes.learned
  }
  avisar({ tipo: 'info', titulo: nomeBonito(h) || 'Habilidade', ...avisoDe(a.id, [{ texto: `Na ficha: ${nomes.join(', ')}.`, devolver: desfazer }]) }, 15_000)
}

/** Com `id`, o que a pessoa escolheu; sem ele, o que a habilidade dá sem escolher. */
export const aprender = (h: Habilidade, id = '') =>
  ensinar(h, () => {
    const a = ficha.agente!
    if (!id) return aprenderFixos(a, [h], descricaoDe)
    const total = a.abilities.length
    aprenderEscolhido(a, h, id, descricaoDe)
    return [ritualPorId(id)?.nome ?? poderPorId(id)?.nome ?? id, ...aprenderFixos(a, a.abilities.slice(total), descricaoDe)]
  })

/** A pessoa já tinha posto na ficha o que a habilidade ensina: para de perguntar. */
export function jaAprendido(h: Habilidade) {
  const vagas = vagasQueFaltam(ficha.agente!, h).length
  const antes = [...h.learned]
  h.learned = [...antes, ...Array.from({ length: Math.max(1, vagas) }, () => '')]
  const id = h.id
  avisar({ tipo: 'info', titulo: nomeBonito(h) || 'Habilidade', ...avisoDe(ficha.agente!.id, [{ texto: 'Certo: nada mudou na ficha.', devolver: () => {
    const dona = ficha.agente!.abilities.find((x) => x.id === id)
    if (dona) dona.learned = antes
  } }]) }, 10_000)
}

// ---------- Depois de conjurar (`emprestados.ts`) ----------

const contarPasso = (r: Ritual, saida: Saida): boolean => (avisar({ tipo: 'info', titulo: r.name || 'Ritual', ...avisoDe(ficha.agente!.id, [saida]) }, 15_000), !semMudarNada())

/** Transfusão Vital: a Vida sai daqui, e nunca passa de deixar com 1. */
export function doarVida(r: Ritual, quanto: number): boolean {
  const vai = Math.min(quanto, maximoDaTransfusao(ficha.agente!))
  if (vai <= 0) return false
  return contarPasso(r, semMudarNada() ? { texto: `Passaria ${vai} de Vida.`, devolver: null } : { ...perderVida(vai), texto: `Você perdeu ${vai} de Vida, e a outra pessoa recupera o mesmo.` })
}

/** Canalizar o Medo: o máximo de PE cai até a outra pessoa usar o ritual. */
export function canalizarRitual(r: Ritual, dado: Ritual): boolean {
  const chave = chaveDaCanalizacao(custoDoRitual(dado, 'normal'))
  if (semMudarNada()) return contarPasso(r, { texto: `Daria ${dado.name}.`, devolver: null })
  const antes = [...ficha.agente!.scene.effects]
  ficha.agente!.scene.effects = [...antes, chave]
  return contarPasso(r, { texto: `${dado.name} pode ser conjurado uma vez pela outra pessoa. ${efeitoDaCena(chave)!.resumo}.`, devolver: () => (ficha.agente!.scene.effects = antes) })
}

/** Milagre Ionizante em si: sai a condição, com a doença ou o veneno que a trouxe, e vem o teste contra a doença nova. */
export function curarPorMilagre(r: Ritual, condicao: string) {
  const { id } = ficha.agente!
  const saiu = sairDe([condicao])
  const grupo = condicao === 'doente' ? 'doenca' : condicao === 'envenenado' ? 'veneno' : ''
  const antes = copia(ficha.agente!.hazards)
  if (!semMudarNada()) ficha.agente!.hazards = ficha.agente!.hazards.filter((h) => !grupo || perigoDe(h.key)?.grupo !== grupo)
  rolarPericia('fortitude', 0, r.name || 'Milagre Ionizante', { dt: 30, aoFim: (passou) => [
    { ...saiu, texto: saiu.texto || 'A condição não estava na ficha.', devolver: semMudarNada() ? null : () => (saiu.devolver?.(), (ficha.agente!.hazards = antes)) },
    { texto: passou ? 'Sem efeito ruim.' : 'Você pegou o vírus do infectcídio: combine com o mestre.', devolver: null },
  ] })
  return ehDaFicha(id)
}

export function teletransportar(r: Ritual, dt: number) {
  rolarPericia('ocultismo', 0, r.name || 'Teletransporte', { dt, aoFim: (passou, total) => {
    if (passou) return [{ texto: 'Todos chegam ao destino.', devolver: null }]
    if (total > dt - 5) return [{ texto: `Vocês chegam a um lugar parecido, mas errado, a até ${rolarExpressao('1d10').total * 10} km do destino.`, devolver: null }]
    return [{ texto: `O ritual falha, e você fica atordoado por ${rolarExpressao('1d4').total} rodadas.`, devolver: null }, ficarCom('atordoado')]
  } })
}

/** Vampirismo: a Vida de quem comeu, ou o que os vasos deixam por um dia. Devolve o que saiu nos dados. */
export function comerVasos(r: Ritual, vaso: { dados: string } | { chave: string }, emMim: boolean): number | null {
  if ('chave' in vaso) return contarPasso(r, emMim ? ligarNaCena(vaso.chave) : { texto: `Em quem comeu: ${efeitoDaCena(vaso.chave)!.resumo}.`, devolver: null }) ? 0 : null
  const { id } = ficha.agente!
  const d = rolarExpressao(vaso.dados)
  registrarRolagem(
    { kind: 'free', label: comTeste(`${r.name}: Vasos do Paladar`), detail: d.detalhe, dice: converter(d.dados), modifier: d.modificador, total: d.total, attack: null, damage: null, critical: false },
    () => (!emMim || !ehDaFicha(id) || semMudarNada() ? { texto: `${d.total} de Vida para quem comeu.` } : avisoDe(id, [ganhar('pv', d.total)])),
  )
  return semMudarNada() ? null : d.total
}

/** Vasos da Audição: um ritual da pessoa, por um dia. */
export const ouvirRitual = (r: Ritual, ritual: Ritual) => contarPasso(r, semMudarNada() ? { texto: `${ritual.name} entraria na ficha.`, devolver: null } : receber({ nome: ritual.name, ritual }, 'rest'))

/** Passagem de Conhecimento: os atributos físicos passam a ser os do outro corpo. */
export function trocarDeCorpo(r: Ritual, chave: string) {
  const antes = [...ficha.agente!.scene.effects]
  if (!semMudarNada()) ficha.agente!.scene.effects = antes.filter((x) => !x.startsWith('corpo:'))
  const saida = ligarNaCena(chave)
  contarPasso(r, { ...saida, devolver: saida.devolver && (() => (ficha.agente!.scene.effects = antes)) })
}

/** Trocar de lugar com a cópia do Backup custa Sanidade, sem resistência. */
export function trocarComACopia(r: Ritual) {
  const { id } = ficha.agente!
  const d = rolarExpressao('2d4')
  registrarRolagem(
    { kind: 'free', label: comTeste(`${r.name}: trocar de lugar`), detail: d.detalhe, dice: converter(d.dados), modifier: 0, total: d.total, attack: null, damage: null, critical: false },
    () => (ehDaFicha(id) ? avisoDe(id, [perderSanidade({ dt: null, passou: false, sanidade: d.total, permanente: 0 }, r.name)]) : { texto: 'A ficha foi fechada antes: tire a Sanidade à mão.' }),
  )
}

export const dissipar = () => rolarPericia('ocultismo', 0, ROTULO_DISSIPAR.slice(0, -2), { diz: (total) => `Acabam os rituais com DT até ${total}, no alvo ou na área` })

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
  const pago = await pagar(nome, custo, true, 0, 0)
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
  // Os pontos de rituais guardados só voltam depois de soltos.
  const presos = chave === recursoDoGasto(ficha.agente!).chave ? pontosPresos(ficha.agente!) : 0
  recurso.current = recuperar(antes, quanto, Math.max(0, ficha.calc![chave].max - presos))
  const veio = recurso.current - antes
  if (!veio) return { texto: `${NOMES_RECURSOS[chave]} já estava no máximo${presos ? ` (${presos} presos em rituais guardados)` : ''}.`, devolver: null }
  return { texto: `+${veio} de ${NOMES_RECURSOS[chave]}, ficou com ${recurso.current}.`, devolver: () => (ficha.agente!.resources[chave].current -= veio) }
}

function guardarBonus(chave: ChaveBonus, quantos: number): Saida {
  const agente = ficha.agente!
  const antes = agente.restBonuses[chave]
  const limite = limiteDoBonus(agente, chave)
  const cabe = Math.max(0, Math.min(quantos, limite - antes))
  const { nome } = bonusDe(chave)
  if (!cabe) return { texto: `${nome}: já está no máximo (${limite}).`, devolver: null }
  const dado = dadoDoBonus(agente, chave)
  agente.restBonuses[chave] += cabe
  return { texto: `${nome}: +${cabe} bônus de ${dado}.`, devolver: () => (ficha.agente!.restBonuses[chave] = Math.max(0, ficha.agente!.restBonuses[chave] - cabe)) }
}

/** Faz o interlúdio na ficha aberta: recupera, guarda os bônus, rola a revisão do caso, estuda e fabrica. */
export async function fazerInterludio(i: Interludio) {
  const agente = ficha.agente
  if (!agente || !ficha.calc || ficha.somenteLeitura) return
  const { id } = agente
  const saidas: Saida[] = []
  if (i.dormir && i.drone) {
    const pago = await pagar('Drone em Interlúdio', 3, false)
    if (!pago || !ehDaFicha(id)) return
    saidas.push(pago)
  }
  let { descanso } = i
  if (i.dormir && achar(agente, 'terrores noturnos')) {
    const sonho = await sonhar()
    if (!ehDaFicha(id)) return
    if (sonho) {
      descanso = 'precaria'
      saidas.push(sonho)
    }
  }
  const comPD = agente.optionalRules.determination
  const g = ganhosDoInterludio({ ...i, descanso }, ficha.calc.limitePe, comPD, agente.inventory.items.some((x) => x.catalogId === 'notebook'))
  if (i.dormir) saidas.push(ganhar('pv', g.pv))
  const possessao = Math.min(agente.possession, i.dormir ? recuperaDePossessao(agente) : 0)
  if (possessao && !semMudarNada()) saidas.push({ ...gastarPossessao(-possessao), texto: `+${possessao} de possessão.` })
  if (comPD) {
    if (i.relaxar || i.meditar) saidas.push(ganhar('pd', g.pd))
    if (g.temporarios) saidas.push(ganharTemporarios(g.temporarios, { ficam: true }))
  } else {
    if (i.dormir || i.meditar) saidas.push(ganhar('pe', g.pe))
    if (i.relaxar) saidas.push(ganhar('san', g.san))
  }
  if (i.exercitar) saidas.push(guardarBonus('exercise', i.exercitar))
  if (i.ler) saidas.push(guardarBonus('reading', i.ler))
  if (!semMudarNada()) {
    const descansados = { ...agente.restBonuses }
    const usos = agente.inventory.items.filter((x) => x.usesToday).map((x) => ({ id: x.id, usesToday: x.usesToday }))
    // O manual vale até este interlúdio; o que os itens contam no dia volta ao dormir.
    Object.assign(agente.restBonuses, { manual: i.manual, manualPlus: !!i.manual && i.manualAprimorado, rehearsal: i.ensaio, ...(i.resolver && { trouble: '' }) })
    if (i.dormir) for (const x of agente.inventory.items) x.usesToday = 0
    const { manual, manualPlus, trouble, rehearsal } = descansados
    saidas.push({
      texto: [i.manual ? `Manual de ${nomePericia(i.manual)}: já somado, até o próximo interlúdio.` : manual ? 'O manual lido antes deixou de valer.' : '', i.resolver && trouble ? 'Problema resolvido.' : '', i.ensaio ? `Ensaio: +${i.ensaio} na margem dos ataques, até o próximo interlúdio.` : ''].filter(Boolean).join(' '),
      devolver: () => {
        Object.assign(ficha.agente!.restBonuses, { manual, manualPlus, trouble, rehearsal })
        for (const u of usos) mudarItem(u.id, (x) => (x.usesToday = u.usesToday))
      },
    })
  }
  if (!semMudarNada()) {
    const antes = copia({ habilidades: agente.abilities, rituais: agente.rituals.list })
    const sairam = tirarEmprestados(agente, 'rest')
    if (sairam.length) saidas.push({ texto: `Fora da ficha: ${sairam.join(', ')}.`, devolver: () => {
      ficha.agente!.abilities = antes.habilidades
      ficha.agente!.rituals.list = antes.rituais
    } })
  }
  if (i.municiar) saidas.push(municiar(i.municiar))
  if (i.fraquezas && !semMudarNada()) {
    const antes = [...agente.scene.effects]
    agente.scene.effects = [...antes.filter((x) => x !== 'estudo:fraqueza'), ...Array<string>(i.fraquezas).fill('estudo:fraqueza')]
    saidas.push({ texto: `O mestre conta algo útil por pista, e você tem +${i.fraquezas} em testes contra o ser estudado.`, devolver: () => (ficha.agente!.scene.effects = antes) })
  }
  if (saidas.some((x) => x.texto)) avisar({ tipo: 'info', titulo: 'Interlúdio', ...avisoDe(id, saidas) }, 15_000)
  for (const pericia of i.revisar) rolarPericia(pericia, g.revisar, 'Revisar caso')
  // Com o mesmo ritual duas vezes, a segunda é a nova tentativa: só rola se a primeira falhar.
  await aprenderRituais(i.aprender)
  for (const f of i.fabricar) if (ehDaFicha(id)) await fabricar(f)
  for (const r of i.selar) if (ehDaFicha(id)) await selar(r)
}

/** Criar Selo: paga o custo do ritual, e o selo entra no inventário. */
async function selar(qual: string) {
  const agente = ficha.agente!
  const ritual = agente.rituals.list.find((r) => r.id === qual)
  if (!ritual) return
  const { ITENS, itemDoCatalogo } = await import('./catalogo')
  const pago = await pagar(nomeDoSelo(ritual), contaDoRitual(agente, ritual, 'normal').custo, false)
  if (!pago || !ehDaFicha(agente.id)) return
  const item: Item = { ...itemDoCatalogo(ITENS.find((x) => x.id === 'selos-paranormais')!), id: crypto.randomUUID(), ...copia(seloDe(agente, ritual)) }
  avisar({ tipo: 'info', titulo: 'Criar Selo', ...avisoDe(agente.id, [pago, semMudarNada() ? { texto: 'O selo entraria no inventário.', devolver: null } : colocarItem(item, `${item.name} no inventário.`)]) }, 15_000)
}

/** Terrores Noturnos: 1d100 antes de dormir. Null = bons sonhos. */
function sonhar() {
  return new Promise<Saida | null>((pronto) => {
    const { id } = ficha.agente!
    const r = rolarExpressao('1d100')
    registrarRolagem({ kind: 'free', label: comTeste('Terrores Noturnos'), detail: r.detalhe, dice: converter(r.dados), modifier: 0, total: r.total, attack: null, damage: null, critical: false }, () => {
      const saida = r.total > 50 || !ehDaFicha(id) ? null : comTextos(['Pesadelos: descanso precário, e até o próximo interlúdio você pode usar uma vez um poder paranormal ou ritual à escolha'], perderSanidade({ dt: null, passou: false, sanidade: rolarExpressao('1d4').total, permanente: 0 }, 'Terrores Noturnos'))
      queueMicrotask(() => pronto(saida))
      return { texto: saida ? 'Pesadelos paranormais.' : 'Bons sonhos.' }
    })
  })
}

/** Municiador Ambulante: pacotes prontos, que não ocupam espaço. */
function municiar(idDoItem: string): Saida {
  const item = itemDaFicha(idDoItem)
  if (!item) return { texto: '', devolver: null }
  const { total } = rolarExpressao(dadosDoMuniciador(ficha.agente!))
  if (semMudarNada()) return { texto: `Prepararia ${total} pacotes.`, devolver: null }
  const novo: Item = { ...copia(item), id: crypto.randomUUID(), name: `${item.name} (preparada)`.slice(0, 60), qty: total, spaces: 0, packSpent: 0 }
  return colocarItem(novo, `${total} pacotes de ${item.name} preparados, sem ocupar espaço.`)
}

function colocarItem(item: Item, texto: string): Saida {
  ficha.agente!.inventory.items.push(item)
  return { texto, devolver: () => (ficha.agente!.inventory.items = ficha.agente!.inventory.items.filter((x) => x.id !== item.id)) }
}

/** Fabrica um item: teste de Profissão ou, com Farmacêutico de Campo, só PE. Termina quando os dados param. */
async function fabricar(f: Fabricacao) {
  const { id } = ficha.agente!
  const { ITENS, itemDoCatalogo } = await import('./catalogo')
  const modelo = ITENS.find((x) => x.id === f.id)
  if (!modelo || !ehDaFicha(id)) return
  const pronto = (): Saida => {
    if (semMudarNada()) return { texto: 'Entraria no inventário.', devolver: null }
    const item = itemDoCatalogo(modelo)
    return colocarItem({ ...item, id: crypto.randomUUID(), ...(f.improvisado && { name: `${item.name} (improvisado)` }) }, `${f.nome} no inventário${f.improvisado ? ', para uma cena só' : ''}.`)
  }
  if (f.farmaceutico) {
    const pago = await pagar('Farmacêutico de Campo', custoDoFarmaceutico(f), false)
    if (pago && ehDaFicha(id)) avisar({ tipo: 'info', titulo: 'Farmacêutico de Campo', ...avisoDe(id, [pago, pronto()]) }, 15_000)
    return
  }
  let feito = () => {}
  const aFazer = new Promise<void>((ok) => (feito = ok))
  rolarPericia('profissao', f.semKit ? -5 : 0, `Fabricar ${f.nome}`, {
    dt: dtParaFabricar(f),
    aoFim: (passou) => {
      queueMicrotask(feito)
      return [passou ? pronto() : { texto: 'Não deu certo. Dá para tentar de novo, gastando as ações outra vez.', devolver: null }]
    },
  })
  // Com a ficha fechada antes de os dados pararem, ninguém avisa.
  await Promise.race([aFazer, new Promise((ok) => setTimeout(ok, 15_000))])
}

/** A folga entre as missões: dois testes e o que rendem na próxima. */
export function fazerFolga(f: Folga) {
  const agente = ficha.agente
  if (!agente || !ficha.calc || ficha.somenteLeitura) return
  const { id } = agente
  const { limitePe } = ficha.calc
  const pericias = f.interesse === 'relacionamento' ? f.pericias : [f.pericias[0], f.pericias[0]]
  const testes = pericias.map((chave) => {
    const p = ficha.calc!.pericias[chave]
    return { chave, r: rolarTeste(p.valorAtributo, p.bonus + 2 * f.dedicadas) }
  })
  const res = resultadoDaFolga(f.interesse, testes.map((t) => t.r), limitePe)
  testes.forEach(({ chave, r }, i) =>
    registrarRolagem(
      { kind: 'skill', label: comTeste(`Folga: ${nomePericia(chave)}, DT ${DT_FOLGA}: ${r.total >= DT_FOLGA ? 'passou' : 'falhou'}`), detail: r.detalhe, dice: converter(r.dados), modifier: r.bonus, total: r.total, attack: null, damage: null, critical: r.natural === 20 },
      i === 0 ? undefined : () => {
        if (!ehDaFicha(id)) return { texto: 'A ficha foi fechada antes: anote à mão o que a folga rendeu.' }
        if (semMudarNada()) return { texto: res.texto }
        const antes = { ...ficha.agente!.restBonuses }
        const b = ficha.agente!.restBonuses
        b.bond += res.dados
        b.leisure = res.pe
        if (res.problema) b.trouble = f.interesse as 'relacionamento' | 'trabalho'
        const { chave } = recursoDoGasto(ficha.agente!)
        const pontos = ficha.agente!.resources[chave]
        const tinha = pontos.current
        pontos.current = Math.max(0, res.pe > 0 ? tinha + res.pe : Math.min(tinha, ficha.calc![chave].max))
        return avisoDe(id, [{ texto: res.texto, devolver: () => ((ficha.agente!.restBonuses = antes), (ficha.agente!.resources[chave].current = tinha)) }])
      },
    ),
  )
}

async function aprenderRituais(estudos: Estudo[]) {
  const id = ficha.agente!.id
  for (const e of estudos) {
    if (!ehDaFicha(id)) return
    if (temRitual(e.ritual)) avisar({ tipo: 'info', titulo: e.ritual.name, texto: 'Já aprendido: esta ação sobrou para outra coisa.' })
    else await estudar(e)
  }
}

const temRitual = (r: Ritual) => ficha.agente!.rituals.list.some((x) => (r.catalogId ? x.catalogId === r.catalogId : x.name === r.name))

/** Um teste de Ocultismo para aprender o ritual. Termina quando os dados param. */
function estudar({ ritual, selo }: Estudo) {
  return new Promise<void>((pronto) => {
    const { id } = ficha.agente!
    const p = ficha.calc!.pericias.ocultismo
    const dt = dtParaAprender(ritual.circle)
    const gasto = selo && itemDaFicha(selo) ? gastarItens([selo]) : null
    const { r, saida } = comBonus(rolarTeste(p.valorAtributo + somaDosDescontos(descontos({ atributo: p.atributo, pericia: 'ocultismo' })), p.bonus), p.atributo)
    const passou = r.total >= dt
    registrarRolagem(
      { kind: 'skill', label: comTeste(`Aprender ${ritual.name}, DT ${dt}: ${passou ? 'passou' : 'falhou'}`), detail: r.detalhe, dice: converter(r.dados), modifier: r.bonus, total: r.total, attack: null, damage: null, critical: r.natural === 20 },
      () => {
        queueMicrotask(pronto)
        if (!ehDaFicha(id)) return { texto: 'A ficha foi fechada antes: adicione o ritual à mão, se passou.' }
        const outras = [...(gasto ? [{ ...gasto, texto: 'O selo foi destruído.' }] : []), ...(saida ? [saida] : [])]
        if (!passou) return avisoDe(id, [{ texto: 'Não aprendeu. Dá para tentar de novo com outra ação de interlúdio.', devolver: null }, ...outras])
        if (semMudarNada()) return avisoDe(id, [{ texto: 'Entraria na ficha.', devolver: null }, ...outras])
        const novo = { ...ritual, id: crypto.randomUUID() }
        ficha.agente!.rituals.list.push(novo)
        const esquecer = () => (ficha.agente!.rituals.list = ficha.agente!.rituals.list.filter((x) => x.id !== novo.id))
        return avisoDe(id, [{ texto: `${ritual.name} entrou na ficha.`, devolver: esquecer }, ...outras])
      },
    )
  })
}

/** O que o interlúdio e a folga guardaram vale só até o fim da missão. */
export function acabarMissao() {
  const agente = ficha.agente
  if (!agente || ficha.somenteLeitura) return
  const antes = { ...agente.restBonuses }
  for (const { chave } of BONUS_GUARDADOS) agente.restBonuses[chave] = 0
  Object.assign(agente.restBonuses, { leisure: 0, manual: '', manualPlus: false, trouble: '' })
  void armarBonus(null)
  avisar({ tipo: 'info', titulo: 'Fim da missão', ...avisoDe(agente.id, [{ texto: 'Os bônus do interlúdio e da folga foram apagados.', devolver: () => (ficha.agente!.restBonuses = antes) }]) }, 10_000)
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
/** Uma ação da cena de hacking: `quantos` dados virtuais, nas que gastam. */
export function hackear(a: AcaoDeHacking, quantos = 1) {
  const agente = ficha.agente
  const h = hacking.atual
  if (!agente || !h || ficha.somenteLeitura || impedimento(h, a, agente.skills.tecnologia.training)) return
  const { id } = agente
  const { nome } = ACOES_DE_HACKING.find((x) => x.chave === a)!
  const dt = dtDaAcao(h, a)
  if (a === 'brechas' || a === 'rastros') {
    rolarPericia('tecnologia', h.dor ? -2 : 0, nome, { dt: dt!, aoFim: (passou, total) => {
      mudarHacking(id, (x) => testar(x, a, passou, total))
      return [{ texto: hacking.atual?.feitos[0] ?? '', devolver: null }]
    } })
    return
  }
  if (a !== 'codigos') return mudarHacking(id, (x) => programar(x, a, quantos))
  const r = rolarExpressao(`${Math.min(quantos, h.dados)}d6`)
  // Os uns rolados de novo já saem na jogada, para os dados mostrarem o que vale.
  const faces = r.dados.map((d) => d.valor)
  const novas = h.rastros ? faces.map((f) => (f === 1 ? rolarExpressao('1d6').total : 0)) : []
  const valem = faces.map((f, i) => novas[i] || f)
  const total = valem.reduce((t, f) => t + f, 0)
  registrarRolagem({ kind: 'free', label: comTeste(`Hacking: ${nome.toLowerCase()}`), detail: `[${valem.join(', ')}] = ${total}${novas.some(Boolean) ? ' · os 1 rolados de novo' : ''}`, dice: r.dados.map((d, i) => ({ value: valem[i], sides: d.lados, kept: true })), modifier: 0, total, attack: null, damage: null, critical: false }, () => {
    let i = 0
    const novos = novas.filter(Boolean)
    mudarHacking(id, (x) => void quebrar(x, faces, () => novos[i++] ?? 1))
    return { texto: hacking.atual?.feitos[0] ?? '' }
  })
}

export function passarRodadaDoHacking() {
  if (ficha.agente) mudarHacking(ficha.agente.id, (h) => void fecharRodada(h, () => rolarExpressao('2d6').total))
}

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
