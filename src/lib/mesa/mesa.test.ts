import { describe, expect, it } from 'vitest'
import { acompanhantes, cenaParaJogador, cenaSchema, cenaVazia, dentroDoMapa, gradePelaMarcacao, imagensDaCena, iniciais, jogadorPodeMover, lugarLivre, medir, modeloDe, nomeNumerado, posicaoFinal, proximaCor, redimensionarMapa, tamanhoPuxado, tamanhoGradeInicial, type Token } from './cena'
import { condicoesDaFicha, mudarCondicaoNaFicha } from '../condicoes'
import { comMetros, desenhoDoEfeito, efeitoArrastado, efeitoLevado, metrosDoEfeito } from './efeitos'
import { Historico } from './historico'
import { definirIniciativa, passarVez, porNaIniciativa, tirarDaIniciativa } from './iniciativa'
import { areaVisivel, bloqueios, comPorta, grudar, naVista, paredePerto, vistasDe } from './visao'
import { lerCopia, montarCopia } from './copia'
import { Juntador, lerDoJogador, lerDoMestre, LIMITE_VIDEO, partir, rolarNaMesa, ReceptorImagens, resultadoCurto, type Cabecalho } from './protocolo'

const H1 = 'a'.repeat(64)
const H2 = 'b'.repeat(64)
const token = (m: Partial<Token> = {}): Token => ({
  id: 't1', nome: 'Goblin', imagem: null, cor: '#2fbfa5', x: 35, y: 35, tamanho: 1, jogadorMove: true, soDono: true, dono: null, alcance: null, angulo: 0, luz: null, defesa: null, acoes: [], oculto: false, fichaId: null, pv: null, pvVisivel: true, formato: 'circulo', opacidade: 1, condicoes: [], formatoEscolhido: false, machucado: false, semPv: false, fixo: false, presoA: null, objeto: false, aura: null, ...m,
})

describe('cena da mesa', () => {
  it('a cena vazia passa pelo esquema', () => {
    expect(cenaSchema.safeParse(cenaVazia()).success).toBe(true)
  })

  it('encaixa lado ímpar no meio do quadrado e lado par na linha', () => {
    const c = cenaVazia()
    expect(posicaoFinal(c, { tamanho: 1 }, 80, 100)).toEqual({ x: 105, y: 105 })
    expect(posicaoFinal(c, { tamanho: 2 }, 80, 100)).toEqual({ x: 70, y: 70 })
    expect(posicaoFinal(c, { tamanho: 0.5 }, 80, 100)).toEqual({ x: 105, y: 105 })
  })

  it('sem encaixe só segura dentro do mapa', () => {
    const c = cenaVazia()
    c.grade.encaixar = false
    expect(posicaoFinal(c, { tamanho: 1 }, 81.5, 100)).toEqual({ x: 81.5, y: 100 })
    expect(dentroDoMapa(c, -50, 99999)).toEqual({ x: 0, y: 1400 })
  })

  it('na beirada de um mapa que não é múltiplo da grade, fica no último quadrado', () => {
    const c = { ...cenaVazia(), mapa: { imagem: H1, largura: 150, altura: 150, video: false } }
    expect(posicaoFinal(c, { tamanho: 1 }, 150, 0)).toEqual({ x: 105, y: 35 })
  })

  it('lista as imagens sem repetir, com o mapa primeiro', () => {
    const c = cenaVazia()
    c.tokens = [token({ imagem: H2 }), token({ id: 't2', imagem: H2 }), token({ id: 't3' })]
    c.mapa = { imagem: H1, largura: 10, altura: 10, video: false }
    expect(imagensDaCena(c)).toEqual([H1, H2])
  })

  it('iniciais, cor nova e grade inicial', () => {
    expect(iniciais('Roberto de Córdova')).toBe('RC')
    expect(iniciais('  ')).toBe('?')
    const c = cenaVazia()
    c.tokens = [token({ cor: proximaCor(c) })]
    expect(proximaCor(c)).not.toBe(c.tokens[0].cor)
    expect(tamanhoGradeInicial(3000, 2000)).toBe(100)
    expect(tamanhoGradeInicial(50, 50)).toBe(10)
  })
})

