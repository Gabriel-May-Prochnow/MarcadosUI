import { describe, expect, it } from 'vitest'
import { lerDoJogador, lerDoMestre } from './mesa/protocolo'
import { jogar, lerPeca, type Mesa } from './dados3d/fisica'
import { duracaoDe, FALHAS, lanceDe, ondaDoCritico, VITORIAS } from './dados3d/criticos'
import { arquivosDaPele, lerPreferencias, PELES, peleDoTema, peleEscolhida, peleSchema, TIMBRES, type Escolha, type Timbre } from './dados3d/peles'
import { batidasDoProprio, batidasSimples, onda } from './dados3d/som'
import { aparar, lerWav, LIMITE_IMAGEM_DADO, LIMITE_SOM_DADO, paraWav, SEGUNDOS_LANCE, SEGUNDOS_SOM, tipoDoArquivo } from './dados3d/arquivos'
import { AJUSTE_PADRAO, contornos, mexer, ZOOM_MAXIMO, type Ajuste, type Ponto } from './dados3d/recorte'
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
      expect(lerPreferencias(texto, true)).toEqual({ ligado: true, som: true, volume: 0.7, escolha: 'tema', minha: peleDoTema('sangue'), trocas: {}, salvos: [], nomes: {} })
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
  it('cada tipo de dado tem a sua batida, sem estourar nem começar ou acabar num degrau', () => {
    for (const { chave } of TIMBRES) {
      const o = onda(chave, 48000, semente(1))
      expect(Math.max(...o.map(Math.abs))).toBeCloseTo(1, 5)
      expect(Math.abs(o[0])).toBeLessThan(0.01)
      expect(Math.abs(o.at(-1)!)).toBeLessThan(0.01)
    }
  })
  it('nenhum som se parece demais com outro', () => {
    // Quanto soa em cada faixa de altura e em cada momento, sem depender do volume.
    const retrato = (chave: Timbre) => {
      const o = onda(chave, 24000, semente(1))
      const partes = [0, 0.02, 0.06, 0.15].flatMap((de, i) =>
        [90, 180, 350, 700, 1400, 2800, 5600].map((hz) => {
          const [a, b] = [de * 24000, [0.02, 0.06, 0.15, 0.4][i] * 24000]
          let soma = 0
          for (let f = hz; f < hz * 2; f *= 1.12) {
            let [x, y] = [0, 0]
            for (let n = a; n < Math.min(b, o.length); n++) {
              x += o[n] * Math.cos((2 * Math.PI * f * n) / 24000)
              y += o[n] * Math.sin((2 * Math.PI * f * n) / 24000)
            }
            soma += x * x + y * y
          }
          // O ouvido percebe pouco os graves.
          return Math.sqrt(soma) * Math.min(1, hz / 700)
        }),
      )
      const tamanho = Math.hypot(...partes)
      return partes.map((v) => v / tamanho)
    }
    const todos = TIMBRES.map((t) => ({ nome: t.nome, r: retrato(t.chave) }))
    const parecidos = todos.flatMap((a, i) => todos.slice(i + 1).map((b) => ({ par: `${a.nome} e ${b.nome}`, quanto: a.r.reduce((s, v, n) => s + v * b.r[n], 0) })))
    expect(parecidos.filter((p) => p.quanto > 0.95)).toEqual([])
  })
  it('cada dado pronto soa como o que é, e a troca vale só para ele', () => {
    const p = lerPreferencias(JSON.stringify({ escolha: 'osso', trocas: { osso: { timbre: 'agua' } } }), true)
    expect(peleEscolhida(p, 'medo').timbre).toBe('agua')
    expect(['ouro', 'osso', 'energia', 'sangue'].map((escolha) => peleEscolhida({ ...p, trocas: {}, escolha: escolha as Escolha }, 'medo').timbre)).toEqual(['moedas', 'osso', 'neon', 'sangue'])
  })
  it('o metal continua soando depois da batida, e a resina, a pedra e o osso não', () => {
    const resto = (chave: Timbre) => forca(onda(chave, 48000, semente(1)), 0.09, 0.11)
    for (const chave of ['liso', 'marmore', 'fosco', 'osso'] as const) expect(resto('metal')).toBeGreaterThan(resto(chave) * 4)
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
    const lance = paraWav(aparar(Float32Array.from({ length: taxa * 9 }, (_, i) => Math.sin(i / 7)), taxa, SEGUNDOS_LANCE)!)
    expect([lance.byteLength <= LIMITE_SOM_DADO, lerWav(lance)!.onda.length / taxa, tipoDoArquivo(lance)]).toEqual([true, 5, 'audio/wav'])
  })
  it('som que chega fora do formato não toca', () => {
    expect(lerWav(new ArrayBuffer(0))).toBeNull()
    expect(lerWav(new ArrayBuffer(300))).toBeNull()
    expect(lerWav(new ArrayBuffer(LIMITE_SOM_DADO + 2))).toBeNull()
    expect(lerWav(paraWav(new Float32Array(100)).slice(0, 180))).toBeNull()
  })
  it('o tipo do arquivo vem do conteúdo e tem limite', () => {
    const png = (n: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...new Array(n)]).buffer
    expect(tipoDoArquivo(png(20))).toBe('image/png')
    expect(tipoDoArquivo(png(LIMITE_IMAGEM_DADO))).toBeNull()
    expect(tipoDoArquivo(paraWav(new Float32Array(9)))).toBe('audio/wav')
    expect(tipoDoArquivo(new TextEncoder().encode('<svg onload="x">').buffer)).toBeNull()
  })
  it('a aparência diz que arquivos usa, e as imagens ficam só na personalizada', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((l) => l.repeat(64))
    const minha = { ...peleDoTema('medo'), imagem: { id: a, modo: 'faces' as const }, um: b, vinte: c }
    const p = lerPreferencias(JSON.stringify({ escolha: 'minha', minha }), true)
    expect(arquivosDaPele(peleEscolhida(p, 'medo'))).toEqual([a, b, c])
    expect(arquivosDaPele(peleEscolhida({ ...p, escolha: 'ouro' }, 'medo'))).toEqual([])
    expect(peleSchema.safeParse({ ...minha, um: '../x' }).success).toBe(false)
  })
  it('som comprido toca uma vez, ou só nas batidas mais fortes', () => {
    const b = batidasSimples(5, semente(3))
    expect(batidasDoProprio(b, true, 2)).toHaveLength(1)
    expect(batidasDoProprio(b, false, 0.2)).toEqual(b)
    expect(batidasDoProprio(b, false, 2)).toHaveLength(6)
  })
  it('o som guardado no jeito antigo vai para o dado que estava em uso, e o nome do arquivo não vai junto', () => {
    const som = { id: 'a'.repeat(64), uma: true }
    const p = lerPreferencias(JSON.stringify({ escolha: 'ouro', proprio: { ...som, nome: 'segredo' } }), true)
    expect(peleEscolhida(p, 'medo').som).toEqual(som)
    expect(JSON.stringify(peleEscolhida(p, 'medo'))).not.toContain('segredo')
    expect(p.nomes[som.id]).toBe('segredo')
    expect(peleEscolhida({ ...p, escolha: 'prata' }, 'medo').som).toBeUndefined()
    const meu = lerPreferencias(JSON.stringify({ escolha: 'minha', minha: peleDoTema('medo'), trocas: { minha: { timbre: 'agua' } }, proprio: { ...som, nome: 'x' } }), true)
    expect(meu.minha).toMatchObject({ som, timbre: 'agua', vitoria: 'cristais' })
    expect(meu.trocas).toEqual({})
  })
  it('dados salvos voltam com tudo, e um estragado não derruba os outros', () => {
    const pele = { ...peleDoTema('medo'), somFalha: 'b'.repeat(64), um: 'c'.repeat(64) }
    const p = lerPreferencias(JSON.stringify({ escolha: 'meu-1', salvos: [{ id: 'meu-1', nome: 'Da sorte', pele }, { id: 'outro', nome: 'x', pele }, { id: 'meu-2', nome: '', pele }, 3] }), true)
    expect(p.salvos.map((d) => d.nome)).toEqual(['Da sorte'])
    expect(peleEscolhida(p, 'sangue')).toMatchObject(pele)
    expect(arquivosDaPele(peleEscolhida(p, 'sangue'))).toEqual(['b'.repeat(64), 'c'.repeat(64)])
    // Apagado em outra aba: volta ao tema.
    expect(lerPreferencias(JSON.stringify({ escolha: 'meu-9' }), true).escolha).toBe('tema')
  })
  it('sem os dados na tela, o som é curto', () => {
    for (const n of [0, 1, 3, 40]) {
      const b = batidasSimples(n, semente(n + 1))
      expect(b.length).toBeGreaterThan(1)
      expect(b.at(-1)!.quando).toBeLessThan(0.6)
    }
  })
})

