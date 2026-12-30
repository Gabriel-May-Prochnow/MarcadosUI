import { describe, expect, it } from 'vitest'
import { lerVeneno, PERIGOS, venenosDeArma, type PerigoNaFicha } from '../perigos'
import { casoDaLinha, linhaDoPerigo, perdaDoPerigo, voltaNaVez } from './perigo'

const DADOS: Record<string, number> = { '1d12': 9, '10d6': 35, '1d4': 3, '1d6': 5, '2d6': 7, '2d10': 11 }
const rolar = (d: string) => DADOS[d] ?? Number(d)

describe('perigo na mesa', () => {
  it('trocar quem passou usa os mesmos dados', () => {
    const l = linhaDoPerigo('a', 'peconha-potente', undefined, 12, rolar)
    expect(l.passou).toBe(false)
    expect(perdaDoPerigo(casoDaLinha(l), 30, undefined).valor).toBe(9)
    expect(perdaDoPerigo(casoDaLinha({ ...l, passou: true }), 30, undefined).valor).toBe(4)
    // 3 rodadas, uma já foi.
    expect(casoDaLinha(l).d.fica?.left).toBe(2)
  })

  it('perda sem tipo não desconta; com tipo, desconta', () => {
    const rd = { resistencias: ['Impacto 5', 'Químico 10'], vulnerabilidades: [], imunidades: [] }
    expect(perdaDoPerigo(linhaDoPerigo('a', 'peconha-fraca', undefined, 1, rolar).seFalhar, 30, rd).valor).toBe(9)
    const queda = linhaDoPerigo('a', 'queda', undefined, null, rolar, '2d6')
    expect(queda.dt).toBeNull()
    expect(perdaDoPerigo(casoDaLinha(queda), 30, rd).valor).toBe(2)
  })

  it('derruba, metade da Vida, duração e doença', () => {
    const l = linhaDoPerigo('a', 'cardiotoxica', undefined, 1, rolar)
    expect(perdaDoPerigo(l.seFalhar, 31, undefined).valor).toBe(31)
    expect(perdaDoPerigo(l.sePassar, 31, undefined).valor).toBe(15)
    expect(linhaDoPerigo('a', 'curare', undefined, 1, rolar).seFalhar.rodadas).toBe(5)
    expect(linhaDoPerigo('a', 'cloroformio', undefined, 40, rolar).sePassar.rodadas).toBe(1)
    expect(linhaDoPerigo('a', 'infecticidio', undefined, 1, rolar).seFalhar.perdeu).toBe(11)
  })

  it('só alguns voltam no começo da vez', () => {
    const vale = (key: string) => voltaNaVez({ key } as PerigoNaFicha)
    expect(['peconha-potente', 'fumaca', 'sufocamento'].every(vale)).toBe(true)
    expect(['fome', 'curare', 'nada'].some(vale)).toBe(false)
  })
})

it('veneno na arma: só de contato ou ferimento, lido do detalhe da rolagem', () => {
  expect(venenosDeArma().every(([, p]) => p.grupo === 'veneno' && ['Contato', 'Ferimento'].includes(p.como))).toBe(true)
  for (const [chave, p] of venenosDeArma()) {
    expect(lerVeneno(`Ataque 3 · Dano 4 · Veneno: ${p.nome} · Tipos: 4 Corte`)).toBe(chave)
    expect(lerVeneno(`Ataque 3 · Veneno: ${p.nome}`)).toBe(chave)
  }
  expect(lerVeneno('Ataque 3 · Dano 4')).toBeUndefined()
  expect(lerVeneno('Veneno: Inventado')).toBeUndefined()
  expect(PERIGOS.beladona.como).toBe('Ferimento')
})