describe('paredes e visão', () => {
  const ids = () => {
    let n = 0
    return () => `p${++n}`
  }
  const parede = (x1: number, y1: number, x2: number, y2: number) => ({ id: `${x1}-${y1}-${x2}`, x1, y1, x2, y2, porta: null })
  /** O ponto está dentro do que se vê? */
  const ve = (area: { x: number; y: number }[], x: number, y: number) => {
    let dentro = false
    area.forEach((a, i) => {
      const b = area[(i + 1) % area.length]
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
    })
    return dentro
  }
  const mapa = { largura: 1000, altura: 1000, video: false }

  it('sem parede vê tudo; a parede esconde o que está atrás', () => {
    expect(ve(areaVisivel({ x: 500, y: 500 }, [], mapa), 990, 10)).toBe(true)
    const a = areaVisivel({ x: 200, y: 500 }, [parede(500, 300, 500, 700)], mapa)
    expect(ve(a, 450, 500)).toBe(true)
    expect(ve(a, 800, 500)).toBe(false)
    expect(ve(a, 800, 50)).toBe(true)
  })

  it('sala fechada não deixa ver fora; porta aberta deixa', () => {
    const c = cenaVazia()
    c.paredes = [parede(300, 300, 700, 300), parede(700, 300, 700, 700), parede(700, 700, 300, 700), parede(300, 700, 300, 300)]
    const daSala = () => areaVisivel({ x: 500, y: 500 }, bloqueios(c), mapa)
    for (const [x, y] of [[900, 500], [100, 100], [500, 950], [710, 290]]) expect(ve(daSala(), x, y)).toBe(false)
    c.paredes = comPorta(c.paredes, { x1: 703, y1: 550, x2: 698, y2: 450 }, 10, ids())
    expect(c.paredes).toHaveLength(6)
    expect(ve(daSala(), 900, 500)).toBe(false)
    c.paredes.find((p) => p.porta)!.porta = 'aberta'
    expect(ve(daSala(), 900, 500)).toBe(true)
    expect(ve(daSala(), 900, 900)).toBe(false)
  })

  it('pontas grudam e a parede mais perto é achada', () => {
    const p = [parede(0, 0, 100, 0), parede(0, 50, 100, 50)]
    expect(grudar(p, { x: 96, y: 3 }, 10)).toEqual({ x: 100, y: 0 })
    expect(grudar(p, { x: 50, y: 3 }, 10)).toEqual({ x: 50, y: 3 })
    expect(paredePerto(p, { x: 50, y: 44 }, 10)).toBe(p[1])
    expect(paredePerto(p, { x: 50, y: 25 }, 10)).toBeUndefined()
  })
})

describe('pinos do mestre', () => {
  it('só vão para os jogadores se ele mostrar, e acompanham o mapa', () => {
    const c = { ...cenaVazia(), mapa: { imagem: H1, largura: 1000, altura: 1000, video: false } }
    c.pinos = [{ id: 'p', x: 100, y: 200, titulo: 'Sala', texto: 'armadilha', visivel: false, imagem: null, cena: 'porao' }]
    expect(cenaParaJogador(c, true).pinos).toEqual([])
    c.pinos.push({ ...c.pinos[0], id: 'q', visivel: true })
    expect(cenaParaJogador(c, true).pinos.map((p) => [p.id, p.cena])).toEqual([['q', null]])
    redimensionarMapa(c, 2000, 500)
    expect(c.pinos[0]).toMatchObject({ x: 200, y: 100 })
  })
})

