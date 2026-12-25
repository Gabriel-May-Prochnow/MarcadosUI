import { describe, expect, it } from 'vitest'
import { AMEACAS } from '../catalogo/ameacas'
import { expressaoValida } from '../dados'
import { danoRolavel, ladoDaAmeaca, lerTesteAmeaca, tipoDaAmeaca, tokenDaAmeaca } from './ameacas'
import { cenaParaJogador, cenaVazia, lugarLivre, tokenSchema } from './cena'

describe('ameaças na mesa', () => {
  it('lê os testes do livro', () => {
    expect(lerTesteAmeaca('3d20+10')).toEqual({ dados: 3, bonus: 10 })
    expect(lerTesteAmeaca('1d20')).toEqual({ dados: 1, bonus: 0 })
    expect(lerTesteAmeaca('-2d20+5')).toEqual({ dados: 0, bonus: 5 })
  })

  it('tira o tipo do dano e soma as partes', () => {
    expect(danoRolavel('2d6+5 corte')).toBe('2d6+5')
    expect(danoRolavel('4d4+20 perfuração + 4d10 Sangue')).toBe('4d4+20+4d10')
    expect(danoRolavel('3d6 impacto + 3d6 Morte')).toBe('3d6+3d6')
    expect(danoRolavel('8d12 Morte')).toBe('8d12')
  })

  it('usa o tamanho do livro', () => {
    expect(['Animal Pequeno', 'Pessoa Médio', 'Criatura Grande', 'Criatura Enorme', 'Criatura Colossal'].map(ladoDaAmeaca)).toEqual([1, 1, 2, 3, 6])
  })

  it('escreve o tamanho no gênero certo', () => {
    expect(['Criatura Médio', 'Animal Médio (enxame)', 'Relíquia Minúscula'].map(tipoDaAmeaca)).toEqual(['Criatura Média', 'Animal Médio (enxame)', 'Relíquia Minúscula'])
  })

  it('criatura grande não entra em cima de quem já está no mapa', () => {
    const c = cenaVazia()
    const lado = c.grade.tamanho
    for (const [i, tamanho] of [1, 2, 6, 1, 3].entries())
      c.tokens.push(tokenSchema.parse({ id: `t${i}`, nome: '', imagem: null, cor: '#ffffff', tamanho, jogadorMove: true, ...lugarLivre(c, { tamanho }, 1000, 700) }))
    c.tokens.forEach((a, i) =>
      c.tokens.slice(i + 1).forEach((b) => expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) / lado).toBeGreaterThanOrEqual((a.tamanho + b.tamanho) / 2 - 0.01)),
    )
  })

  it('todas viram um token válido, com os dados de cada dano intactos', () => {
    for (const a of AMEACAS) {
      const t = tokenSchema.parse({ id: 'x', imagem: null, cor: '#ffffff', x: 0, y: 0, jogadorMove: true, ...tokenDaAmeaca(a) })
      expect([t.pv?.max, t.defesa, t.acoes.length, t.ameaca], a.nome).toEqual([a.pv, a.defesa, a.ataques.length, a.id])
      t.acoes.forEach((acao, i) => {
        expect(expressaoValida(acao.dano), `${a.nome}: ${a.ataques[i].dano}`).toBe(true)
        expect(acao.dano.match(/\d+d\d+|\d+/g), a.nome).toEqual(a.ataques[i].dano.match(/\d+d\d+|\d+/g))
      })
    }
  })

  it('os números da criatura não vão para os jogadores', () => {
    const t = tokenSchema.parse({ id: 'x', imagem: null, cor: '#ffffff', x: 0, y: 0, jogadorMove: true, ...tokenDaAmeaca(AMEACAS[0]) })
    const [visto] = cenaParaJogador({ ...cenaVazia(), tokens: [t] }, false).tokens
    expect(visto).toMatchObject({ pv: null, defesa: null, acoes: [], iniciativa: null, ameaca: null })
  })
})
