import { describe, expect, it } from 'vitest'
import {
  documentoParaCampanha,
  documentoParaRolagem,
  gerarCodigo,
  juntarLog,
  linkConvite,
  rolagemParaDocumento,
} from './campanhaMapeamento'
import type { Rolagem } from './armazenamento'

const rolagem = (m: Partial<Rolagem> = {}): Rolagem => ({
  sheetId: 'f1',
  characterName: 'Roberto',
  createdAt: '2026-12-16T10:00:00.000Z',
  kind: 'skill',
  label: 'Luta',
  detail: '2d20 (5, 17) +5 = 22',
  dice: [
    { value: 5, sides: 20, kept: false },
    { value: 17, sides: 20, kept: true },
  ],
  modifier: 5,
  total: 22,
  attack: null,
  damage: null,
  critical: false,
  ...m,
})

describe('convite', () => {
  it('código com 24 caracteres sem letras ambíguas', () => {
    const c = gerarCodigo()
    expect(c).toHaveLength(24)
    expect(c).toMatch(/^[A-Za-z2-9]+$/)
    expect(c).not.toMatch(/[01OIl]/)
    expect(gerarCodigo()).not.toBe(c)
  })

  it('código é determinístico com aleatório injetado', () => {
    const zeros = (n: number) => new Uint8Array(n)
    expect(gerarCodigo(16, zeros)).toBe('A'.repeat(16))
  })

  it('link aponta para a rota do convite, sem repetir o hash atual', () => {
    expect(linkConvite('https://site.web.app/', 'camp 1', 'abc')).toBe('https://site.web.app/#/convite/camp%201/abc')
    expect(linkConvite('http://localhost:5173/#/campanha/x', 'c', 'k')).toBe('http://localhost:5173/#/convite/c/k')
  })
})

describe('rolagens do log da campanha', () => {
  it('ida e volta preserva a rolagem e acrescenta quem rolou', () => {
    const d = rolagemParaDocumento(rolagem({ id: 7 }), 'uid1', 'Gabriel')
    expect(d).not.toHaveProperty('id')
    expect(d.uid).toBe('uid1')
    expect(d.playerName).toBe('Gabriel')
    const r = documentoParaRolagem('doc1', d, true)
    expect(r).toMatchObject({ ...rolagem(), id: 'doc1', uid: 'uid1', playerName: 'Gabriel', secret: true })
  })

  it('corta textos longos e troca números inválidos, para as regras não recusarem', () => {
    const d = rolagemParaDocumento(
      rolagem({ label: 'x'.repeat(500), total: Number.NaN, attack: Number.POSITIVE_INFINITY }),
      'u',
      'n'.repeat(300),
    )
    expect(d.label).toHaveLength(200)
    expect(d.playerName).toHaveLength(120)
    expect(d.total).toBe(0)
    expect(d.attack).toBeNull()
  })

  it('junta públicas e secretas por data', () => {
    const a = rolagem({ id: 'a', createdAt: '2026-12-16T10:00:00.000Z' })
    const b = rolagem({ id: 'b', createdAt: '2026-12-16T10:05:00.000Z', secret: true })
    const c = rolagem({ id: 'c', createdAt: '2026-12-16T10:10:00.000Z' })
    expect(juntarLog([a, c], [b]).map((r) => r.id)).toEqual(['a', 'b', 'c'])
  })

  it('cada lista entra com no máximo o limite do log', () => {
    const muitas = Array.from({ length: 5 }, (_, i) => rolagem({ id: i, createdAt: `2026-12-16T10:0${i}:00.000Z` }))
    expect(juntarLog(muitas, [], 3).map((r) => r.id)).toEqual([2, 3, 4])
  })
})

describe('tema e imagem da campanha', () => {
  const doc = { name: 'Vila', gmUid: 'm', gmName: 'M', members: ['a'], createdAt: '2026-12-16' }

  it('campanha antiga abre sem tema e sem imagem', () => {
    expect(documentoParaCampanha('c1', doc)).toEqual({ id: 'c1', ...doc, theme: '', photo: '', photoFocus: null, ritualTest: false })
    expect(documentoParaCampanha('c1', { ...doc, ritualTest: true }).ritualTest).toBe(true)
  })

  it('lê o que vale e descarta o que não vale', () => {
    const certo = { theme: 'morte' as const, photo: 'data:image/webp;base64,AA', photoFocus: { x: 10, y: 20, zoom: 0.5 } }
    expect(documentoParaCampanha('c1', { ...doc, ...certo })).toMatchObject(certo)
    const errado = { theme: 'x', photo: 'https://exemplo.com/a.png', photoFocus: { x: 1 } } as never
    expect(documentoParaCampanha('c1', { ...doc, ...(errado as object) })).toMatchObject({ theme: '', photo: '', photoFocus: null })
  })
})