describe('quem move o token', () => {
  const ana = { nome: 'Ana', uid: 'u1' }
  it('só o dono, pelo nome ou pela ficha', () => {
    expect(jogadorPodeMover(token(), ana)).toBe(false)
    expect(jogadorPodeMover(token({ dono: ' ana' }), ana)).toBe(true)
    expect(jogadorPodeMover(token({ dono: 'Beto' }), ana)).toBe(false)
    expect(jogadorPodeMover(token(), ana, 'u1')).toBe(true)
    expect(jogadorPodeMover(token(), { nome: 'Ana' }, 'u1')).toBe(false)
  })
  it('sem a trava todos movem; só do mestre ou escondido, ninguém', () => {
    expect(jogadorPodeMover(token({ soDono: false }), ana)).toBe(true)
    expect(jogadorPodeMover(token({ soDono: false, jogadorMove: false }), ana)).toBe(false)
    expect(jogadorPodeMover(token({ dono: 'Ana', oculto: true }), ana)).toBe(false)
    expect(jogadorPodeMover(token({ dono: 'Ana', fixo: true }), ana)).toBe(false)
  })
})

describe('mensagens da mesa', () => {
  it('aceita as válidas e recusa o resto', () => {
    expect(lerDoJogador('{"t":"ola","nome":" Ana "}')).toEqual({ t: 'ola', nome: 'Ana' })
    expect(lerDoJogador('{"t":"mover","id":"t1","x":1,"y":2}')).toEqual({ t: 'mover', id: 't1', x: 1, y: 2 })
    for (const ruim of ['', 'x', '{"t":"ola","nome":""}', '{"t":"mover","id":"t1","x":"1","y":2}', '{"t":"pedir","imagem":"../x"}', 5])
      expect(lerDoJogador(ruim)).toBeNull()
  })

  it('o jogador não consegue mandar uma cena', () => {
    const cena = JSON.stringify({ t: 'cena', cena: cenaVazia() })
    expect(lerDoJogador(cena)).toBeNull()
    expect(lerDoMestre(cena)).toEqual({ t: 'cena', cena: cenaVazia(), meus: [], olhos: [], pvs: [], figuras: [], suaVez: false, desenhar: false })
  })
})

describe('token que acompanha outro', () => {
  it('vai junto, também por tabela e em círculo; preso no lugar não vai', () => {
    const c = cenaVazia()
    c.tokens = [token({ id: 'a', presoA: 'c' }), token({ id: 'b', presoA: 'a' }), token({ id: 'c', presoA: 'b' }), token({ id: 'd', presoA: 'a', fixo: true }), token({ id: 'e' })]
    expect(acompanhantes(c, ['a']).sort()).toEqual(['b', 'c'])
    expect(acompanhantes(c, ['e'])).toEqual([])
  })
})

describe('grade hexagonal', () => {
  const hex = () => {
    const c = cenaVazia()
    c.grade.tipo = 'hexagonal'
    return c
  }
  it('encaixa no centro do hexágono mais perto, nas duas linhas', () => {
    const alto = 70 / Math.sqrt(3)
    const p = posicaoFinal(hex(), { tamanho: 1 }, 40, 30)
    expect(p.x).toBeCloseTo(35)
    expect(p.y).toBeCloseTo(alto)
    const q = posicaoFinal(hex(), { tamanho: 1 }, 75, 100)
    expect(q.x).toBeCloseTo(70)
    expect(q.y).toBeCloseTo(alto * 2.5)
    // Encaixar de novo não anda, e os vizinhos ficam a um hexágono de distância.
    expect(posicaoFinal(hex(), { tamanho: 1 }, q.x, q.y)).toEqual(q)
    expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeCloseTo(70)
    expect(medir(hex(), p, q)).toBe('1 hexágono · 1,5 m')
  })
  it('na beirada continua dentro do mapa', () => {
    for (const [x, y] of [[0, 0], [2100, 1400], [2100, 0]]) {
      const p = posicaoFinal(hex(), { tamanho: 1 }, x, y)
      expect(p.x >= 0 && p.x <= 2100 && p.y >= 0 && p.y <= 1400).toBe(true)
      expect(Math.hypot(p.x - x, p.y - y)).toBeLessThan(75)
    }
  })
  it('alinha pela largura', () => {
    expect(gradePelaMarcacao({ x: 110, y: 10, l: 150, a: 5 }, 3, 'hexagonal')).toEqual({ tamanho: 50, x: 10, y: 10 })
  })
})

