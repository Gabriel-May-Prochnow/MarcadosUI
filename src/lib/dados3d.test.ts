import { describe, expect, it } from 'vitest'
import { lerDoJogador, lerDoMestre } from './mesa/protocolo'
import { jogar, lerPeca, type Mesa } from './dados3d/fisica'
import { ACABAMENTOS, lerPreferencias, PELES, peleDoTema, peleEscolhida, peleSchema } from './dados3d/peles'
import { batidasDoProprio, batidasSimples, onda } from './dados3d/som'
import { aparar, lerWav, LIMITE_SOM_DADO, paraWav, SEGUNDOS_SOM } from './dados3d/somProprio'
import { aplicar, escalar, MAX_PECAS, NUMERACOES, pecasDe, solido, tamanho, menos, type Forma, type Numeracao, type Peca } from './dados3d/solidos'

/** Sorteio que se repete, para uma falha poder ser vista de novo. */
function semente(n: number) {
  return () => {
    n = (n * 1664525 + 1013904223) >>> 0
    return n / 2 ** 32
  }
}
const FACES: Record<Forma, [faces: number, cantos: number]> = { d4: [4, 3], d6: [6, 4], d8: [8, 3], d10: [10, 4], d12: [12, 5], d20: [20, 3] }
const computador: Mesa = { x: 9, y: 6, telaX: 15, telaY: 9 }
const celular: Mesa = { x: 4.7, y: 7, telaX: 6, telaY: 13 }

describe('formas dos dados', () => {
  it.each(Object.keys(FACES) as Forma[])('%s tem as faces certas e números opostos somam igual', (forma) => {
    const s = solido(forma)
    const [faces, cantos] = FACES[forma]
    expect(s.faces).toHaveLength(faces)
    expect(new Set(s.faces).size).toBe(faces)
    for (const f of s.faces) {
      expect(f.cantos).toHaveLength(cantos)
      expect(escalar(f.normal, f.centro)).toBeGreaterThan(0)
      expect(f.altos.length).toBe(forma === 'd10' ? 1 : cantos)
    }
    if (forma !== 'd4') s.faces.forEach((f, i) => expect(escalar(f.normal, s.faces[faces - 1 - i].normal)).toBeCloseTo(-1, 5))
  })
})

describe('peças de uma rolagem', () => {
  const dado = (value: number, sides: number, kept = true) => ({ value, sides, kept })
  const escrito = (p: Peca[] | null) => p?.map((x) => NUMERACOES[x.numeracao].rotulos[x.face])

  it('mostra o d100 com dois dados', () => {
    expect(escrito(pecasDe([dado(100, 100)]))).toEqual(['00', '0'])
    expect(escrito(pecasDe([dado(7, 100)]))).toEqual(['00', '7'])
    expect(escrito(pecasDe([dado(40, 100)]))).toEqual(['40', '0'])
  })
  it('o 10 do d10 é o 0', () => expect(escrito(pecasDe([dado(10, 10), dado(3, 10)]))).toEqual(['0', '3']))
  it('d2 e d3 usam um dado de seis faces', () => expect(escrito(pecasDe([dado(2, 2), dado(3, 3)]))).toEqual(['2', '3']))
  it('guarda quais foram descartados', () => expect(pecasDe([dado(5, 20, false), dado(18, 20)])?.map((p) => p.mantido)).toEqual([false, true]))
  it('sem forma, demais ou estragado: não mostra', () => {
    expect(pecasDe([dado(1, 6), dado(4, 7)])).toBeNull()
    expect(pecasDe(Array.from({ length: MAX_PECAS + 1 }, () => dado(1, 6)))).toBeNull()
    expect(pecasDe([dado(21, 20)])).toBeNull()
    expect(pecasDe([])).toBeNull()
  })
})

