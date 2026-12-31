import { describe, expect, it } from 'vitest'
import { criarAgente, semAcento } from './agentes'
import { conheceRitual, ENSINAM, serve, type EscolhaAberta } from './aprendizados'
import { calcular } from './calculos'
import { habilidadeDoCatalogo } from './catalogo'
import {
  arrumar,
  cotaRituais,
  escolhasEnsinadas,
  montarAgente,
  novasEscolhas,
  opcoesDaVaga,
  pendencias,
  periciasDaCriacao,
  podeAumentar,
  poderPorId,
  sugerirPericias,
  trilhasDaClasse,
  vagasDePoder,
  conferirRequisito,
  circuloMaximo,
  type Escolhas,
} from './criacao'
import { PODERES, RITUAIS } from './catalogo'
import { CRIACAO_CLASSES } from './catalogo/criacao'
import type { Agente } from './esquema'
import {
  TRILHA_DE_FORA,
  arrumarSubida,
  classeDaFicha,
  escolhasDaSubida,
  faltaDeAntes,
  ganhosDoNex,
  lembretesDaSubida,
  nexAcima,
  novaSubida,
  opcoesDeVaga,
  passarDeNivel,
  passosDaSubida,
  pendenciasDaSubida,
  podeMarcar,
  requisitoDaVaga,
  situacaoDe,
  treinoNovo,
  trilhaDaFicha,
  type Subida,
} from './nivel'
import { ATRIBUTOS, CHAVES_PERICIAS, NOMES_CLASSES, OPCOES_NEX, type ClasseCalculo } from './regras'

/** A primeira opção que serve em cada coisa que as habilidades ensinam. */
const aprenderTudo = (a: Agente, abertas: EscolhaAberta[]) =>
  Object.fromEntries(
    abertas.map((x) => [
      x.chave,
      x.vagas.map((v) => (v.tipo === 'ritual' ? RITUAIS.find((r) => serve(a, v, r.id) && !conheceRitual(a, r.id))! : PODERES.find((p) => serve(a, v, p.id) && !p.requisitos && !ENSINAM[semAcento(p.nome)])!).id),
    ]),
  )

/** Uma ficha completa pelo passo a passo, com tudo o que o NEX dá. */
function completa(classe: ClasseCalculo, nex: number): Agente {
  const c = CRIACAO_CLASSES[classe]
  let e: Escolhas = { ...novasEscolhas(), nome: 'Teste', origem: 'Policial', classe, nex, base: { ...c.atributos }, opcoesClasse: c.opcoes.map((p) => p[0]), afinidade: nex >= 50 ? 'sangue' : '' }
  if (nex >= 10) e.trilha = trilhasDaClasse(classe)[0].nome
  while (pendencias(e).some((p) => /aumentos? de atributo do NEX/.test(p.texto))) {
    const a = ATRIBUTOS.find((x) => podeAumentar(e, x))!
    e = { ...e, aumentos: { ...e.aumentos, [a]: e.aumentos[a] + 1 } }
  }
  for (const v of vagasDePoder(e)) {
    const p = opcoesDaVaga(e, v).find((x) => x.tipo === 'classe' && x.classe === classe && !x.id.includes('treinamento') && conferirRequisito(x, e, v) === 'ok')!
    e = { ...e, poderes: { ...e.poderes, [v.chave]: p.id } }
  }
  e = arrumar({ ...e, pericias: sugerirPericias(e) })
  const p = periciasDaCriacao(e)
  if (nex >= 35) e.grau35 = p.treinadas.slice(0, p.grau)
  if (nex >= 70) e.grau70 = p.treinadas.slice(0, p.grau)
  if (classe === 'Especialista') e.perito = p.treinadas.filter((x) => x !== 'luta' && x !== 'pontaria').slice(0, 2)
  const cota = cotaRituais(e)
  if (cota) e.rituais = RITUAIS.filter((r) => r.circulo === 1).slice(0, cota.total).map((r) => r.id)
  e.aprendidos = aprenderTudo(montarAgente(e), escolhasEnsinadas(e))
  expect(pendencias(e).filter((x) => x.passo !== 'equipamento'), `${classe} ${nex}`).toEqual([])
  return montarAgente(e)
}