describe('dados da mesa', () => {
  it('soma e teste, com o crítico só no teste', () => {
    expect(rolarNaMesa({ tipo: 'soma', expressao: '2d6+3' }, () => 0.5)).toEqual({ titulo: '2d6+3 [4, 4]+3', resultado: '11', critico: false })
    const seq = [0.1, 0.99, 0.3]
    expect(rolarNaMesa({ tipo: 'teste', dados: 3, bonus: 5 }, () => seq.shift()!)).toEqual({ titulo: 'Teste [3d, 20, 7d]+5', resultado: '25', critico: true })
    expect(rolarNaMesa({ tipo: 'soma', expressao: 'abc' })).toBeNull()
  })
  it('pedido fora do limite não passa', () => {
    expect(lerDoJogador(JSON.stringify({ t: 'rolar', pedido: { tipo: 'teste', dados: 99, bonus: 0 } }))).toBeNull()
    expect(lerDoJogador(JSON.stringify({ t: 'rolar', pedido: { tipo: 'soma', expressao: 'd6' } }))).not.toBeNull()
  })
})

describe('imagens em pedaços', () => {
  const receber = () => {
    const prontas: { c: Cabecalho; total: number }[] = []
    const r = new ReceptorImagens((c, b) => prontas.push({ c, total: b.reduce((n, x) => n + x.byteLength, 0) }))
    return { r, prontas }
  }
  const cab = (m = {}) => JSON.stringify({ imagem: H1, tipo: 'image/png', tamanho: 30, ...m })

  it('junta os pedaços, uma imagem depois da outra', () => {
    const { r, prontas } = receber()
    r.receber(cab())
    r.receber(new ArrayBuffer(20))
    expect(prontas).toHaveLength(0)
    r.receber(new ArrayBuffer(10))
    r.receber(cab({ imagem: H2, tamanho: 5 }))
    r.receber(new ArrayBuffer(5))
    expect(prontas.map((p) => [p.c.imagem, p.total])).toEqual([[H1, 30], [H2, 5]])
  })

  it('descarta tipo proibido, tamanho exagerado e bytes a mais', () => {
    const { r, prontas } = receber()
    for (const m of [{ tipo: 'image/svg+xml' }, { tamanho: LIMITE_VIDEO + 1 }]) {
      r.receber(cab(m))
      r.receber(new ArrayBuffer(30))
    }
    r.receber(cab())
    r.receber(new ArrayBuffer(31))
    r.receber(new ArrayBuffer(30))
    expect(prontas).toHaveLength(0)
  })
})