describe('animações do d20', () => {
  const d20 = (value: number, kept = true) => ({ value, sides: 20, kept })
  it('segue o dado que vale', () => {
    expect(lanceDe([d20(20), d20(1, false)], true)).toBe('vitoria')
    expect(lanceDe([d20(1), d20(20, false)], false)).toBe('falha')
    expect(lanceDe([d20(12), d20(20, false), d20(1, false)], false)).toBeNull()
  })
  it('a margem da arma dá a versão simples, e os dados do dano não atrapalham', () => {
    expect(lanceDe([d20(18), { value: 1, sides: 6, kept: true }], true)).toBe('critico')
    expect(lanceDe([d20(18)], false)).toBeNull()
  })
  it('só vale para um teste de d20', () => {
    expect(lanceDe([{ value: 1, sides: 12, kept: true }], false)).toBeNull()
    expect(lanceDe([d20(20), d20(1)], false)).toBeNull()
    expect(lanceDe(undefined, true)).toBeNull()
  })
  it('cada aparência tem as suas, e a troca vale só para ela', () => {
    const p = lerPreferencias(JSON.stringify({ escolha: 'ouro', trocas: { ouro: { vitoria: 'raios' }, prata: { falha: 'inventada' }, x: {} } }), true)
    expect(peleEscolhida(p, 'medo')).toMatchObject({ vitoria: 'raios', falha: 'rachadura' })
    expect(peleEscolhida({ ...p, escolha: 'prata' }, 'medo')).toMatchObject({ vitoria: 'luz', falha: 'rachadura' })
    expect(p.trocas).not.toHaveProperty('x')
    for (const { pele } of PELES) expect(peleSchema.parse(pele)).toEqual(pele)
  })
  it('a aparência de uma versão mais nova continua valendo sem a animação desconhecida', () => {
    expect(peleSchema.parse({ ...peleDoTema('medo'), vitoria: 'inventada' }).vitoria).toBeUndefined()
  })
  it('todo som tem corpo, não estoura e acaba em silêncio', () => {
    for (const { chave } of [...VITORIAS, ...FALHAS, { chave: 'critico' as const }]) {
      if (chave === 'nenhuma') continue
      const o = ondaDoCritico(chave, 8000)
      expect(o.length).toBe(Math.ceil(duracaoDe(chave) * 8000))
      const media = Math.sqrt(o.reduce((s, v) => s + v * v, 0) / o.length)
      expect([chave, o.every((v) => Math.abs(v) <= 1), media > 0.03, Math.abs(o.at(-1)!) < 0.01]).toEqual([chave, true, true, true])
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

describe('recorte da foto', () => {
  const foto = { width: 800, height: 400 }
  it('cada dado mostra uma parte do recorte, sem passar dele', () => {
    for (const n of Object.keys(NUMERACOES) as Numeracao[])
      for (const modo of ['faces', 'inteiro'] as const) {
        const { borda } = contornos(n, modo)
        for (const v of borda.flat()) expect(v, `${n} ${modo}`).toSatisfy((x: number) => x >= 0 && x <= 1)
      }
    expect(contornos('d20', 'faces').borda).toHaveLength(3)
    expect(contornos('d6', 'faces').borda).toHaveLength(4)
    expect(contornos('d12', 'faces').borda).toHaveLength(5)
    expect(contornos('d20', 'inteiro').borda).toHaveLength(6)
  })
  it('no d20, o triângulo tem a ponta para cima, no meio', () => {
    const [ponta, ...baixo] = contornos('d20', 'faces').borda.toSorted((a, b) => a[1] - b[1])
    expect(ponta[0]).toBeCloseTo(0.5)
    expect(baixo[0][1]).toBeCloseTo(baixo[1][1])
  })
  it('o ponto que a pessoa segura continua debaixo do dedo', () => {
    const naFoto = (a: Ajuste, [x, y]: Ponto) => {
      const t = (-a.giro * Math.PI) / 180
      const [dx, dy] = [(x - a.x) / a.zoom, (y - a.y) / a.zoom]
      return [dx * Math.cos(t) - dy * Math.sin(t), dx * Math.sin(t) + dy * Math.cos(t)]
    }
    const antes: Ajuste = { x: 0.4, y: 0.55, zoom: 1.5, giro: 20 }
    const depois = mexer(antes, foto, [0.3, 0.6], [0.45, 0.5], 1.4, 35)
    expect(depois).toMatchObject({ zoom: expect.closeTo(2.1), giro: expect.closeTo(55) })
    naFoto(depois, [0.45, 0.5]).forEach((v, i) => expect(v).toBeCloseTo(naFoto(antes, [0.3, 0.6])[i]))
  })
  it('a foto não foge do recorte, e o tamanho tem limites', () => {
    const longe = mexer(AJUSTE_PADRAO, foto, [0, 0], [50, -50])
    expect(longe).toMatchObject({ x: 1.5, y: 0 })
    expect(mexer(AJUSTE_PADRAO, foto, [0.5, 0.5], undefined, 1000).zoom).toBe(ZOOM_MAXIMO)
    expect(mexer(AJUSTE_PADRAO, foto, [0.5, 0.5], undefined, 1, 190).giro).toBeCloseTo(-170)
  })
})
