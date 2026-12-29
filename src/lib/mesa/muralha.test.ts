// Dezenas de situações de luz, portas, paredes e névoa. Cada uma diz o que se vê e o que não se vê, e ainda
// compara o mapa inteiro, no mestre e na tela do jogador, com uma conta feita à parte (`bancada.ts`).
import { describe, expect, it } from 'vitest'
import { casa, cenaDeTeste, cenaSorteada, comparar, lanterna, luz, parede, sorteio, telaDe, token, type Ponto } from './bancada'
import { dimensoes, type Area, type Cena, type Parede, type Token } from './cena'
import { casasDoTraco } from './pincel'
import { Observador, Recebido } from './recorte'
import { atravessa, bloqueios, comPorta, cruzamentos, longeDaParede, semParede, usarPorta } from './visao'

type Casa = [coluna: number, linha: number]
interface Situacao extends Partial<Cena> {
  /** De quem é a tela; sem isto, só a Ana, na casa 3, 3. */
  olhos?: string[]
  sim: Casa[]
  nao: Casa[]
  /** Quem aparece para ela, além dos olhos. */
  aparece?: string[]
}
const ana = (extra: Partial<Token> = {}, onde: Casa = [3, 3]) => token('ana', casa(...onde), extra)
const bicho = (onde: Casa, extra: Partial<Token> = {}, id = 'bicho') => token(id, casa(...onde), extra)
/** Parede em pé no meio do mapa, entre as casas 7 e 8; `vao` = linhas abertas. */
const meio = (vao?: [number, number], x = 640): Parede[] => (vao ? [parede(x, 0, x, vao[0] * 80), parede(x, vao[1] * 80, x, 640)] : [parede(x, 0, x, 640)])
const comPortaNoMeio = (porta: 'aberta' | 'fechada') => [...meio([3, 4]), parede(640, 240, 640, 320, porta)]
const revelar = (coluna: number, linha: number, l: number, a: number): Area => ({ modo: 'revelar', x: coluna * 80, y: linha * 80, l: l * 80, a: a * 80 })
const cobrir = (...r: Parameters<typeof revelar>): Area => ({ ...revelar(...r), modo: 'cobrir' })
const nevoa = (...areas: Area[]) => ({ ligada: true, areas })
/** Sala fechada das casas c1, l1 até antes de c2, l2. */
const sala = (c1: number, l1: number, c2: number, l2: number) => {
  const [x1, y1, x2, y2] = [c1, l1, c2, l2].map((v) => v * 80)
  return [parede(x1, y1, x2, y1), parede(x2, y1, x2, y2), parede(x2, y2, x1, y2), parede(x1, y2, x1, y1)]
}

