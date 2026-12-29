/// <reference types="node" />
// A lista do que o navegador pode carregar (`firebase.json`) precisa acompanhar o `index.html`.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { imagemDaFicha } from './foto'

const { hosting } = JSON.parse(readFileSync('firebase.json', 'utf8')) as { hosting: { headers: { source: string; headers: { key: string; value: string }[] }[] } }
const politica = (source: string) => hosting.headers.find((h) => h.source === source)?.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? ''

describe('barreira do navegador', () => {
  it('vale igual nos dois endereços da página', () => {
    expect(politica('/')).not.toBe('')
    expect(politica('/index.html')).toBe(politica('/'))
  })

  it('aceita o script do index.html (mudou o script? troque o sha256 no firebase.json)', () => {
    const scripts = [...readFileSync('index.html', 'utf8').replace(/\r\n/g, '\n').matchAll(/<script>([\s\S]*?)<\/script>/g)]
    expect(scripts).toHaveLength(1)
    expect(politica('/')).toContain(`'sha256-${createHash('sha256').update(scripts[0][1]).digest('base64')}'`)
  })
})

describe('imagem da ficha', () => {
  it('só a guardada na própria ficha aparece', () => {
    expect(imagemDaFicha('data:image/webp;base64,AA')).toBe('data:image/webp;base64,AA')
    for (const url of ['https://exemplo.com/a.png', '//exemplo.com/a.png', 'data:text/html,oi', '']) expect(imagemDaFicha(url)).toBe('')
  })
})
