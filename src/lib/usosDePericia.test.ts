import { describe, expect, it } from 'vitest'
import { AJUDAS, type Ajuda } from './ajudas'
import { EFEITOS_DE_CENA } from './efeitosDeCena'
import { agenteSchema } from './esquema'
import { CONDICOES } from './condicoes'
import { orientar } from './mesa/iniciativa'
import { PERICIAS } from './regras'
import { contaDoUsoDePericia, resultadoDoUso, USOS_DE_PERICIA, usosDaPericia } from './usosDePericia'

const uso = (pericia: string, chave: string) => USOS_DE_PERICIA[pericia].find((u) => u.chave === chave)!
const nada = { marcados: [], semKit: false, vezes: 0 }

describe('usos das perícias', () => {
  it('a tabela só cita o que existe', () => {
    for (const [pericia, lista] of Object.entries(USOS_DE_PERICIA)) {
      expect(PERICIAS.some((p) => p.chave === pericia), pericia).toBe(true)
      expect(new Set(lista.map((u) => u.chave)).size, pericia).toBe(lista.length)
      for (const u of lista) {
        const onde = `${pericia}, ${u.chave}`
        expect(!!u.dts?.length || !!u.contra, onde).toBe(true)
        if (u.dts) expect(!!u.passa && !!u.falha, onde).toBe(true)
        for (const e of [u.efeito?.passa, u.efeito?.falha]) if (e) expect(EFEITOS_DE_CENA[e], onde).toBeDefined()
        if (u.aliado) expect((AJUDAS[u.aliado] as Ajuda).pericia?.chaves, onde).toContain(pericia)
        if (u.tira) expect(CONDICOES.some((c) => c.chave === u.tira), onde).toBe(true)
      }
    }
  })
  it('só aparece o que o treino permite', () => {
    const com = (training: number) => usosDaPericia(agenteSchema.parse({ skills: { medicina: { training } } }), 'medicina').map((u) => u.chave)
    expect(com(0)).toEqual(['socorros'])
    expect(com(5)).toEqual(['socorros', 'tratar', 'necropsia'])
    expect(com(10)).toHaveLength(4)
  })
  it('ajustes, falta de kit e tentativas anteriores entram na conta', () => {
    expect(contaDoUsoDePericia(uso('medicina', 'socorros'), { ...nada, semKit: true, vezes: 2 })).toEqual({ dados: 0, bonus: -5, dt: 10 })
    expect(contaDoUsoDePericia(uso('percepcao', 'ouvir'), { ...nada, marcados: [0, 1], semKit: true })).toEqual({ dados: -2, bonus: 0, dt: 5 })
  })
  it('conta o que aconteceu', () => {
    expect(resultadoDoUso(uso('acrobacia', 'amortecer'), 26, 15)).toContain('3d6')
    expect(resultadoDoUso(uso('atletismo', 'escalar'), 10, 15)).toBe('Cai')
    expect(resultadoDoUso(uso('atletismo', 'escalar'), 11, 15)).toBe('Não avança')
    expect(resultadoDoUso(uso('tecnologia', 'pesquisar'), 15, 5)).toBe('3 informações')
  })
})

describe('Plano de Ação', () => {
  const ordem = () => ({ rodada: 1, vez: 'a', ordem: [{ id: 'z', valor: 20 }, { id: 'a', valor: 15 }, { id: 'b', valor: 12 }, { id: 'c', valor: 5 }] })
  const ids = (i: ReturnType<typeof ordem>) => i.ordem.map((o) => o.id).join('')
  it('quem ainda ia agir passa para logo depois, sem perder a vez', () => {
    const i = ordem()
    expect(orientar(i, 'b', 'a')).toBe(true)
    expect([ids(i), i.ordem[2].valor]).toEqual(['zabc', 15])
    orientar(i, 'c', 'a')
    expect([ids(i), i.ordem[3].valor]).toEqual(['zabc', 10])
  })
  it('quem já agiu só muda de lugar', () => {
    const i = ordem()
    orientar(i, 'z', 'a')
    expect(i.ordem[0].valor).toBe(25)
    expect(orientar(i, 'fora', 'a')).toBe(false)
  })
})