/** Escolhe tudo o que a subida pede, com a primeira opção que serve. */
function preencher(agente: Agente, inicio: Subida): Subida {
  let s = arrumarSubida(agente, inicio)
  const com = (m: Partial<Subida>) => (s = arrumarSubida(agente, { ...s, ...m }))
  if (situacaoDe(agente, s).escolherTrilha) com({ trilha: trilhasDaClasse(s.classe)[0].nome })
  if (situacaoDe(agente, s).escolherAfinidade) com({ afinidade: 'nenhuma' })
  for (let i = situacaoDe(agente, s).aumentos.total; i > 0; i--) {
    const a = ATRIBUTOS.find((x) => agente.attributes[x] + s.aumentos[x] < 5)!
    com({ aumentos: { ...s.aumentos, [a]: s.aumentos[a] + 1 } })
  }
  for (const v of situacaoDe(agente, s).vagas) {
    const p = opcoesDeVaga(agente, s, v).find((x) => x.tipo === 'classe' && !x.id.includes('treinamento') && requisitoDaVaga(agente, s, x, v) === 'ok')!
    com({ poderes: { ...s.poderes, [v.chave]: p.id } })
  }
  for (const lista of ['treino', 'grau35', 'grau70'] as const)
    for (const p of CHAVES_PERICIAS) if (podeMarcar(agente, s, situacaoDe(agente, s), lista, p)) com({ [lista]: [...s[lista], p] })
  const falta = situacaoDe(agente, s).rituais.total
  const nomes = agente.rituals.list.map((r) => r.catalogId)
  com({ rituais: RITUAIS.filter((r) => r.circulo === 1 && !nomes.includes(r.id)).slice(0, falta).map((r) => r.id) })
  com({ aprendidos: aprenderTudo(passarDeNivel(agente, s), escolhasDaSubida(agente, s)) })
  return s
}

/** Como a ficha do print: vinda do C.R.I.S., com números à mão, trilha dentro da classe e sem ids do catálogo. */
const roberto = () =>
  criarAgente({
    info: { name: 'Roberto', class: 'Arcano Égide Paranormal', classCalc: 'Combatente', origin: 'Militar/Cultista Arrependido' },
    nex: 65,
    affinity: 'conhecimento',
    theme: 'conhecimento',
    attributes: { AGI: 2, FOR: 1, INT: 2, PRE: 4, VIG: 3 },
    resources: { pv: { maxOverride: 140 }, san: { maxOverride: 44 }, pe: { maxOverride: 79 } },
    abilities: [{ title: 'Ataque Especial' }, { title: 'NEX 10% - Marcado pelo Outro Lado' }, { title: 'Transcender' }, { title: 'Sensitivo' }, { title: 'Poder inventado' }],
    skills: { ocultismo: { training: 10 }, vontade: { training: 10 }, luta: { training: 5 } },
    rituals: { dt: 30, list: [{ name: 'Decadência', circle: 1 }] },
  })

describe('ler a ficha', () => {
  it('acha a classe e a trilha escritas de vários jeitos', () => {
    const com = (info: object, resto: object = {}) => criarAgente({ info, ...resto })
    expect(classeDaFicha(roberto())).toBe('Arcano')
    expect(trilhaDaFicha(roberto(), 'Arcano')).toBe(TRILHA_DE_FORA)
    expect(trilhaDaFicha(com({ class: 'Holista', track: 'xama' }), 'Holista')).toBe('Xamã')
    expect(trilhaDaFicha(com({ class: 'Arcano Monge Arcano' }), 'Arcano')).toBe('Monge Arcano')
    expect(trilhaDaFicha(com({ class: 'Combatente' }), 'Combatente')).toBe('')
    expect(classeDaFicha(com({ classCalc: 'Ocultista' }))).toBe('Ocultista')
    expect(trilhaDaFicha(com({ class: 'Combatente' }, { abilities: [{ title: 'A Favorita' }, { title: 'Técnica Secreta' }] }), 'Combatente')).toBe('Aniquilador')
  })
})

/** O sobrevivente sobe por estágio. */
const CLASSES_COM_NEX = NOMES_CLASSES.filter((c) => c !== 'Sobrevivente')

describe('fichas completas', () => {
  it('nada parece faltar de antes, em nenhuma classe nem NEX', () => {
    for (const classe of CLASSES_COM_NEX)
      for (const nex of OPCOES_NEX.slice(0, -1)) {
        const a = completa(classe, nex)
        expect(faltaDeAntes(a, novaSubida(a)), `${classe} ${nex}`).toEqual([])
      }
  })

  it('subir dá a mesma ficha que criar já no NEX de cima, nas quantidades e nos números', () => {
    const resumo = (a: Agente) => {
      const c = calcular(a)
      return {
        soma: ATRIBUTOS.reduce((t, k) => t + a.attributes[k], 0),
        atributos: a.attributes,
        habilidades: a.abilities.length - a.abilities.flatMap((h) => h.learned.filter((x) => PODERES.some((p) => p.id === x))).length,
        rituais: a.rituals.list.length,
        numeros: [c.pv.max, c.pe.max, c.san.max],
        manual: [c.pv.manual, c.pe.manual, c.san.manual],
      }
    }
    for (const classe of CLASSES_COM_NEX)
      for (const [de, para] of [[5, 10], [5, 35], [10, 15], [15, 20], [30, 50], [45, 70], [65, 99], [5, 99]]) {
        const a = completa(classe, de)
        const s = preencher(a, novaSubida(a, para))
        expect(pendenciasDaSubida(a, s), `${classe} ${de}-${para}`).toEqual([])
        const novo = passarDeNivel(a, s)
        // Os aumentos podem ir para lugares diferentes: refaz a comparação com os mesmos atributos.
        const direto = { ...completa(classe, para), attributes: novo.attributes }
        expect({ ...resumo(novo), manual: 0 }, `${classe} ${de}-${para}`).toEqual({ ...resumo(direto), manual: 0 })
        expect(resumo(novo).manual).toEqual([false, false, false])
        expect(novo.resources.pv.current).toBe(calcular(novo).pv.max)
        expect(faltaDeAntes(novo, { ...s, de: para, completar: false }), `${classe} ${de}-${para} depois`).toEqual([])
      }
  })
})