describe('grade alinhada, régua e o que o jogador recebe', () => {
  it('a marcação dá o tamanho e o início da grade, e os tokens encaixam nela', () => {
    const grade = gradePelaMarcacao({ x: 130, y: 220, l: 300, a: 300 }, 3)
    expect(grade).toEqual({ tamanho: 100, x: 30, y: 20 })
    expect(gradePelaMarcacao({ x: 0, y: 0, l: 9, a: 9 }, 3)).toBeNull()
    const c = cenaVazia()
    Object.assign(c.grade, grade)
    expect(posicaoFinal(c, { tamanho: 1 }, 100, 90)).toEqual({ x: 80, y: 70 })
    expect(posicaoFinal(c, { tamanho: 2 }, 100, 90)).toEqual({ x: 130, y: 120 })
    // Antes da primeira linha só cabe meio quadrado: vai para o primeiro inteiro.
    expect(posicaoFinal(c, { tamanho: 1 }, 5, 5)).toEqual({ x: 80, y: 70 })
  })

  it('token novo não cai em cima de outro', () => {
    const c = cenaVazia()
    for (let i = 0; i < 12; i++) c.tokens.push(token({ id: `n${i}`, ...lugarLivre(c, { tamanho: 1 }, 700, 700) }))
    expect(new Set(c.tokens.map((t) => `${t.x},${t.y}`)).size).toBe(12)
  })

  it('mede em quadrados e metros', () => {
    const c = cenaVazia()
    expect(medir(c, { x: 0, y: 0 }, { x: 70, y: 0 })).toBe('1 quadrado · 1,5 m')
    expect(medir(c, { x: 0, y: 0 }, { x: 210, y: 280 })).toBe('5 quadrados · 7,5 m')
  })

  it('a escala em metros é do mestre', () => {
    const c = cenaVazia()
    c.grade.metros = 10
    expect(medir(c, { x: 0, y: 0 }, { x: 140, y: 0 })).toBe('2 quadrados · 20 m')
  })

  it('cenas salvas antes das melhorias ganham os valores padrão', () => {
    const { metros: _m, opacidade: _o, ...grade } = cenaVazia().grade
    const { formato: _f, opacidade: _p, ...antigo } = token()
    const lida = cenaSchema.parse({ mapa: null, grade, tokens: [antigo] })
    expect(lida.grade).toMatchObject({ metros: 1.5, opacidade: 1 })
    expect(lida.tokens[0]).toMatchObject({ formato: 'circulo', opacidade: 1 })
  })

  it('mudar o tamanho do mapa leva junto tokens, névoa e desenhos', () => {
    const c = cenaVazia()
    c.mapa = { imagem: H1, largura: 1000, altura: 500, video: false }
    c.tokens = [token({ x: 500, y: 250 })]
    c.nevoa.areas = [{ modo: 'revelar', x: 100, y: 100, l: 200, a: 50 }]
    c.desenhos = [{ id: 'd', cor: '#ffffff', largura: 4, pontos: [10, 20, 30, 40], autor: null }]
    redimensionarMapa(c, 2000, 500)
    expect(c.mapa).toMatchObject({ largura: 2000, altura: 500 })
    expect(c.tokens[0]).toMatchObject({ x: 1000, y: 250, tamanho: 1 })
    expect(c.nevoa.areas[0]).toMatchObject({ x: 200, y: 100, l: 400, a: 50 })
    expect(c.desenhos[0].pontos).toEqual([20, 20, 60, 40])
    redimensionarMapa(c, 1e9, 1)
    expect(cenaSchema.safeParse(c).success).toBe(true)
  })

  it('a alça muda o tamanho em passos de meio quadrado, ou livre sem encaixe', () => {
    const c = cenaVazia()
    expect(tamanhoPuxado(c, 80)).toBe(2.5)
    expect(tamanhoPuxado(c, 80, false)).toBe(2.29)
    expect(tamanhoPuxado(c, 0)).toBe(0.5)
    expect(posicaoFinal(c, { tamanho: 1 }, 81, 90, false)).toEqual({ x: 81, y: 90 })
  })

  it('esconde dos jogadores os tokens ocultos, os PV reservados e quem está escondido na iniciativa', () => {
    const c = cenaVazia()
    const pv = { atual: 3, max: 9 }
    c.tokens = [token({ oculto: true }), token({ id: 't2', pv, pvVisivel: false, fichaId: 'f' }), token({ id: 't3', pv })]
    expect(cenaParaJogador(c, false).tokens.map((t) => t.pv)).toEqual([null, null])
    expect(cenaParaJogador(c, true).tokens.map((t) => [t.id, t.pv, t.fichaId])).toEqual([['t2', null, 'f'], ['t3', pv, null]])
    c.iniciativa = { rodada: 1, vez: 't1', ordem: [{ id: 't1', valor: 20 }, { id: 't2', valor: 9 }] }
    expect(cenaParaJogador(c, false).iniciativa).toEqual({ rodada: 1, vez: null, ordem: [{ id: 't2', valor: null }] })
    expect(c.tokens).toHaveLength(3)
  })

  it('resume a rolagem', () => {
    expect(resultadoCurto({ total: 18, attack: 18, damage: 12 })).toBe('18 · dano 12')
    expect(resultadoCurto({ total: 7, attack: null, damage: null })).toBe('7')
  })
})