const situacoes: Record<string, Record<string, Situacao>> = {
  Paredes: {
    'sem parede, vê tudo': { sim: [[0, 0], [15, 7], [8, 3]], nao: [] },
    'uma parede de ponta a ponta esconde o outro lado': { paredes: meio(), tokens: [ana(), bicho([12, 3])], sim: [[0, 0], [7, 7]], nao: [[8, 3], [15, 0]], aparece: [] },
    'meia parede faz sombra só atrás dela': { paredes: [parede(640, 0, 640, 280)], sim: [[8, 7], [15, 5]], nao: [[8, 0], [15, 2]] },
    'parede solta no meio: vê dos dois lados': { paredes: [parede(640, 200, 640, 360)], sim: [[15, 0], [15, 7]], nao: [[12, 3]] },
    'parede na diagonal': { paredes: [parede(480, 0, 800, 640)], sim: [[4, 7], [5, 0]], nao: [[15, 3], [10, 7]] },
    'duas paredes em X': { paredes: [parede(480, 40, 800, 600), parede(800, 40, 480, 600)], sim: [[4, 0], [4, 7], [6, 3], [7, 3]], nao: [[7, 0], [9, 3], [15, 3]] },
    'paredes em T': { paredes: [parede(640, 0, 640, 320), parede(640, 160, 960, 160)], tokens: [ana({}, [3, 6])], sim: [[15, 7]], nao: [[9, 1], [9, 0]] },
    'canto em L': { paredes: [parede(400, 160, 400, 400), parede(400, 400, 160, 400)], sim: [[1, 1], [4, 4], [4, 3]], nao: [[6, 3], [4, 6], [10, 5]] },
    'dentro de uma sala fechada': { paredes: sala(2, 2, 5, 5), sim: [[2, 2], [4, 4]], nao: [[1, 1], [6, 3], [3, 6], [15, 7]] },
    'fora da sala fechada, não vê dentro': { paredes: sala(7, 1, 11, 5), tokens: [ana(), bicho([9, 3])], sim: [[6, 3], [7, 0], [9, 7]], nao: [[7, 1], [9, 3], [10, 4], [13, 3]], aparece: [] },
    'parede grossa, com dois riscos': { paredes: [...meio(), ...meio(undefined, 660)], sim: [[7, 3]], nao: [[8, 3], [12, 0]] },
    'a mesma parede duas vezes': { paredes: [...meio(), ...meio()], sim: [[7, 3]], nao: [[8, 3]] },
    'parede em muitos pedaços não tem fresta': { paredes: Array.from({ length: 64 }, (_, i) => parede(640 + (i % 2) * 3, i * 10, 640 + ((i + 1) % 2) * 3, i * 10 + 10)), tokens: [ana(), bicho([12, 5])], sim: [[7, 3]], nao: [[8, 3], [15, 0], [15, 7]], aparece: [] },
    'parede que passa da beirada do mapa': { paredes: [parede(640, -300, 640, 900)], sim: [[7, 0]], nao: [[8, 0], [8, 7]] },
    'parede bem na beirada não muda nada': { paredes: [parede(0, 0, 1280, 0), parede(0, 0, 0, 640)], sim: [[0, 0], [15, 7]], nao: [] },
    'parede sem comprimento não atrapalha': { paredes: [parede(640, 280, 640, 280)], sim: [[8, 3], [15, 3]], nao: [] },
    'pilar: quatro paredes pequenas': { paredes: sala(7, 3, 8, 4), sim: [[7, 0], [15, 0], [7, 6]], nao: [[9, 3], [15, 3]] },
    'corredor que dobra: não vê depois da curva': { paredes: [parede(0, 240, 640, 240), parede(0, 320, 560, 320), parede(640, 240, 640, 640), parede(560, 320, 560, 640)], tokens: [ana(), bicho([7, 7])], sim: [[0, 3], [7, 3]], nao: [[7, 7], [3, 1], [3, 6]], aparece: [] },
    'token colado na parede não vê o outro lado': { paredes: meio(), tokens: [token('ana', { x: 639, y: 280 })], sim: [[7, 0], [0, 7]], nao: [[8, 3], [8, 0]] },
    'token no canto da sala não vê fora dela': { paredes: sala(2, 2, 5, 5), tokens: [token('ana', { x: 162, y: 162 })], sim: [[4, 4]], nao: [[1, 1], [1, 3], [3, 1], [6, 6]] },
  },
  Portas: {
    'fechada segura a visão': { paredes: comPortaNoMeio('fechada'), tokens: [ana(), bicho([12, 3])], sim: [[7, 3]], nao: [[8, 3], [12, 3]], aparece: [] },
    'aberta deixa ver só pelo vão': { paredes: comPortaNoMeio('aberta'), tokens: [ana(), bicho([12, 3])], sim: [[8, 3], [15, 3]], nao: [[8, 0], [8, 7]], aparece: ['bicho'] },
    'duas portas em fila, as duas abertas': { paredes: [...comPortaNoMeio('aberta'), ...meio([3, 4], 960), parede(960, 240, 960, 320, 'aberta')], sim: [[9, 3], [14, 3]], nao: [[13, 0], [13, 7]] },
    'duas portas em fila, a segunda fechada': { paredes: [...comPortaNoMeio('aberta'), ...meio([3, 4], 960), parede(960, 240, 960, 320, 'fechada')], sim: [[9, 3]], nao: [[14, 3]] },
    'duas portas na mesma parede, uma aberta': { paredes: [parede(640, 0, 640, 80), parede(640, 80, 640, 160, 'fechada'), parede(640, 160, 640, 240), parede(640, 240, 640, 320, 'aberta'), parede(640, 320, 640, 640)], sim: [[10, 3]], nao: [[10, 0], [9, 1]] },
    'porta solta e fechada faz sombra': { paredes: [parede(640, 240, 640, 320, 'fechada')], sim: [[12, 0], [12, 7]], nao: [[9, 3]] },
    'porta solta e aberta não faz nada': { paredes: [parede(640, 240, 640, 320, 'aberta')], sim: [[9, 3], [15, 3]], nao: [] },
    'porta aberta na diagonal': { paredes: [parede(480, 0, 580, 200), parede(580, 200, 660, 360, 'aberta'), parede(660, 360, 800, 640)], sim: [[9, 3]], nao: [[12, 7], [14, 0]] },
    'porta aberta na quina da sala': { paredes: [parede(560, 160, 560, 240, 'aberta'), parede(560, 240, 560, 480), parede(560, 160, 960, 160), parede(960, 160, 960, 480), parede(560, 480, 960, 480)], sim: [[7, 2]], nao: [[8, 5], [11, 4], [9, 1]] },
    'parede por cima de porta aberta ainda segura': { paredes: [...comPortaNoMeio('aberta'), ...meio()], sim: [[7, 3]], nao: [[8, 3]] },
  },
  Luz: {
    'no escuro sem luz, só o próprio lugar': { escuro: true, tokens: [ana(), bicho([5, 3])], sim: [[3, 3]], nao: [[5, 3], [3, 5]], aparece: [] },
    'a tocha de quem olha': { escuro: true, tokens: [ana({ luz: 3 }), bicho([5, 3]), bicho([9, 3], {}, 'longe')], sim: [[5, 3], [3, 5]], nao: [[8, 3]], aparece: ['bicho'] },
    'a luz do outro lado da parede não passa': { escuro: true, paredes: meio(), luzes: [luz(casa(9, 3), 8)], sim: [[3, 3]], nao: [[7, 3], [9, 3], [5, 0]] },
    'a luz passa pela porta aberta': { escuro: true, paredes: comPortaNoMeio('aberta'), luzes: [luz(casa(9, 3), 8)], tokens: [ana(), bicho([9, 3])], sim: [[7, 3], [9, 3]], nao: [[7, 0], [9, 0], [1, 7]], aparece: ['bicho'] },
    'a luz não passa pela porta fechada': { escuro: true, paredes: comPortaNoMeio('fechada'), luzes: [luz(casa(9, 3), 8)], sim: [], nao: [[7, 3], [9, 3]] },
    'sala iluminada vista de longe, no escuro': { escuro: true, paredes: comPortaNoMeio('aberta'), luzes: [luz(casa(12, 3), 2)], tokens: [ana(), bicho([12, 3])], sim: [[12, 3], [11, 3]], nao: [[8, 3], [5, 3]], aparece: ['bicho'] },
    'a lanterna ilumina só para a frente': { escuro: true, tokens: [ana(lanterna(8, 0)), bicho([7, 3]), bicho([1, 3], {}, 'atras')], sim: [[3, 3], [7, 3], [10, 3]], nao: [[1, 3], [3, 6], [3, 0], [13, 3]], aparece: ['bicho'] },
    'a lanterna para na parede': { escuro: true, paredes: meio(), tokens: [ana(lanterna(12, 0)), bicho([10, 3])], sim: [[7, 3]], nao: [[8, 3], [10, 3]], aparece: [] },
    'a lanterna de outro mostra quem a segura e a frente dele': { escuro: true, tokens: [ana(), bicho([8, 3], lanterna(4, 90))], sim: [[8, 3], [8, 6]], nao: [[8, 0], [6, 3], [10, 3]], aparece: ['bicho'] },
    'lanterna pela porta aberta': { escuro: true, paredes: comPortaNoMeio('aberta'), tokens: [ana(lanterna(12, 0)), bicho([10, 3])], sim: [[10, 3]], nao: [[10, 0], [10, 6], [1, 3]], aparece: ['bicho'] },
    'poste que aponta para um lado': { escuro: true, luzes: [luz(casa(8, 3), 4, { abertura: 90, rumo: 180 })], sim: [[6, 3], [7, 3]], nao: [[10, 3], [8, 0], [8, 6]] },
    'facho com mais de meia volta': { escuro: true, tokens: [ana(lanterna(4, 0, 270))], sim: [[6, 3], [3, 0], [3, 6]], nao: [[1, 3]] },
    'a luz acaba no alcance dela': { escuro: true, luzes: [luz(casa(8, 3), 2)], sim: [[8, 3], [9, 3], [8, 5]], nao: [[11, 3], [5, 3], [10, 5]] },
    'duas luzes somam': { escuro: true, luzes: [luz(casa(7, 1), 1.2), luz(casa(11, 6), 1.2)], sim: [[7, 1], [11, 6], [8, 1]], nao: [[9, 3]] },
    'luzes que se cruzam em volta de um pilar': { escuro: true, paredes: sala(7, 3, 8, 4), luzes: [luz(casa(7, 1), 6), luz(casa(7, 6), 6)], sim: [[6, 3], [7, 1], [7, 6]], nao: [[7, 3], [9, 3]] },
    'luz num canto da sala': { escuro: true, paredes: sala(1, 1, 6, 6), luzes: [luz({ x: 90, y: 90 }, 9)], sim: [[1, 1], [5, 5]], nao: [[0, 0], [6, 6], [8, 3]] },
    'luz encostada na parede clareia só o lado dela': { escuro: true, paredes: meio(), luzes: [luz({ x: 636, y: 280 }, 5)], sim: [[6, 3], [7, 1]], nao: [[8, 3], [9, 3]] },
    'luz colada na ponta de uma parede passa rente a ela': { escuro: true, paredes: [parede(640, 280, 940, 180)], luzes: [luz({ x: 942, y: 181 }, 6)], tokens: [ana({}, [14, 5])], sim: [[13, 1], [13, 4]], nao: [[8, 1], [3, 3]] },
    'a tocha de um token escondido não acende nada': { escuro: true, tokens: [ana(), bicho([6, 3], { luz: 5, oculto: true })], sim: [], nao: [[6, 3], [5, 3]], aparece: [] },
    'a tocha de quem está atrás da parede não aparece': { escuro: true, paredes: meio(), tokens: [ana(), bicho([9, 3], { luz: 8 })], sim: [], nao: [[7, 3], [9, 3]], aparece: [] },
    'o clarão da tocha aparece sem quem a carrega': { escuro: true, paredes: [parede(640, 0, 640, 400)], tokens: [ana(), bicho([9, 2], { luz: 6 })], sim: [[8, 7], [10, 6]], nao: [[9, 2], [2, 2]], aparece: [] },
    'com o mapa claro e sem alcance, a luz não muda nada': { luzes: [luz(casa(9, 3), 2)], sim: [[0, 0], [15, 7]], nao: [] },
    'luz pequena de um token enorme sai da borda dele': { escuro: true, tokens: [ana(), token('ogro', { x: 800, y: 320 }, { tamanho: 4, luz: 1 })], sim: [[8, 2], [11, 4]], nao: [[14, 4], [5, 4]], aparece: ['ogro'] },
  },
  Alcance: {
    'enxerga até ali e mais nada': { tokens: [ana({ alcance: 2 }), bicho([5, 3]), bicho([7, 3], {}, 'longe')], sim: [[5, 3], [3, 1]], nao: [[6, 3], [3, 6]], aparece: ['bicho'] },
    'alcance zero vê só o próprio lugar': { tokens: [ana({ alcance: 0 })], sim: [[3, 3]], nao: [[4, 3], [3, 4]] },
    'alcance zero e uma luz: vê o que está claro': { tokens: [ana({ alcance: 0 })], luzes: [luz(casa(8, 3), 1)], sim: [[8, 3]], nao: [[5, 3]] },
    'visão no escuro passa do alcance da própria tocha': { escuro: true, tokens: [ana({ alcance: 5, luz: 1 })], sim: [[7, 3], [4, 3]], nao: [[10, 3]] },
    'o alcance para na parede': { escuro: true, paredes: meio(), tokens: [ana({ alcance: 10 })], sim: [[7, 3]], nao: [[8, 3], [9, 3]] },
    'alcance maior que o mapa': { tokens: [ana({ alcance: 500 })], sim: [[0, 0], [15, 7]], nao: [] },
  },
  'Mais de um personagem': {
    'junta o que os dois veem': { paredes: meio(), tokens: [ana(), token('ivo', casa(12, 3))], olhos: ['ana', 'ivo'], sim: [[0, 0], [15, 7]], nao: [] },
    'os dois no escuro, um com tocha': { escuro: true, paredes: meio(), tokens: [ana(), token('ivo', casa(12, 3), { luz: 2 })], olhos: ['ana', 'ivo'], sim: [[12, 3], [13, 3]], nao: [[5, 3], [8, 0]] },
    'a tocha do colega clareia para mim': { escuro: true, tokens: [ana(), token('ivo', casa(8, 3), { luz: 2 })], sim: [[8, 3], [9, 3]], nao: [[5, 3], [12, 3]], aparece: ['ivo'] },
    'sem personagem no mapa, não vê nada': { tokens: [bicho([5, 5])], olhos: [], sim: [], nao: [[0, 0], [5, 5]], aparece: [] },
  },
  Névoa: {
    'cobre mesmo o que está à vista': { nevoa: nevoa(revelar(0, 0, 6, 8)), tokens: [ana(), bicho([8, 3])], sim: [[5, 3], [0, 7]], nao: [[6, 3], [8, 3]], aparece: [] },
    'revelada atrás da parede continua escondida': { nevoa: nevoa(revelar(0, 0, 16, 8)), paredes: meio(), tokens: [ana(), bicho([9, 3])], sim: [[7, 3]], nao: [[8, 3], [9, 3]], aparece: [] },
    'sem visão por personagem, vale só a névoa': { visaoLigada: false, nevoa: nevoa(revelar(8, 0, 8, 8)), paredes: meio(), tokens: [ana(), bicho([9, 3])], sim: [[9, 3]], nao: [[5, 3]], aparece: ['bicho'] },
    'cobrir por cima e revelar de novo': { nevoa: nevoa(revelar(0, 0, 16, 8), cobrir(4, 0, 8, 8), revelar(6, 2, 2, 2)), sim: [[3, 0], [6, 3], [14, 3]], nao: [[5, 3], [9, 3]] },
    'pela porta aberta, só o pedaço sem névoa': { nevoa: nevoa(revelar(0, 0, 10, 8)), paredes: comPortaNoMeio('aberta'), tokens: [ana(), bicho([9, 3]), bicho([13, 3], {}, 'longe')], sim: [[9, 3]], nao: [[11, 3], [8, 0]], aparece: ['bicho'] },
    'luz embaixo da névoa não aparece': { escuro: true, nevoa: nevoa(revelar(0, 0, 6, 8)), luzes: [luz(casa(8, 3), 4)], sim: [[5, 3]], nao: [[8, 3], [7, 3]] },
    'token meio para fora da névoa aparece': { nevoa: nevoa(revelar(0, 0, 8, 8)), tokens: [ana(), token('bicho', { x: 640, y: 280 })], sim: [], nao: [], aparece: ['bicho'] },
    // Metade de cima atrás da parede, metade de baixo na névoa: nenhuma parte dele aparece.
    'token com uma parte na névoa e a outra atrás da parede não aparece': { nevoa: nevoa(revelar(0, 0, 16, 5)), paredes: [parede(720, 0, 720, 400)], tokens: [ana(), token('bicho', { x: 840, y: 400 }, { tamanho: 2 })], sim: [], nao: [[9, 2], [10, 6]], aparece: [] },
    'névoa ligada sem nada revelado': { nevoa: nevoa(), tokens: [ana(), bicho([4, 3])], sim: [], nao: [[3, 3], [4, 3]], aparece: [] },
  },
  Tokens: {
    'grande atrás de parede pequena aparece pelos lados': { paredes: [parede(640, 260, 640, 300)], tokens: [ana(), token('ogro', { x: 760, y: 280 }, { tamanho: 3 })], sim: [], nao: [[8, 3]], aparece: ['ogro'] },
    'pequeno atrás da mesma parede some': { paredes: [parede(640, 240, 640, 320)], tokens: [ana(), token('rato', { x: 680, y: 280 }, { tamanho: 0.5 })], sim: [], nao: [], aparece: [] },
    'encostado do outro lado da parede não aparece': { paredes: meio(), tokens: [ana(), bicho([8, 3])], sim: [], nao: [], aparece: [] },
    'escondido pelo mestre nunca vai': { tokens: [ana(), bicho([5, 3], { oculto: true })], sim: [[5, 3]], nao: [], aparece: [] },
    'objeto do cenário atrás da parede não vai': { paredes: meio(), tokens: [ana(), bicho([10, 3], { objeto: true })], sim: [], nao: [], aparece: [] },
    'telhado à vista aparece': { tokens: [ana(), bicho([8, 3], { porCima: true, tamanho: 3 })], sim: [], nao: [], aparece: ['bicho'] },
  },
}

