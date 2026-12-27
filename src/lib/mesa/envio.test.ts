import { describe, expect, it } from 'vitest'
import { sobram } from './guardados'
import { planoLeve, VALE_A_PENA } from './pesos'
import { lerDoJogador, ReceptorImagens, type Cabecalho } from './protocolo'

const MB = 1024 * 1024
const video = { largura: 1920, altura: 1080, duracao: 30, quadrosPorSegundo: 30, bytes: 100 * MB }

describe('versão leve do mapa animado', () => {
  it('diminui o que pesa e deixa o que já é leve', () => {
    const plano = planoLeve(video)!
    expect(plano).toMatchObject({ largura: 1920, altura: 1080 })
    expect((plano.taxa * 30) / 8).toBeLessThan(21 * MB)
    expect(planoLeve({ ...video, bytes: 2 * MB })).toBeNull()
    expect(planoLeve({ ...video, bytes: 100 * MB, duracao: 0 })).toBeNull()
  })
  it('não troca se o ganho for pequeno', () => {
    const { taxa } = planoLeve(video)!
    const leve = (taxa * 30) / 8
    expect(planoLeve({ ...video, bytes: leve / (VALE_A_PENA + 0.1) })).toBeNull()
  })
  it('mantém a proporção, com lados pares e sem passar do tamanho', () => {
    const p = planoLeve({ ...video, largura: 4096, altura: 4096 })!
    expect(p.largura).toBe(p.altura)
    expect(p.largura * p.altura).toBeLessThanOrEqual(2560 * 1440 * 1.01)
    const comprido = planoLeve({ ...video, largura: 4095, altura: 901 })!
    expect([comprido.largura % 2, comprido.altura % 2, comprido.largura]).toEqual([0, 0, 2560])
  })
})

describe('arquivo que continua depois de uma queda', () => {
  const total = Uint8Array.from({ length: 2.5 * MB }, (_, i) => i % 251)
  const cabecalho: Cabecalho = { imagem: 'a'.repeat(64), tipo: 'video/mp4', tamanho: total.length, versao: 'v1' }
  const mandar = (r: ReceptorImagens, de: number, ate: number) => {
    for (let i = de; i < ate; i += 16384) r.receber(total.slice(i, Math.min(i + 16384, ate)).buffer)
  }
  it('as partes de antes e de depois da queda formam o arquivo inteiro', () => {
    const partes: [number, Uint8Array][] = []
    let completos = 0
    const novo = () => new ReceptorImagens(() => completos++, undefined, undefined, (_, b, inicio) => {
      const v = new Uint8Array(b.reduce((n, x) => n + x.byteLength, 0))
      b.reduce((n, x) => (v.set(new Uint8Array(x), n), n + x.byteLength), 0)
      partes.push([inicio, v])
    })
    const antes = novo()
    antes.receber(JSON.stringify(cabecalho))
    mandar(antes, 0, 1.6 * MB)
    const chegou = partes.reduce((n, [, v]) => n + v.length, 0)
    expect([partes.length, chegou]).toEqual([3, 1.5 * MB])
    const depois = novo()
    depois.receber(JSON.stringify({ ...cabecalho, desde: chegou }))
    mandar(depois, chegou, total.length)
    expect(completos).toBe(1)
    const junto = new Uint8Array(total.length)
    let ate = 0
    for (const [inicio, v] of partes) {
      expect(inicio).toBe(ate)
      junto.set(v, inicio)
      ate += v.length
    }
    expect(Buffer.compare(Buffer.from(junto), Buffer.from(total))).toBe(0)
  })
  it('recusa começar depois do fim', () => {
    const r = new ReceptorImagens(() => expect.unreachable(), undefined, undefined, () => expect.unreachable())
    r.receber(JSON.stringify({ ...cabecalho, desde: total.length }))
    mandar(r, 0, 16384)
  })
})

it('o pedido de antes continua valendo, e o novo diz o que já tem', () => {
  const imagem = 'b'.repeat(64)
  const ler = (mais: object) => lerDoJogador(JSON.stringify({ t: 'pedir', imagem, ...mais }))
  expect(ler({})).toEqual({ t: 'pedir', imagem })
  expect(ler({ tem: { versao: 'v1', bytes: 0 } })).toBeNull()
  expect(ler({ arquivo: true, tem: { versao: 'v1', bytes: 5 } })).toEqual({ t: 'pedir', imagem, arquivo: true, tem: { versao: 'v1', bytes: 5 } })
})

it('no aparelho do jogador, sai o que faz mais tempo que não usa', () => {
  const dia = 24 * 60 * 60 * 1000
  const r = (chave: string, tamanho: number, usado: number) => ({ chave, tamanho, usado })
  const agora = 100 * dia
  const lista = [r('velho', 1, agora - 90 * dia), r('meio', 50, agora - 2 * dia), r('novo', 40, agora - dia)]
  expect(sobram(lista, 20, agora, 100)).toEqual(['meio', 'velho'])
  expect(sobram(lista, 5, agora, 100)).toEqual(['velho'])
})