describe('névoa em formas e machucado', () => {
  it('aceita retângulo, polígono e pincel, e o mapa redimensionado leva todos', () => {
    const c = cenaVazia()
    c.mapa = { imagem: H1, largura: 1000, altura: 1000, video: false }
    c.nevoa.areas = [
      { modo: 'cobrir', x: 1, y: 2, l: 3, a: 4 },
      { modo: 'revelar', pontos: [0, 0, 10, 0, 10, 10] },
      { modo: 'revelar', pontos: [5, 5, 5, 5], largura: 20 },
    ]
    expect(cenaSchema.parse(c).nevoa.areas).toEqual(c.nevoa.areas)
    redimensionarMapa(c, 2000, 2000)
    expect(c.nevoa.areas.slice(1)).toEqual([
      { modo: 'revelar', pontos: [0, 0, 20, 0, 20, 20] },
      { modo: 'revelar', pontos: [10, 10, 10, 10], largura: 40 },
    ])
  })

  it('o jogador sabe quem está com metade dos PV, sem o número', () => {
    const c = cenaVazia()
    const pv = (atual: number) => ({ atual, max: 11 })
    c.tokens = [token({ pv: pv(5) }), token({ id: 't2', pv: pv(6) }), token({ id: 't3', pv: pv(0), pvVisivel: false }), token({ id: 't4' })]
    expect(cenaParaJogador(c, false, true).tokens.map((t) => [t.pv, t.machucado])).toEqual([[null, true], [null, false], [null, false], [null, false]])
    expect(cenaParaJogador(c, false).tokens.some((t) => t.machucado)).toBe(false)
  })
})

describe('desfazer', () => {
  it('volta, refaz e junta mudanças seguidas com a mesma chave', () => {
    const h = new Historico<number>()
    let n = 0
    const mudar = (v: number, chave?: string, agora = 0) => {
      h.registrar(() => n, chave, agora)
      n = v
    }
    mudar(1)
    mudar(2, 'a', 0)
    mudar(3, 'a', 900)
    mudar(4, 'a', 1800)
    mudar(5, 'a', 5000)
    const passos = []
    while (h.podeDesfazer) passos.push((n = h.desfazer(n)!))
    expect(passos).toEqual([4, 1, 0])
    expect((n = h.refazer(n)!)).toBe(1)
    mudar(9)
    expect(h.podeRefazer).toBe(false)
    expect(h.desfazer(n)).toBe(1)
    for (let i = 0; i < 80; i++) mudar(i)
    let conta = 0
    while (h.desfazer(n) !== undefined) conta++
    expect(conta).toBe(50)
  })
})

describe('iniciativa', () => {
  const comecar = () => {
    const c = cenaVazia()
    c.tokens = ['a', 'b', 'c'].map((id) => token({ id }))
    porNaIniciativa(c, ['a', 'b', 'c'])
    porNaIniciativa(c, ['a'])
    definirIniciativa(c.iniciativa!, 'b', 20)
    definirIniciativa(c.iniciativa!, 'c', 10)
    return c.iniciativa!
  }

  it('ordena do maior para o menor, com quem não rolou no fim', () => {
    expect(comecar().ordem.map((o) => o.id)).toEqual(['b', 'c', 'a'])
  })

  it('passa a vez, muda a rodada e volta', () => {
    const i = comecar()
    const vezes = [1, 1, 1, 1].map((s) => (passarVez(i, s as 1), `${i.rodada}${i.vez}`))
    expect(vezes).toEqual(['1b', '1c', '1a', '2b'])
    passarVez(i, -1)
    expect([i.rodada, i.vez]).toEqual([1, 'a'])
    for (let n = 0; n < 5; n++) passarVez(i, -1)
    expect([i.rodada, i.vez]).toEqual([1, null])
  })

  it('tirar quem está na vez passa para o seguinte', () => {
    const i = comecar()
    passarVez(i, 1)
    tirarDaIniciativa(i, ['b'])
    expect([i.rodada, i.vez]).toEqual([1, 'c'])
    passarVez(i, 1)
    tirarDaIniciativa(i, ['a'])
    expect([i.rodada, i.vez]).toEqual([2, 'c'])
    tirarDaIniciativa(i, ['c'])
    expect(i).toMatchObject({ vez: null, ordem: [] })
  })
})

