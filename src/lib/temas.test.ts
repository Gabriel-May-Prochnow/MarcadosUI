import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { agenteSchema } from './esquema'
import { gerarJsonExportacao, lerJson } from './importacao'
import { SIMBOLOS, SIMBOLOS_PEQUENOS } from './simbolos'
import { CHAVES_TEMAS, elementoDe } from './temas'

const css = readFileSync(new URL('../temas.css', import.meta.url), 'utf8')

/** Variáveis de cor de um tema, lidas do CSS. */
function cores(tema: string): Record<string, string> {
  const bloco = css.match(new RegExp(`\\[data-tema='${tema}'\\] \\{([^}]*)\\}`))![1]
  return Object.fromEntries([...bloco.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/g)].map((m) => [m[1], m[2]]))
}
function luz(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contraste(a: string, b: string) {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

describe.each(CHAVES_TEMAS)('tema %s', (tema) => {
  const c = cores(tema)
  const pares: [string, string, number][] = [
    ...['bg', 'bg-elevado', 'bg-campo'].flatMap((f) =>
      ['texto', 'texto-suave', 'texto-fraco', 'destaque-forte', 'perigo', 'aviso', 'sucesso', 'treino-5', 'treino-10', 'treino-15'].map((t): [string, string, number] => [t, f, 4.5]),
    ),
    ['sobre-destaque', 'destaque', 4.5],
    ['sobre-destaque', 'destaque-hover', 4.5],
    ...['sangue', 'morte', 'conhecimento', 'energia', 'medo'].map((e): [string, string, number] => [`el-${e}`, 'bg-campo', 3]),
  ]
  it.each(pares)('%s sobre %s dá para ler (%d)', (texto, fundo, minimo) => {
    expect(contraste(c[texto], c[fundo])).toBeGreaterThanOrEqual(minimo)
  })
  it('tem símbolo, grande e pequeno', () => {
    expect(SIMBOLOS[tema]).toMatch(/^M/)
    expect(SIMBOLOS_PEQUENOS[tema]).toMatch(/^M/)
  })
})

describe('tema da ficha', () => {
  it('ficha antiga, sem o campo, segue o tema do site', () => {
    expect(agenteSchema.parse({}).theme).toBe('')
  })
  it('tema desconhecido não impede a ficha de abrir', () => {
    expect(agenteSchema.parse({ theme: 'realidade' }).theme).toBe('')
  })
  it('vai e volta no arquivo', () => {
    const r = lerJson(gerarJsonExportacao([criarAgente({ theme: 'energia' })]), 'a.json')
    expect(r.agentes[0].theme).toBe('energia')
  })
})

it('acha o elemento em texto livre', () => {
  expect(elementoDe('Sangue 2')).toBe('sangue')
  expect(elementoDe('ENERGIA / Morte')).toBe('energia')
  expect(elementoDe('Varia')).toBeNull()
  expect(elementoDe('mortembro')).toBeNull()
})
