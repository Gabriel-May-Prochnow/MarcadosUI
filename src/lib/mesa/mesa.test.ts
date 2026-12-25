import { describe, expect, it } from 'vitest'
import { cenaParaJogador, cenaSchema, cenaVazia, dentroDoMapa, gradePelaMarcacao, imagensDaCena, iniciais, lugarLivre, medir, posicaoFinal, proximaCor, redimensionarMapa, tamanhoPuxado, tamanhoGradeInicial, type Token } from './cena'
import { lerCopia, montarCopia } from './copia'
import { Juntador, lerDoJogador, lerDoMestre, LIMITE_IMAGEM, partir, ReceptorImagens, resultadoCurto, type Cabecalho } from './protocolo'

const H1 = 'a'.repeat(64)
const H2 = 'b'.repeat(64)
const token = (m: Partial<Token> = {}): Token => ({
  id: 't1', nome: 'Goblin', imagem: null, cor: '#2fbfa5', x: 35, y: 35, tamanho: 1, jogadorMove: true, oculto: false, fichaId: null, pv: null, pvVisivel: true, formato: 'circulo', opacidade: 1, ...m,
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
    const c = { ...cenaVazia(), mapa: { imagem: H1, largura: 150, altura: 150 } }
    expect(posicaoFinal(c, { tamanho: 1 }, 150, 0)).toEqual({ x: 105, y: 35 })
  })

  it('lista as imagens sem repetir, com o mapa primeiro', () => {
    const c = cenaVazia()
    c.tokens = [token({ imagem: H2 }), token({ id: 't2', imagem: H2 }), token({ id: 't3' })]
    c.mapa = { imagem: H1, largura: 10, altura: 10 }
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
    expect(lerDoMestre(cena)).toEqual({ t: 'cena', cena: cenaVazia() })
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
    for (const m of [{ tipo: 'image/svg+xml' }, { tamanho: LIMITE_IMAGEM + 1 }]) {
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
    c.mapa = { imagem: H1, largura: 1000, altura: 500 }
    c.tokens = [token({ x: 500, y: 250 })]
    c.nevoa.areas = [{ modo: 'revelar', x: 100, y: 100, l: 200, a: 50 }]
    c.desenhos = [{ id: 'd', cor: '#ffffff', largura: 4, pontos: [10, 20, 30, 40] }]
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

  it('esconde dos jogadores os tokens ocultos, os PV reservados e a ficha', () => {
    const c = cenaVazia()
    const pv = { atual: 3, max: 9 }
    c.tokens = [token({ oculto: true }), token({ id: 't2', pv, pvVisivel: false, fichaId: 'f' }), token({ id: 't3', pv })]
    expect(cenaParaJogador(c, false).tokens.map((t) => t.pv)).toEqual([null, null])
    expect(cenaParaJogador(c, true).tokens.map((t) => [t.id, t.pv, t.fichaId])).toEqual([['t2', null, null], ['t3', pv, null]])
    expect(c.tokens).toHaveLength(3)
  })

  it('resume a rolagem', () => {
    expect(resultadoCurto({ total: 18, attack: 18, damage: 12 })).toBe('18 · dano 12')
    expect(resultadoCurto({ total: 7, attack: null, damage: null })).toBe('7')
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

describe('cópia de segurança', () => {
  const imagem = (hash: string, texto: string) => ({
    hash, nome: 'Mapa', tipo: 'mapa' as const, largura: 5, altura: 5, blob: new Blob([texto], { type: 'image/png' }),
  })

  it('ida e volta', async () => {
    const cena = { ...cenaVazia(), mapa: { imagem: H1, largura: 5, altura: 5 } }
    const lida = await lerCopia(montarCopia({ cenas: [{ nome: 'Praça', cena }], imagens: [imagem(H1, 'abc'), imagem(H2, 'defg')] }))
    expect(lida.cenas).toEqual([{ nome: 'Praça', cena }])
    expect(await Promise.all(lida.imagens.map((i) => i.blob.text()))).toEqual(['abc', 'defg'])
    expect(lida.imagens[0].blob.type).toBe('image/png')
  })

  it('recusa outro arquivo, cópia cortada e cena sem a imagem', async () => {
    const cena = { ...cenaVazia(), mapa: { imagem: H1, largura: 5, altura: 5 } }
    const boa = montarCopia({ cenas: [], imagens: [imagem(H1, 'abc')] })
    for (const ruim of [new Blob(['oi']), new Blob(['x'.repeat(100)]), boa.slice(0, boa.size - 1), montarCopia({ cenas: [{ nome: 'a', cena }], imagens: [] })])
      await expect(lerCopia(ruim)).rejects.toThrow('não é uma cópia')
  })
})