describe('áreas de efeito', () => {
  it('encaixa a origem e o alcance, e mede em metros', () => {
    const c = cenaVazia()
    const e = efeitoArrastado(c, 'circulo', { x: 68, y: 37 }, { x: 290, y: 30 })
    expect([e.x, e.y]).toEqual([70, 35])
    expect(metrosDoEfeito(c, e)).toBeCloseTo(4.5)
    expect(metrosDoEfeito(c, comMetros(c, e, 9))).toBeCloseTo(9)
    expect(efeitoArrastado(c, 'cone', { x: 1, y: 2 }, { x: 3, y: 4 }, false)).toEqual({ tipo: 'cone', x: 1, y: 2, x2: 3, y2: 4 })
  })

  it('desenha o cone com a largura igual ao alcance e a linha com um quadrado', () => {
    const c = cenaVazia()
    const base = { x: 0, y: 0, x2: 140, y2: 0 }
    expect(desenhoDoEfeito(c, { tipo: 'cone', ...base })).toBe('M0 0 L140 70 L140 -70Z')
    expect(desenhoDoEfeito(c, { tipo: 'linha', ...base })).toBe('M0 35 L140 35 L140 -35 L0 -35Z')
  })
})

describe('condições', () => {
  it('Morrendo e Enlouquecendo usam o campo próprio da ficha', () => {
    const c: Parameters<typeof condicoesDaFicha>[0] = {}
    for (const k of ['caido', 'morrendo', 'caido']) mudarCondicaoNaFicha(c, k, true)
    expect(c).toEqual({ dying: true, active: ['caido'] })
    expect(condicoesDaFicha(c)).toEqual(['morrendo', 'caido'])
    mudarCondicaoNaFicha(c, 'morrendo', false)
    mudarCondicaoNaFicha(c, 'caido', false)
    expect(condicoesDaFicha(c)).toEqual([])
  })
})

describe('mensagens compridas', () => {
  const passar = (texto: string, limite: number) => {
    const saida: string[] = []
    const j = new Juntador(limite, (t) => saida.push(t))
    for (const p of partir(texto)) j.receber(p)
    for (const p of partir('fim')) j.receber(p)
    return saida
  }

  it('divide e junta sem perder nada; grande demais é descartada e a seguinte passa', () => {
    const longo = 'ação🐉'.repeat(9000)
    expect(partir(longo).length).toBeGreaterThan(2)
    // Nenhuma parte termina no meio de um emoji (o envio trocaria a metade por outro caractere).
    for (const p of partir('a' + '🐉'.repeat(20_000))) expect(new TextDecoder().decode(new TextEncoder().encode(p))).toBe(p)
    expect(passar(longo, 1e6)).toEqual([longo, 'fim'])
    expect(passar('', 100)).toEqual(['', 'fim'])
    expect(passar(longo, 20_000)).toEqual(['fim'])
  })
})