describe('jogada', () => {
  it('todo número de todo dado termina em cima, reto e no chão', () => {
    const ao = semente(7)
    for (const numeracao of Object.keys(NUMERACOES) as Numeracao[]) {
      const { forma, rotulos } = NUMERACOES[numeracao]
      rotulos.forEach((rotulo, face) => {
        const peca = { numeracao, face, mantido: true }
        const { quadros } = jogar([peca], computador, [], ao)
        const { lugar, giro } = quadros[0].at(-1)!
        expect(lerPeca(peca, giro)).toBe(rotulo)
        const s = solido(forma)
        // A face que vale está deitada, e o alto do número aponta para o alto da tela.
        expect(Math.abs(aplicar(giro, s.faces[face].normal)[2])).toBeCloseTo(1, 5)
        expect(aplicar(giro, s.faces[face].altos[0])[1]).toBeCloseTo(1, 5)
        expect(Math.min(...s.vertices.map((v) => lugar[2] + aplicar(giro, v)[2]))).toBeCloseTo(0, 5)
      })
    }
  })

  it('para dentro da tela, sem um dado em cima do outro e em pouco tempo', () => {
    const ao = semente(42)
    let soma = 0
    for (let vez = 0; vez < 60; vez++) {
      const mesa = vez % 2 ? celular : computador
      const pecas = Array.from({ length: 1 + (vez % 8) }, (): Peca => ({ numeracao: (['d20', 'd6', 'd4', 'd10', 'd8', 'd12'] as const)[Math.floor(ao() * 6)], face: 0, mantido: true }))
      const { quadros, duracao } = jogar(pecas, mesa, [], ao)
      soma += duracao
      expect(duracao).toBeLessThanOrEqual(3)
      const fins = quadros.map((q) => q.at(-1)!.lugar)
      fins.forEach((a, i) => {
        expect(Math.abs(a[0])).toBeLessThan(mesa.telaX - 0.8)
        expect(Math.abs(a[1])).toBeLessThan(mesa.telaY - 0.8)
        for (const b of fins.slice(i + 1)) expect(tamanho(menos(a, b))).toBeGreaterThan(1.7)
      })
    }
    expect(soma / 60).toBeLessThan(2.2)
  })

  it('não dá salto no fim', () => {
    const ao = semente(3)
    for (let vez = 0; vez < 30; vez++) {
      const { quadros } = jogar([{ numeracao: 'd20', face: vez % 20, mantido: true }, { numeracao: 'd6', face: vez % 6, mantido: true }], computador, [], ao)
      for (const q of quadros)
        for (let i = q.length - 15; i < q.length; i++) {
          const antes = aplicar(q[i - 1].giro, [1, 0, 0])
          expect(tamanho(menos(aplicar(q[i].giro, [1, 0, 0]), antes))).toBeLessThan(0.35)
          expect(tamanho(menos(q[i].lugar, q[i - 1].lugar))).toBeLessThan(0.35)
        }
    }
  })
})

describe('aparência', () => {
  it('todas as prontas são válidas', () => PELES.forEach((p) => expect(peleSchema.safeParse(p.pele).success).toBe(true)))
  it('o que está estragado no aparelho volta ao padrão', () => {
    for (const texto of [null, '{', '3', '{"escolha":"x","minha":{"corpo":"red"},"ligado":1}']) {
      expect(lerPreferencias(texto, true)).toEqual({ ligado: true, som: true, volume: 0.7, escolha: 'tema', minha: peleDoTema('sangue'), proprio: null })
    }
    expect(lerPreferencias('{"ligado":false,"volume":7}', true)).toMatchObject({ ligado: false, som: true, volume: 0.7 })
    expect(lerPreferencias('{"som":false,"volume":0.2}', true)).toMatchObject({ som: false, volume: 0.2 })
  })
  it('igual ao tema acompanha a tela', () => {
    const p = lerPreferencias(null, true)
    expect(peleEscolhida(p, 'medo')).toEqual(peleDoTema('medo'))
    expect(peleEscolhida({ ...p, escolha: 'osso' }, 'medo')).not.toEqual(peleDoTema('medo'))
  })
})