describe.each(Object.entries(situacoes))('%s', (_, grupo) => {
  it.each(Object.entries(grupo))('%s', (_, { sim, nao, aparece, olhos = ['ana'], ...extra }) => {
    const c = cenaDeTeste({ tokens: [ana()], ...extra })
    const tela = telaDe(c, olhos)
    for (const [casas, certo] of [[sim, true], [nao, false]] as const) {
      for (const q of casas) {
        if (tela.olhar) expect(tela.olhar.ve(casa(...q)), `mestre, casa ${q}`).toBe(certo)
        expect(tela.mostra(casa(...q)), `jogador, casa ${q}`).toBe(certo)
      }
    }
    if (aparece) {
      expect(tela.tokens.filter((t) => !olhos.includes(t))).toEqual(aparece)
      // O que não aparece nem sai do navegador do mestre.
      expect(tela.cena.tokens.map((t) => t.id).filter((t) => !olhos.includes(t))).toEqual(aparece)
    }
    const d = comparar(c, olhos, 32)
    expect(d).toMatchObject({ mestre: [], jogador: [], tokens: [] })
    expect(d.pontos).toBeGreaterThan(400)
  })
})

describe('mexendo nas portas', () => {
  let n = 0
  const novo = () => `n${n++}`
  const ve = (paredes: Parede[], onde: Casa = [12, 3]) => {
    const d = comparar(cenaDeTeste({ tokens: [ana()], paredes }), ['ana'], 32)
    expect(d).toMatchObject({ mestre: [], jogador: [] })
    return telaDe(cenaDeTeste({ tokens: [ana()], paredes }), ['ana']).mostra(casa(...onde))
  }
  const porta = { x1: 640, y1: 240, x2: 640, y2: 320 }
  const usar = (p: Parede[], grossura?: number) => usarPorta(p, p.find((s) => s.porta)!.id, novo, grossura)

  it('pôr, abrir, fechar, abrir e apagar', () => {
    let p = comPorta(meio(), porta, 10, novo)
    expect(ve(p)).toBe(false)
    p = usar(p)
    expect(ve(p)).toBe(true)
    p = usar(p)
    expect(ve(p)).toBe(false)
    p = semParede(usar(p), p.find((s) => s.porta)!.id)
    expect(ve(p)).toBe(false)
    expect(p).toHaveLength(1)
  })

  it('na parede grossa e em paredes repetidas', () => {
    for (const [paredes, grossura] of [[[...meio(), ...meio(undefined, 656)], 20], [[...meio(), ...meio(), ...meio()], 1]] as const) {
      const p = comPorta([...paredes], porta, 10, novo, grossura)
      expect(ve(p)).toBe(false)
      expect(ve(usar(p, grossura))).toBe(true)
    }
  })

  it('na parede inclinada', () => {
    const p = comPorta([parede(560, 0, 720, 640)], { x1: 622, y1: 240, x2: 642, y2: 320 }, 10, novo)
    expect([ve(p), ve(usar(p))]).toEqual([false, true])
  })

  it('duas portas na mesma parede são independentes', () => {
    let p = comPorta(comPorta(meio(), porta, 10, novo), { x1: 640, y1: 480, x2: 640, y2: 560 }, 10, novo)
    const [a, b] = p.filter((s) => s.porta).map((s) => s.id)
    p = usarPorta(p, a, novo)
    expect([ve(p), ve(p, [9, 7])]).toEqual([true, false])
    p = usarPorta(usarPorta(p, a, novo), b, novo)
    expect([ve(p), ve(p, [8, 6])]).toEqual([false, true])
  })

  it('a porta fechada chega ao jogador como parede: não dá para descobrir uma passagem secreta', () => {
    const { cena } = telaDe(cenaDeTeste({ tokens: [ana()], paredes: comPortaNoMeio('fechada') }), ['ana'])
    expect(cena.paredes).toMatchObject([{ x1: 640, y1: 0, x2: 640, y2: 640, porta: null }])
  })

  it('ninguém passa por parede nem porta fechada, nem pela junção delas', () => {
    const p = bloqueios({ paredes: comPortaNoMeio('fechada') })
    for (let y = 0; y <= 640; y += 8) expect(atravessa(p, { x: 600, y: 280 }, { x: 680, y })).toBe(true)
    const aberta = bloqueios({ paredes: comPortaNoMeio('aberta') })
    expect([atravessa(aberta, casa(7, 3), casa(8, 3)), atravessa(aberta, casa(7, 2), casa(8, 2)), atravessa(aberta, casa(7, 0), casa(7, 7))]).toEqual([false, true, false])
  })
})