describe('modelos de token', () => {
  it('perde o que é daquela cena e numera os repetidos', () => {
    const m = modeloDe(token({ nome: 'Goblin', dono: 'Ana', fichaId: 'f', presoA: 'x', oculto: true, condicoes: ['caido'], pv: { atual: 2, max: 9 }, defesa: 14 }))
    expect(m).toMatchObject({ dono: null, fichaId: null, presoA: null, oculto: false, condicoes: [], pv: { atual: 9, max: 9 }, defesa: 14 })
    const c = cenaVazia()
    expect(nomeNumerado(c, 'Goblin')).toBe('Goblin')
    c.tokens = [token({ nome: 'Goblin' }), token({ nome: 'Goblin 2' })]
    expect([nomeNumerado(c, 'Goblin'), nomeNumerado(c, '')]).toEqual(['Goblin 3', ''])
  })
})

describe('mover área de efeito', () => {
  it('leva a área inteira e encaixa só a origem', () => {
    const c = cenaVazia()
    const e = { tipo: 'cone' as const, x: 70, y: 70, x2: 200, y2: 95 }
    expect(efeitoLevado(c, e, { x: 215, y: 140 })).toEqual({ ...e, x: 210, y: 140, x2: 340, y2: 165 })
    expect(efeitoLevado(c, e, { x: 215, y: 140 }, false)).toEqual({ ...e, x: 215, y: 140, x2: 345, y2: 165 })
  })
})

describe('luz', () => {
  it('no escuro, só se vê o que está iluminado e sem parede no meio', () => {
    const c = cenaVazia()
    c.escuro = true
    c.tokens = [token({ id: 'eu', x: 100, y: 100 }), token({ id: 'tocha', x: 700, y: 100, luz: 3 })]
    const ve = (x: number, y = 100) => vistasDe(c, ['eu'], (t) => t).some((v) => naVista(v, { x, y }, 0))
    expect([ve(110), ve(300), ve(700), ve(850), ve(1000)]).toEqual([true, false, true, true, false])
    c.tokens[1].oculto = true
    expect(ve(700)).toBe(false)
    c.tokens[1].oculto = false
    c.paredes = [{ id: 'p', x1: 400, y1: 0, x2: 400, y2: 1400, porta: null }]
    expect(ve(700)).toBe(false)
    c.paredes[0].porta = 'aberta'
    c.tokens[0].alcance = 3
    expect([ve(200), ve(300), ve(700)]).toEqual([true, false, true])
    c.escuro = false
    c.tokens[0].alcance = null
    expect(ve(1000)).toBe(true)
  })
})

describe('cópia de segurança', () => {
  const imagem = (hash: string, texto: string) => ({
    hash, nome: 'Mapa', tipo: 'mapa' as const, largura: 5, altura: 5, blob: new Blob([texto], { type: 'image/png' }),
  })

  it('ida e volta', async () => {
    const cena = { ...cenaVazia(), mapa: { imagem: H1, largura: 5, altura: 5, video: false } }
    const lida = await lerCopia(montarCopia({ diario: 'Sessão 1', cenas: [{ nome: 'Praça', cena }], imagens: [imagem(H1, 'abc'), imagem(H2, 'defg')] }))
    expect(lida.diario).toBe('Sessão 1')
    expect(lida.cenas).toEqual([{ nome: 'Praça', cena }])
    expect(lida.modelos).toEqual([])
    expect(await Promise.all(lida.imagens.map((i) => i.blob.text()))).toEqual(['abc', 'defg'])
    expect(lida.imagens[0].blob.type).toBe('image/png')
  })

  it('recusa outro arquivo, cópia cortada e cena sem a imagem', async () => {
    const cena = { ...cenaVazia(), mapa: { imagem: H1, largura: 5, altura: 5, video: false } }
    const boa = montarCopia({ cenas: [], imagens: [imagem(H1, 'abc')] })
    for (const ruim of [new Blob(['oi']), new Blob(['x'.repeat(100)]), boa.slice(0, boa.size - 1), montarCopia({ cenas: [{ nome: 'a', cena }], imagens: [] })])
      await expect(lerCopia(ruim)).rejects.toThrow('não é uma cópia')
  })
})
