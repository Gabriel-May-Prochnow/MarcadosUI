import { describe, expect, it } from 'vitest'
import { cenaVazia, tokenSchema } from './cena'
import { comecam, rolarComeco } from './comeco'

/** Cada dado cai no valor pedido, na ordem. */
const cai = (...v: [number, number][]) => { let i = 0; return () => { const [valor, lados] = v[i++]; return (valor - 0.5) / lados } }

describe('começo da vez', () => {
  it('sangrando: passou, para; falhou, perde 1d6', () => {
    expect(rolarComeco(['sangrando'], 2, cai([5, 20], [20, 20]))).toEqual([{ condicao: 'sangrando', teste: { total: 20, passou: true }, dano: 0 }])
    expect(rolarComeco(['sangrando'], 1, cai([19, 20], [4, 6]))).toEqual([{ condicao: 'sangrando', teste: { total: 19, passou: false }, dano: 4 }])
  })
  it('em chamas: 1d6, sem teste; sem nenhuma das duas, nada', () => {
    expect(rolarComeco(['em-chamas', 'cego'], 1, cai([6, 6]))).toEqual([{ condicao: 'em-chamas', teste: null, dano: 6 }])
    expect(rolarComeco(['cego'], 1)).toEqual([])
  })
  it('uma vez por rodada, e nunca para inimigo caído', () => {
    const t = (id: string, atual: number) => tokenSchema.parse({ id, nome: id, imagem: null, cor: '#ffffff', x: 0, y: 0, tamanho: 1, jogadorMove: false, pv: { atual, max: 9 }, condicoes: ['em-chamas'] })
    const cena = { ...cenaVazia(), tokens: [t('a', 5), t('b', 0)] }
    cena.iniciativa = { rodada: 1, vez: 'a', ordem: [{ id: 'a', valor: 1 }, { id: 'b', valor: 1 }] }
    const ids = () => comecam(cena, ['a', 'b']).map((x) => x.id)
    expect([ids(), ids()]).toEqual([['a'], []])
    cena.iniciativa.rodada = 2
    expect(ids()).toEqual(['a'])
  })
})