describe('ficha vinda do C.R.I.S.', () => {
  it('os números à mão sobem só o que o nível dá, e nada some', () => {
    const a = roberto()
    a.resources.pv.current = 59
    a.resources.san.current = 23
    const s = arrumarSubida(a, novaSubida(a, 70))
    const novo = passarDeNivel(a, s)
    // Arcano: +4 PV + VIG 3, +2 PE + PRE 4 e +4 SAN.
    expect(novo.resources.pv).toEqual({ current: 66, maxOverride: 147 })
    expect(novo.resources.san).toEqual({ current: 27, maxOverride: 48 })
    // Os 79 PE digitados já eram os da regra do Arcano: volta a ser automático.
    expect(novo.resources.pe.maxOverride).toBeNull()
    expect(calcular(novo).pe.max).toBe(85)
    expect(novo.rituals.dt).toBe(31)
    expect(novo.nex).toBe(70)
    expect(novo.info).toEqual({ ...a.info, classCalc: 'Arcano' })
    expect(novo.abilities.slice(0, a.abilities.length)).toEqual(a.abilities)
    expect(novo.rituals.list).toEqual(a.rituals.list)
    expect(novo.skills).toEqual(a.skills)
    expect(novo.theme).toBe('conhecimento')
  })

  it('pede só o que é do NEX novo; o de antes entra se a pessoa quiser', () => {
    const a = roberto()
    const s = novaSubida(a, 70)
    expect(pendenciasDaSubida(a, s).map((p) => p.texto)).toEqual(['Falta escolher 3 perícias para subir de grau no NEX 70%', 'Falta escolher 1 ritual'])
    expect(faltaDeAntes(a, s).join()).toMatch(/perícias treinadas.*graus? de treinamento.*poderes ou habilidades.*rituais/)
    const tudo = situacaoDe(a, { ...s, completar: true })
    // 4 poderes até o 65% mais a Versatilidade, menos Transcender com Sensitivo (uma vaga só).
    expect(tudo.vagas.filter((v) => v.chave.startsWith('antes'))).toHaveLength(4)
    expect(tudo.recebidos).toEqual([])
    expect(tudo.rituais.total).toBe(1 + 6)
  })

  it('volta a ser automático quando o número à mão é o das regras', () => {
    const a = completa('Combatente', 20)
    a.resources.pv.maxOverride = calcular(a).pv.max
    a.peLimitOverride = 4
    const novo = passarDeNivel(a, novaSubida(a))
    expect(novo.resources.pv.maxOverride).toBeNull()
    expect(novo.peLimitOverride).toBeNull()
  })

  it('trilha fora do catálogo vira lembrete, e não pendência', () => {
    const a = roberto()
    expect(lembretesDaSubida(novaSubida(a, 99))[0]).toContain('99%')
    expect(lembretesDaSubida(novaSubida(a, 70))).toEqual([])
    expect(situacaoDe(a, novaSubida(a)).escolherTrilha).toBe(false)
  })
})