describe('andando pela cena', () => {
  it('a tocha que anda vai abrindo a sala, e a luz nunca passa da parede', () => {
    for (let coluna = 0; coluna < 16; coluna++) {
      const c = cenaDeTeste({ escuro: true, paredes: comPortaNoMeio(coluna % 2 ? 'aberta' : 'fechada'), tokens: [ana({ luz: 3 }, [coluna, 3])] })
      expect(comparar(c, ['ana'], 32), `coluna ${coluna}`).toMatchObject({ mestre: [], jogador: [] })
    }
  })

  it('o mestre guarda contas entre um passo e outro sem errar nenhuma', () => {
    // O mesmo `Observador` a sessão inteira contra um novo a cada passo: anda, abre porta, acende, revela.
    const { um, entre, sim } = sorteio(77)
    const { cena: c } = cenaSorteada(77)
    Object.assign(c, { escuro: true, paredes: [...meio([1, 2], 320), parede(320, 80, 320, 160, 'fechada'), ...comPortaNoMeio('fechada')] })
    const velho = new Observador()
    for (let passo = 0; passo < 60; passo++) {
      const t = um(c.tokens)
      const vez = passo % 6
      if (vez < 2) Object.assign(t, { x: entre(0, 1280), y: entre(0, 640) })
      else if (vez === 2) c.paredes = c.paredes.map((p) => (p.porta && sim(0.5) ? { ...p, porta: p.porta === 'aberta' ? 'fechada' : 'aberta' } : p))
      else if (vez === 3) t.luz = t.luz ? null : 4
      else if (vez === 4) c.nevoa = { ligada: sim(0.7), areas: passo % 4 ? [...c.nevoa.areas, revelar(entre(0, 12), entre(0, 6), 3, 3)] : c.nevoa.areas.slice(0, -1) }
      else Object.assign(t, { oculto: sim(0.3), alcance: um([null, 0, 4]), tamanho: um([1, 2]) })
      velho.comecar()
      const [antes, agora] = [velho, new Observador()].map((o) => o.olhar(structuredClone(c), ['a', 'b'])!)
      expect(antes.amostras, `passo ${passo}`).toEqual(agora.amostras)
      expect(antes.luzes.map((l) => l.id).sort()).toEqual(agora.luzes.map((l) => l.id).sort())
    }
  })

  it('depois de muito andar, a tela do jogador continua igual à do mestre', () => {
    // As paredes já vistas se acumulam no jogador; nenhuma pode atrapalhar nem faltar.
    const { cena: c } = cenaSorteada(2069)
    const { entre } = sorteio(9)
    const [recebido, observador] = [new Recebido(), new Observador()]
    for (let passo = 0; passo < 25; passo++) {
      Object.assign(c.tokens[0], { x: entre(20, 1260), y: entre(20, 620) })
      c.paredes = c.paredes.map((p) => (p.porta ? { ...p, porta: passo % 3 ? 'aberta' : 'fechada' } : p))
      observador.comecar()
      const tela = telaDe(c, ['a'], recebido, observador)
      const nova = telaDe(c, ['a'])
      let erros = 0
      for (let y = 7; y < 640; y += 16) for (let x = 5; x < 1280; x += 16) if (tela.mostra({ x, y }) !== nova.mostra({ x, y })) erros++
      expect(erros, `passo ${passo}`).toBeLessThan(6)
    }
  })

  it('quem está arrastando não espia atrás da parede', () => {
    const c = cenaDeTeste({ paredes: meio(), tokens: [ana({}, [12, 3]), bicho([13, 3])] })
    const tela = telaDe(c, ['ana'], undefined, undefined, (t) => (t.id === 'ana' ? casa(3, 3) : t))
    expect([tela.mostra(casa(3, 0)), tela.mostra(casa(12, 3)), tela.tokens]).toEqual([true, false, ['ana']])
  })
})

