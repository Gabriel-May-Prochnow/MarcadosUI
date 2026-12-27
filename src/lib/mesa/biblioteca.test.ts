import { describe, expect, it } from 'vitest'
import { juntarPastas, lerPasta, lerTamanho, nomeDePasta, nomeDoTamanho, pastaDoTipo, pastaPorExtenso, semPastas } from './biblioteca'
import { cenaVazia, consertar, modeloSchema } from './cena'
import { lerCopia, montarCopia } from './copia'

describe('pastas', () => {
  it('junta sem repetir, em ordem, sem contar quem está fora delas', () => {
    expect(juntarPastas(['Sessão 10', 'Casa'], ['', undefined, 'Casa', 'Sessão 2'])).toEqual(['Casa', 'Sessão 2', 'Sessão 10'])
  })

  it('nome parecido com o de uma pasta que existe é a mesma pasta', () => {
    expect(nomeDePasta('  porao ', ['Porão'])).toBe('Porão')
    expect(nomeDePasta('Mansão   velha', ['Porão'])).toBe('Mansão velha')
    expect(nomeDePasta('   ', ['Porão'])).toBe('')
    expect(nomeDePasta('x'.repeat(80), [])).toHaveLength(60)
  })
})

describe('tipos de token', () => {
  it('a pasta guarda o tipo e o nome; a de antes dos tipos continua sem tipo', () => {
    expect(lerPasta(pastaDoTipo('inimigo', 'Mortos'))).toEqual({ tipo: 'inimigo', nome: 'Mortos' })
    expect(lerPasta(pastaDoTipo('npc'))).toEqual({ tipo: 'npc', nome: '' })
    expect(lerPasta('Mortos')).toEqual({ tipo: '', nome: 'Mortos' })
    expect(lerPasta('')).toEqual({ tipo: '', nome: '' })
    expect(['Mortos', pastaDoTipo('player'), pastaDoTipo('inimigo', 'Mortos')].map(pastaPorExtenso)).toEqual(['Mortos', 'Players', 'Inimigos: Mortos'])
  })

  it('tipos diferentes podem ter pastas de mesmo nome, e o tipo sozinho não é pasta', () => {
    const existentes = [pastaDoTipo('npc', 'Sessão 1'), 'Porão']
    expect(nomeDePasta(pastaDoTipo('npc', ' sessao 1 '), existentes)).toBe(existentes[0])
    expect(nomeDePasta(pastaDoTipo('inimigo', 'Sessão 1'), existentes)).toBe(pastaDoTipo('inimigo', 'Sessão 1'))
    expect(nomeDePasta(pastaDoTipo('inimigo', 'Porão'), existentes)).toBe(pastaDoTipo('inimigo', 'Porão'))
    expect(juntarPastas(existentes, [pastaDoTipo('npc'), pastaDoTipo('inimigo', 'Sessão 1')])).toEqual(['Porão', pastaDoTipo('npc', 'Sessão 1'), pastaDoTipo('inimigo', 'Sessão 1')])
  })
})

describe('tamanho do token', () => {
  it('lê com vírgula ou ponto e recusa o que não cabe', () => {
    expect(['1,5', ' 2.5 ', '3'].map(lerTamanho)).toEqual([1.5, 2.5, 3])
    expect(['', '0', '-1', '51', 'grande'].map(lerTamanho)).toEqual([null, null, null, null, null])
  })

  it('mostra em quadrados', () => {
    expect([0.5, 1, 1.5].map(nomeDoTamanho)).toEqual(['½', '1 × 1', '1,5 × 1,5'])
  })
})

describe('cópia de segurança', () => {
  const token = { id: 't', nome: 'Zumbi', imagem: null, cor: '#ffffff', x: 0, y: 0, tamanho: 2, jogadorMove: true }

  it('leva as pastas, também as vazias, e o tamanho de cada token', async () => {
    const pastas = { cena: ['Vazia'], mapa: ['Casas'], token: ['Mortos', pastaDoTipo('inimigo', 'x'.repeat(60))], imagem: ['Cartas'] }
    const imagem = { hash: 'a'.repeat(64), nome: 'Zumbi', tipo: 'token' as const, largura: 5, altura: 5, lado: 3, pastas: { token: 'Mortos' }, blob: new Blob(['abc'], { type: 'image/png' }) }
    const modelo = consertar(modeloSchema, { ...token, pasta: 'Mortos' })!
    const lida = await lerCopia(montarCopia({ pastas, cenas: [{ nome: 'a', pasta: 'Casa', cena: cenaVazia() }], imagens: [imagem], modelos: [modelo] }))
    expect(lida.pastas).toEqual(pastas)
    expect(lida.imagens[0]).toMatchObject({ lado: 3, pastas: { token: 'Mortos' } })
    expect(lida.modelos![0]).toMatchObject({ pasta: 'Mortos', tamanho: 2 })
  })

  it('a de antes das pastas continua abrindo', async () => {
    const lida = await lerCopia(montarCopia({ cenas: [], imagens: [], modelos: [token as never] }))
    expect(lida.pastas).toEqual(semPastas())
    expect(lida.modelos![0].pasta).toBe('')
  })
})
