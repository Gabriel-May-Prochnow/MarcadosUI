import { describe, expect, it } from 'vitest'
import { ritualDoCatalogo, RITUAIS } from '../catalogo'
import { agenteSchema, ritualSchema } from '../esquema'
import { TIPOS_DANO } from '../regras'
import { lerResistencia, partesDoRitual, rituaisDaFicha } from './rituais'

const doLivro = (id: string) => ritualDoCatalogo(RITUAIS.find((r) => r.id === id)!)
const ficha = (...list: ReturnType<typeof doLivro>[]) => agenteSchema.parse({ rituals: { list, dt: null } })

describe('rituais com teste de resistência', () => {
  it('lê o teste e o que leva quem passa', () => {
    expect(lerResistencia('Fortitude reduz à metade')).toEqual({ chave: 'fortitude', passa: 'metade' })
    expect(lerResistencia('Vontade parcial (veja texto)')).toEqual({ chave: 'vontade', passa: 'metade' })
    expect(lerResistencia('Reflexos anula')).toEqual({ chave: 'reflexos', passa: 'nada' })
    expect(lerResistencia('Vontade parcial, Fortitude parcial')?.passa).toBe('confira')
    expect(lerResistencia('veja texto')).toBeNull()
    expect(lerResistencia('')).toBeNull()
  })

  it('acha pelo nome da rolagem, com a DT da ficha, o tipo do dano e o alcance', () => {
    const lista = rituaisDaFicha(ficha(doLivro('eletrocussao'), doLivro('descarnar'), doLivro('miasma-entropico')), 17)
    expect(lista.get('Eletrocussão (Normal)')).toMatchObject({ chave: 'fortitude', dt: 17, passa: 'metade', tipos: ['Eletricidade'], alcance: 'curto' })
    expect(lista.get('Eletrocussão (Discente)')?.tipos).toMatchObject(['Energia'])
    expect(lista.get('Descarnar (Normal)')).toMatchObject({ tipos: ['Corte', 'Sangue'], alcance: 'toque' })
    expect(lista.get('Miasma Entrópico (Normal)')).toMatchObject({ tipos: ['Químico'], alcance: null })
  })

  it('a DT leva os poderes da ficha que valem para o elemento do ritual', () => {
    const poder = { title: 'Especialista em Elemento (Energia)', automatic: true }
    const lista = rituaisDaFicha(agenteSchema.parse({ ...ficha(doLivro('eletrocussao'), doLivro('decadencia')), abilities: [poder] }), 17)
    expect(lista.get('Eletrocussão (Normal)')?.dt).toBe(19)
    expect(lista.get('Decadência (Normal)')?.dt).toBe(17)
  })

  it('respeita as exceções do livro', () => {
    const lista = rituaisDaFicha(ficha(doLivro('decadencia'), doLivro('inexistir')), 20)
    expect(lista.has('Decadência (Normal)')).toBe(true)
    expect(lista.has('Decadência (Discente)')).toBe(false)
    expect(lista.get('Inexistir (Normal)')?.passa).toBe('confira')
  })

  it('ritual inventado vale pelo que está escrito, sem adivinhar o tipo; o do C.R.I.S. é achado pelo nome', () => {
    const inventado = ritualSchema.parse({ name: 'Meu', element: 'Sangue', resistance: 'Reflexos reduz à metade', forms: { normal: '2d6' } })
    const semId = { ...doLivro('hemofagia'), catalogId: '' }
    const lista = rituaisDaFicha(ficha(inventado, semId), 15)
    expect(lista.get('Meu (Normal)')).toMatchObject({ chave: 'reflexos', tipos: [''] })
    expect(lista.get('Hemofagia (Normal)')?.tipos).toEqual(['Sangue'])
  })

  it('os dos Arquivos Secretos levam os dados e o teste à mesa', () => {
    const lista = rituaisDaFicha(ficha(doLivro('as02-rajada-caotica'), doLivro('as02-capturar-momento')), 20)
    expect(lista.get('Rajada Caótica (Verdadeiro)')).toMatchObject({ chave: 'reflexos', passa: 'metade', tipos: ['Energia'], alcance: 'medio' })
    // A explosão parte do símbolo, não de quem conjura.
    expect(lista.get('Capturar Momento (Discente)')).toMatchObject({ chave: 'fortitude', tipos: ['Morte'], alcance: null })
    expect(doLivro('as02-rajada-caotica').forms).toEqual({ normal: '8d6', discente: '8d8', verdadeiro: '8d10' })
  })

  it('os tipos do catálogo existem', () => {
    for (const r of RITUAIS) for (const t of [r.tipoDano ?? ''].flat().flatMap((t) => t.split(' + '))) expect(['', ...TIPOS_DANO]).toContain(t)
  })

  it('divide o dano por igual', () => {
    expect(partesDoRitual(27, ['Corte', 'Sangue'])).toEqual([{ tipo: 'Corte', valor: 14 }, { tipo: 'Sangue', valor: 13 }])
    expect(partesDoRitual(9, [''])).toEqual([{ tipo: '', valor: 9 }])
  })
})