describe('quinas e medidas', () => {
  it('acha onde as paredes se cruzam, e não onde só se encostam', () => {
    const contorno = { largura: 1280, altura: 640 }
    const ordem = (p: Ponto[]) => p.map((q) => [Math.round(q.x), Math.round(q.y)]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    expect(ordem(cruzamentos([parede(100, 100, 300, 300), parede(300, 100, 100, 300)], contorno))).toEqual([[200, 200]])
    expect(cruzamentos([parede(100, 100, 300, 100), parede(300, 100, 300, 300), parede(200, 100, 200, 300)], contorno)).toEqual([])
    expect(ordem(cruzamentos([parede(640, -50, 640, 700)], contorno))).toEqual([[640, 0], [640, 640]])
    expect(cruzamentos([parede(0, 50, 200, 50), parede(100, 50, 300, 50)], contorno)).toEqual([])
  })

  it('mapa esticado, grade pequena e metros diferentes', () => {
    for (const [mapa, tamanho, metros] of [[{ largura: 2560, altura: 640 }, 80, 1.5], [{ largura: 640, altura: 640 }, 25, 1.5], [{ largura: 3000, altura: 1500 }, 200, 3]] as const) {
      const { cena: c } = cenaSorteada(41)
      Object.assign(c.mapa!, mapa)
      Object.assign(c.grade, { tamanho, metros })
      const d = comparar(c, ['a'], dimensoes(c).largura / 40, 10)
      expect(d.mestre.length + d.jogador.length, `${mapa.largura} × ${mapa.altura}`).toBeLessThan(3)
      expect(d.tokens).toEqual([])
    }
  })

  it('a luz sai de cima da parede e do canto', () => {
    const paredes = sala(2, 2, 6, 6)
    for (const p of [{ x: 160, y: 300 }, { x: 160, y: 160 }, { x: 163, y: 158 }, { x: 480, y: 480 }]) {
      const q = longeDaParede(paredes, p, 8)
      const c = cenaDeTeste({ escuro: true, paredes, luzes: [luz(q, 20)], tokens: [ana()] })
      expect(comparar(c, ['ana'], 32), `${p.x}, ${p.y}`).toMatchObject({ mestre: [], jogador: [] })
      // De um lado só: ou dentro da sala, ou fora.
      const claro = (o: Casa, onde: Casa) => telaDe(cenaDeTeste({ escuro: true, paredes, luzes: [luz(q, 20)], tokens: [ana({}, o)] }), ['ana']).mostra(casa(...onde))
      expect([claro([3, 3], [4, 4]), claro([1, 1], [0, 1])].filter(Boolean), `${p.x}, ${p.y}`).toHaveLength(1)
    }
  })

  it('parede colada em quem olha: a sombra dela chega inteira à tela do jogador', () => {
    for (const x of [637, 639, 641, 648]) {
      const c = cenaDeTeste({ escuro: true, paredes: [parede(640, 200, 640, 640)], tokens: [token('ana', { x, y: 400 })], luzes: [luz(casa(1, 6), 4), luz(casa(14, 1), 4)] })
      expect(comparar(c, ['ana'], 32), `x = ${x}`).toMatchObject({ mestre: [], jogador: [] })
    }
  })

  it('o pincel de casas revela casas inteiras, nas duas grades', () => {
    for (const tipo of ['quadrada', 'hexagonal'] as const) {
      const c = cenaDeTeste({ visaoLigada: false, tokens: [ana()] })
      c.grade.tipo = tipo
      const ponta = tipo === 'quadrada' ? 'casas' : 'hexagonos'
      c.nevoa = nevoa({ modo: 'revelar', largura: 80, ponta, pontos: casasDoTraco(c, [], casa(2, 2), casa(9, 5), 2) })
      expect(comparar(c, ['ana'], 16), tipo).toMatchObject({ mestre: [], jogador: [] })
    }
  })
})

describe('cenas sorteadas', () => {
  // Salas, cavernas, riscos soltos e paredes grossas, com portas, luzes, névoa e tokens de todo tamanho.
  it.each([1, 101])('cem cenas a partir da %i', (primeira) => {
    let [pontos, erros] = [0, 0]
    for (let semente = primeira; semente < primeira + 100; semente++) {
      const { cena, olhos } = cenaSorteada(semente)
      const d = comparar(cena, olhos)
      pontos += d.pontos
      erros += d.mestre.length + d.jogador.length
      expect(d.tokens, `cena ${semente}`).toEqual([])
      expect(d.mestre.length + d.jogador.length, `cena ${semente}`).toBeLessThan(4)
    }
    expect(pontos).toBeGreaterThan(40_000)
    expect(erros).toBeLessThan(5)
  })
})