describe('regras de cada escolha', () => {
  it('Intelecto dá perícia, também para o grau de treinamento', () => {
    const a = completa('Combatente', 45)
    const s = arrumarSubida(a, { ...novaSubida(a, 50), aumentos: { AGI: 0, FOR: 0, INT: 1, PRE: 0, VIG: 0 } })
    expect(situacaoDe(a, s).treino.total).toBe(1)
    expect(passosDaSubida(situacaoDe(a, s))).toEqual(['nivel', 'atributos', 'pericias', 'poderes', 'revisao'])
    expect(passosDaSubida(situacaoDe(a, novaSubida(a, 50)))).not.toContain('pericias')
  })

  it('Treinamento em Perícia treina duas ou sobe o grau das que já tem, até o do NEX', () => {
    const a = completa('Combatente', 40)
    const s = arrumarSubida(a, { ...novaSubida(a, 45), poderes: { 45: 'combatente-treinamento-em-pericia' } })
    const x = situacaoDe(a, s)
    expect(x.treino.total).toBe(2)
    const veterana = CHAVES_PERICIAS.find((p) => a.skills[p].training === 10)!
    const treinada = CHAVES_PERICIAS.find((p) => a.skills[p].training === 5)!
    expect(podeMarcar(a, s, x, 'treino', veterana)).toBe(false)
    expect(podeMarcar(a, s, x, 'treino', treinada)).toBe(true)
    expect(treinoNovo(a, { ...s, treino: [treinada] }, treinada)).toBe(10)
  })

  it('quem cruza o 35% e o 70% de uma vez pode levar a mesma perícia até expert', () => {
    const a = completa('Combatente', 30)
    const p = CHAVES_PERICIAS.find((x) => a.skills[x].training === 5)!
    const s = arrumarSubida(a, { ...novaSubida(a, 70), grau35: [p] })
    expect(podeMarcar(a, s, situacaoDe(a, s), 'grau70', p)).toBe(true)
    expect(treinoNovo(a, { ...s, grau70: [p] }, p)).toBe(15)
  })

  it('poder repetido só com afinidade, e sem somar o bônus de novo', () => {
    const a = completa('Combatente', 55)
    a.abilities.push(habilidadeDoCatalogo(poderPorId('sangue-de-ferro')!))
    const vaga = situacaoDe(a, novaSubida(a)).vagas[0]
    const oferece = (x: Agente) => opcoesDeVaga(x, novaSubida(x), vaga).some((p) => p.id === 'sangue-de-ferro')
    expect(oferece(a)).toBe(true)
    expect(oferece({ ...a, affinity: 'morte' })).toBe(false)
    const novo = passarDeNivel(a, { ...novaSubida(a), poderes: { 60: 'sangue-de-ferro' } })
    const h = novo.abilities.at(-1)!
    expect(h.title).toBe('Sangue de Ferro (Afinidade)')
    // Veio pelo Transcender: só o preço, sem os PV outra vez.
    expect(h.automation).toEqual([{ target: 'san.max', perNex: 0, flat: -3 }])
  })

  it('Aprender Ritual dá um ritual a mais, do círculo do NEX', () => {
    const a = completa('Combatente', 40)
    const s = arrumarSubida(a, { ...novaSubida(a, 45), poderes: { 45: 'aprender-ritual' } })
    expect(situacaoDe(a, s).rituais).toMatchObject({ total: 1, doCirculo: [1, 1, 0, 0], circuloMaximo: 2 })
  })

  it('Dedicação sobe junto com o NEX', () => {
    const a = completa('Combatente', 10)
    a.abilities.push({ ...habilidadeDoCatalogo(poderPorId('dedicacao')!), automation: [{ target: 'pe.max', perNex: 0, flat: 1 }] })
    expect(passarDeNivel(a, novaSubida(a, 25)).abilities.find((h) => h.catalogId === 'dedicacao')!.automation[0].flat).toBe(3)
  })

  it('trilha escolhida só agora traz também os poderes dos NEX passados; recusado fica de fora', () => {
    const a = criarAgente({ info: { class: 'Combatente' }, nex: 40 })
    const s = arrumarSubida(a, { ...novaSubida(a, 45), trilha: 'Aniquilador' })
    expect(situacaoDe(a, s).recebidos.map((r) => r.poder.nome)).toEqual(['A Favorita', 'Técnica Secreta'])
    const novo = passarDeNivel(a, { ...s, recusados: ['aniquilador-a-favorita'] })
    expect(novo.abilities.map((h) => h.title)).toEqual(['Técnica Secreta'])
    expect(novo.info.track).toBe('Aniquilador')
  })

  it('afinidade muda o tema da ficha; NEX 99% não tem para onde subir', () => {
    const a = completa('Ocultista', 45)
    const novo = passarDeNivel(a, { ...novaSubida(a, 50), afinidade: 'energia' })
    expect([novo.affinity, novo.theme]).toEqual(['energia', 'energia'])
    expect(nexAcima(99)).toEqual([])
    expect(nexAcima(90)).toEqual([95, 99])
  })

  it('diz o que cada NEX dá', () => {
    expect(ganhosDoNex('Arcano', 70)).toEqual(['Grau de treinamento', '1 ritual'])
    expect(ganhosDoNex('Combatente', 50)).toEqual(['Aumento de atributo', 'Versatilidade', 'Afinidade'])
    expect(ganhosDoNex('Holista', 10)).toEqual(['Trilha', 'Marcado pelo Outro Lado', '2 rituais'])
    expect(ganhosDoNex('Ocultista', 85)).toEqual(['Rituais de 4º círculo', '1 ritual'])
    expect(circuloMaximo(85)).toBe(4)
  })
})
