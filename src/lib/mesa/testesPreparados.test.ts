import { describe, expect, it } from 'vitest'
import { cenaParaJogador, cenaVazia } from './cena'
import { lerAnotacao } from './anotacao'
import { acrescentarTeste, escreverTeste, semTestes, testesEm, tirarTeste, type TestePreparado } from './testesPreparados'

const teste = (t: Partial<TestePreparado> = {}): TestePreparado => ({ motivo: 'Ouvir atrás da porta', pericia: 'percepcao', dt: 20, verDt: false, ajuste: 0, sucessos: null, segredo: false, ...t })

describe('testes preparados nas anotações', () => {
  it('o que se escreve volta igual', () => {
    for (const t of [teste(), teste({ verDt: true, ajuste: 2 }), teste({ ajuste: -1, segredo: true }), teste({ pericia: '', sucessos: 5 }), teste({ motivo: '', dt: null })]) expect(testesEm(escreverTeste(t))[0].teste).toEqual(t)
  })
  it('aceita o que o mestre digita, em qualquer ordem e sem acento', () => {
    expect(testesEm('- [teste: dt 15 | percepcao | Achar o cofre] atrás do quadro')[0].teste).toEqual(teste({ motivo: 'Achar o cofre', dt: 15 }))
  })
  it('colchetes e barras no motivo não quebram o teste', () => {
    expect(testesEm(escreverTeste(teste({ motivo: 'Abrir [a] | porta' })))[0].teste.motivo).toBe('Abrir a porta')
  })
  it('o que não combina vira um teste comum', () => {
    expect(testesEm('[Teste: Fugir | 3 sucessos]')[0].teste).toMatchObject({ sucessos: null, dt: null })
    expect(testesEm('[Teste: Fugir | DT 15 | em segredo]')[0].teste.segredo).toBe(false)
  })
  it('entra no tópico vazio de "Testes:" ou no fim', () => {
    expect(acrescentarTeste('Testes:\n- \n\nO que acontece:\n- ', '[Teste: A]')).toBe('Testes:\n- [Teste: A]\n\nO que acontece:\n- ')
    expect(acrescentarTeste('Um cofre.', '[Teste: A]')).toBe('Um cofre.\n- [Teste: A]')
    expect(acrescentarTeste('', '[Teste: A]')).toBe('- [Teste: A]')
  })
  it('tirar leva a linha que ficou vazia, também com a hora da nota', () => {
    expect(tirarTeste('a\n19:30 [Teste: A]\nb', '[Teste: A]')).toBe('a\nb')
    expect(tirarTeste('Na sala [Teste: A]', '[Teste: A]')).toBe('Na sala')
  })
  it('os jogadores nunca recebem o teste, mesmo no texto à mostra', () => {
    expect(semTestes('Um cofre [Teste: Abrir | DT 25]\n- [Teste: X]\nfim')).toBe('Um cofre\nfim')
    const cena = cenaVazia()
    cena.pinos.push({ id: 'p', x: 0, y: 0, titulo: 'Sala', texto: 'Um cofre\n[Teste: Abrir | DT 25]', segredo: '[Teste: B | DT 30]', visivel: true, imagem: null, cena: null, avisar: null })
    expect(JSON.stringify(cenaParaJogador(cena, false))).not.toMatch(/teste:/i)
  })
  it('na anotação, o teste convive com as ligações', () => {
    const [l] = lerAnotacao('- Ver [[Cofre]] e [Teste: Abrir | DT 25]', [{ id: 'c', titulo: 'Cofre' }])
    expect(l.pedacos.map((p) => p.pino ?? p.teste?.motivo ?? p.texto)).toEqual(['Ver ', 'c', ' e ', 'Abrir'])
  })
})
