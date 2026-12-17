import { describe, expect, it } from 'vitest'
import { paragrafos, trecho } from './descricoesTexto'

describe('trecho', () => {
  it('texto curto vem inteiro', () => {
    expect(trecho('Uma frase curta.')).toEqual({ texto: 'Uma frase curta.', cortado: false })
  })

  it('texto longo é cortado no fim de uma palavra, com reticências', () => {
    const t = trecho('alfa beta gama delta epsilon zeta eta teta', 22)
    expect(t).toEqual({ texto: 'alfa beta gama delta…', cortado: true })
  })

  it('junta quebras de linha e espaços', () => {
    expect(trecho('linha um\n\nlinha  dois').texto).toBe('linha um linha dois')
  })

  it('não deixa pontuação antes das reticências', () => {
    expect(trecho('palavra, outra; mais uma coisa aqui', 16).texto).toBe('palavra, outra…')
  })
})

describe('paragrafos', () => {
  it('separa por linha em branco e ignora vazios', () => {
    expect(paragrafos('um\n\n  dois \n\n\n')).toEqual(['um', 'dois'])
  })
})