describe('som', () => {
  /** Força média do som entre dois instantes, em segundos. */
  const forca = (o: Float32Array, de: number, ate: number) => {
    const parte = o.subarray(de * 48000, ate * 48000)
    return Math.sqrt(parte.reduce((s, v) => s + v * v, 0) / parte.length)
  }
  it('cada material tem a sua batida, sem estourar nem começar ou acabar num degrau', () => {
    for (const { chave } of ACABAMENTOS) {
      const o = onda(chave, 48000, semente(1))
      expect(Math.max(...o.map(Math.abs))).toBeCloseTo(1, 5)
      expect(Math.abs(o[0])).toBeLessThan(0.01)
      expect(Math.abs(o.at(-1)!)).toBeLessThan(0.01)
    }
  })
  it('só o metal continua soando depois da batida', () => {
    const resto = (chave: (typeof ACABAMENTOS)[number]['chave']) => forca(onda(chave, 48000, semente(1)), 0.09, 0.11)
    for (const { chave } of ACABAMENTOS) if (chave !== 'metal') expect(resto('metal')).toBeGreaterThan(resto(chave) * 4)
  })
  it('a jogada diz quando cada dado bateu, e a mais forte não é no fim', () => {
    const ao = semente(11)
    for (let vez = 0; vez < 20; vez++) {
      const pecas = Array.from({ length: 1 + vez }, (): Peca => ({ numeracao: 'd20', face: 0, mantido: true }))
      const { batidas, duracao } = jogar(pecas, vez % 2 ? celular : computador, [], ao)
      expect(batidas.length).toBeGreaterThan(1)
      expect(batidas.length).toBeLessThanOrEqual(60)
      expect(batidas.map((b) => b.quando)).toEqual(batidas.map((b) => b.quando).sort((a, b) => a - b))
      for (const b of batidas) {
        expect(b.quando).toBeLessThanOrEqual(duracao)
        expect(b.forca).toBeGreaterThan(0)
        expect(b.forca).toBeLessThanOrEqual(1)
      }
      expect(Math.max(...batidas.map((b) => b.forca))).toBeGreaterThan(batidas.at(-1)!.forca)
    }
  })
  it('o arquivo da pessoa perde o silêncio, cabe no limite e volta igual do WAV', () => {
    const taxa = 22_050
    const curto = aparar(Float32Array.from({ length: taxa }, (_, i) => (i > 5000 && i < 9000 ? 0.2 * Math.sin(i / 5) : 0)), taxa)!
    expect(curto.length).toBeGreaterThan(3900)
    expect(curto.length).toBeLessThan(4100)
    expect(Math.max(...curto.map(Math.abs))).toBeCloseTo(1, 2)
    const lido = lerWav(paraWav(curto))!
    expect(lido.taxa).toBe(taxa)
    lido.onda.forEach((v, i) => expect(Math.abs(v - curto[i])).toBeLessThan(0.001))
    const longo = paraWav(aparar(Float32Array.from({ length: taxa * 9 }, (_, i) => Math.sin(i / 7)), taxa)!)
    expect(longo.byteLength).toBeLessThanOrEqual(LIMITE_SOM_DADO)
    expect(lerWav(longo)!.onda.length / taxa).toBeCloseTo(SEGUNDOS_SOM, 2)
    expect(aparar(new Float32Array(500), taxa)).toBeNull()
  })
  it('som que chega fora do formato não toca', () => {
    expect(lerWav(new ArrayBuffer(0))).toBeNull()
    expect(lerWav(new ArrayBuffer(300))).toBeNull()
    expect(lerWav(new ArrayBuffer(LIMITE_SOM_DADO + 2))).toBeNull()
    expect(lerWav(paraWav(new Float32Array(100)).slice(0, 180))).toBeNull()
  })
  it('som comprido toca uma vez, ou só nas batidas mais fortes', () => {
    const b = batidasSimples(5, semente(3))
    expect(batidasDoProprio(b, true, 2)).toHaveLength(1)
    expect(batidasDoProprio(b, false, 0.2)).toEqual(b)
    expect(batidasDoProprio(b, false, 2)).toHaveLength(6)
  })
  it('o som próprio vale com qualquer aparência, e o nome do arquivo não vai junto', () => {
    const p = lerPreferencias(JSON.stringify({ escolha: 'ouro', proprio: { id: 'a'.repeat(64), uma: true, nome: 'segredo' } }), true)
    expect(peleEscolhida(p, 'medo').som).toEqual({ id: 'a'.repeat(64), uma: true })
    expect(lerPreferencias('{"proprio":{"id":"x","uma":true,"nome":""}}', true).proprio).toBeNull()
  })
  it('sem os dados na tela, o som é curto', () => {
    for (const n of [0, 1, 3, 40]) {
      const b = batidasSimples(n, semente(n + 1))
      expect(b.length).toBeGreaterThan(1)
      expect(b.at(-1)!.quando).toBeLessThan(0.6)
    }
  })
})

describe('na mesa', () => {
  const rolagem = { nome: 'Ana', titulo: 'd20', resultado: '12', critico: false, tokens: [] }
  it('a rolagem leva os dados e a aparência, e continua valendo sem eles', () => {
    const m = { t: 'rolagem', rolagem: { ...rolagem, dados: [{ value: 12, sides: 20, kept: true }], pele: peleDoTema('morte') } }
    expect(lerDoMestre(JSON.stringify(m))).toEqual(m)
    expect(lerDoMestre(JSON.stringify({ t: 'rolagem', rolagem }))).toEqual({ t: 'rolagem', rolagem })
  })
  it('aparência inventada por um jogador não passa', () => {
    expect(lerDoJogador(JSON.stringify({ t: 'pele', pele: peleDoTema('energia') }))).not.toBeNull()
    expect(lerDoJogador(JSON.stringify({ t: 'pele', pele: { ...peleDoTema('energia'), corpo: 'url(x)' } }))).toBeNull()
  })
})
