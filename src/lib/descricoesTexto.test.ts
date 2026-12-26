import { describe, expect, it } from 'vitest'
import { paragrafos, separarTitulo, trecho } from './descricoesTexto'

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

describe('separarTitulo', () => {
  it('destaca o nome do uso, com ou sem a dificuldade', () => {
    expect(separarTitulo('Malabarismo (Treinado, DT 20). Texto inventado.', 1)).toEqual({ titulo: 'Malabarismo (Treinado, DT 20).', resto: 'Texto inventado.' })
    expect(separarTitulo('• Curioso. Texto inventado.', 2).titulo).toBe('• Curioso.')
  })

  it('deixa inteiros a apresentação e os parágrafos comuns', () => {
    expect(separarTitulo('Frase curta. Outra frase.', 0).titulo).toBe('')
    expect(separarTitulo('Esta perícia exige um kit. Sem ele, há penalidade.', 3).titulo).toBe('')
  })
})
