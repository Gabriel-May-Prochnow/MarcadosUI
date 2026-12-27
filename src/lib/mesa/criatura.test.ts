import { describe, expect, it } from 'vitest'
import { AMEACAS } from '../catalogo/ameacas'
import { danoQuePassa } from './acerto'
import { atualizarToken, criaturaDaAmeaca, criaturaNova, escreverTeste, lerTesteAmeaca, numerosDoToken } from './ameacas'
import { cenaParaJogador, cenaVazia, consertar, modeloSchema, tokenSchema, type Token } from './cena'
import { lerCopia, montarCopia } from './copia'
import { porTipo, soAtaques } from './criatura'

const minha = () => {
  const m = criaturaNova('#e5484d')
  m.id = 'c1'
  m.nome = 'Devorador'
  m.pv = { atual: 80, max: 80 }
  m.acoes = [
    { id: 'a', nome: 'Garra', tipo: 'padrao', teste: { dados: 2, bonus: 10 }, dano: '2d8+4', alcance: 'toque', texto: '' },
    { id: 'b', nome: 'Investida', tipo: 'movimento', teste: null, dano: '', alcance: null, texto: 'Anda o dobro.' },
    { id: 'c', nome: 'Bote', tipo: 'reacao', teste: null, dano: '1d6', alcance: null, texto: '' },
  ]
  Object.assign(m.criatura!, { resistencias: ['Balístico 5'], vulnerabilidades: ['Fogo'], reflexos: { dados: 0, bonus: 2 }, presenca: { dt: 20, dano: '2d6', nexImune: 40 }, notas: 'Segredo' })
  return m
}
const noMapa = (mais = {}): Token => ({ ...tokenSchema.parse({ ...minha(), id: 't', criatura: { ...minha().criatura, modelo: 'c1' } }), ...mais })

describe('ações por tipo', () => {
  it('separa na ordem do jogo, e ação antiga, sem tipo, é padrão', () => {
    const grupos = porTipo([...minha().acoes, { id: 'z', tipo: undefined }])
    expect(grupos.map((g) => [g.chave, g.acoes.length])).toEqual([['padrao', 2], ['movimento', 1], ['reacao', 1]])
    expect(soAtaques([{}, { tipo: 'padrao' }])).toBe(true)
    expect(soAtaques(minha().acoes)).toBe(false)
  })
})

describe('criatura do mestre', () => {
  it('o teste vai e volta como texto', () => {
    for (const t of [{ dados: 3, bonus: 10 }, { dados: 0, bonus: -2 }, { dados: 1, bonus: 0 }]) expect(lerTesteAmeaca(escreverTeste(t))).toEqual(t)
  })

  it('toda ameaça dos livros pode ser copiada sem perder os números', () => {
    for (const a of AMEACAS) {
      const m = criaturaDaAmeaca(a, '#e5484d')
      expect(modeloSchema.safeParse(m).success, a.nome).toBe(true)
      const n = numerosDoToken(m, null)!
      for (const k of ['fortitude', 'reflexos', 'vontade', 'percepcao'] as const) expect(n[k] && lerTesteAmeaca(n[k]), a.nome).toEqual(a[k] && lerTesteAmeaca(a[k]))
      expect([n.resistencias, n.imunidades, n.vulnerabilidades, n.presenca, n.atributos], a.nome).toEqual([a.resistencias, a.imunidades, a.vulnerabilidades, a.presenca, a.atributos])
      expect(m.ameaca).toBeNull()
    }
  })

  it('as resistências dela valem no dano', () => {
    const n = numerosDoToken(noMapa(), null)!
    expect(danoQuePassa(12, [{ valor: 12, tipo: 'Balístico' }], n).valor).toBe(7)
    expect(danoQuePassa(12, [{ valor: 12, tipo: 'Fogo' }], n).valor).toBe(24)
  })

  it('nada dela vai para os jogadores', () => {
    const visto = cenaParaJogador({ ...cenaVazia(), tokens: [noMapa()] }, false)
    expect(visto.tokens[0]).toMatchObject({ criatura: null, acoes: [], defesa: null })
    expect(JSON.stringify(visto)).not.toMatch(/Segredo|Garra|Balístico/)
  })

  it('ao mudar a salva, o token fica com os números novos e o dano que já levou', () => {
    const t = noMapa({ nome: 'Devorador 2', pv: { atual: 50, max: 80 }, condicoes: ['caido'] })
    const nova = { ...minha(), nome: 'Devorador Maior', pv: { atual: 100, max: 100 }, defesa: 25 }
    atualizarToken(t, minha(), nova)
    expect(t).toMatchObject({ id: 't', nome: 'Devorador Maior 2', pv: { atual: 70, max: 100 }, defesa: 25, condicoes: ['caido'], criatura: { modelo: 'c1' } })
    atualizarToken(t, nova, { ...nova, pv: { atual: 10, max: 10 } })
    expect(t.pv).toEqual({ atual: 1, max: 10 })
    t.pv!.atual = 0
    atualizarToken(t, nova, nova)
    expect(t.pv!.atual).toBe(0)
  })

  it('entra na cópia de segurança, e um pedaço estragado não perde o resto', async () => {
    const lida = await lerCopia(montarCopia({ cenas: [], imagens: [], modelos: [minha()] }))
    expect(lida.modelos).toEqual([minha()])
    const ruim = { ...minha(), criatura: { ...minha().criatura, vd: 'x', resistencias: [3, 'Fogo 5'] } }
    expect(consertar(modeloSchema, ruim)).toMatchObject({ nome: 'Devorador', criatura: { vd: null, resistencias: ['Fogo 5'], notas: 'Segredo' } })
  })
})
