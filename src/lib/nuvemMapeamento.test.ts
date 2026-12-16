import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { novaHabilidade, novoItem } from './esquema'
import {
  LIMITE_FOTO_EMBUTIDA,
  PREFIXO_IMAGEM,
  agenteParaDocumento,
  documentoParaAgente,
  hashTexto,
  imagensReferenciadas,
} from './nuvemMapeamento'

const imagem = (tamanho: number, letra = 'A') => 'data:image/webp;base64,' + letra.repeat(tamanho)

function agenteComImagens() {
  const a = criarAgente({ info: { name: 'Roberta' } })
  a.ownerId = 'uid-dono'
  a.campaignId = 'camp1'
  a.sharing = { private: true, gmCanEdit: false, anyoneCanEdit: false }
  a.info.photoUrl = imagem(1000)
  const h = novaHabilidade()
  h.title = 'Poder'
  h.image = imagem(5000, 'B')
  const h2 = novaHabilidade()
  h2.title = 'Mesmo desenho'
  h2.image = h.image
  const i = novoItem()
  i.name = 'Faca'
  i.image = imagem(3000, 'C')
  a.abilities.push(h, h2)
  a.inventory.items.push(i)
  return a
}

describe('agente → documento', () => {
  it('campos de controle no primeiro nível, JSON sem as imagens grandes', async () => {
    const a = agenteComImagens()
    const { doc, imagens } = await agenteParaDocumento(a, 'Fulana')
    expect(doc).toMatchObject({
      ownerId: 'uid-dono',
      campaignId: 'camp1',
      private: true,
      gmCanEdit: false,
      anyoneCanEdit: false,
      name: 'Roberta',
      ownerName: 'Fulana',
      updatedAt: a.updatedAt,
    })
    // A foto pequena fica embutida; as outras imagens saem (a repetida, uma vez só).
    expect(doc.json).toContain(a.info.photoUrl)
    expect(doc.json).not.toContain('BBBB')
    expect(doc.json).not.toContain('CCCC')
    expect(imagens.size).toBe(2)
    expect(imagensReferenciadas(doc.json)).toEqual(new Set(imagens.keys()))
  })

  it('foto grande também vai para documento próprio', async () => {
    const a = agenteComImagens()
    a.info.photoUrl = imagem(LIMITE_FOTO_EMBUTIDA + 10)
    const { doc, imagens } = await agenteParaDocumento(a)
    expect(JSON.parse(doc.json).info.photoUrl.startsWith(PREFIXO_IMAGEM)).toBe(true)
    expect(imagens.size).toBe(3)
  })

  it('URLs comuns (não data URL) ficam no JSON', async () => {
    const a = agenteComImagens()
    a.info.photoUrl = 'https://exemplo.com/foto.png'
    const { doc } = await agenteParaDocumento(a)
    expect(JSON.parse(doc.json).info.photoUrl).toBe('https://exemplo.com/foto.png')
  })

  it('recusa imagem acima do limite de um documento', async () => {
    const a = agenteComImagens()
    a.abilities[0].image = imagem(950_000)
    await expect(agenteParaDocumento(a)).rejects.toThrow(/900 KB/)
  })

  it('o hash é estável e serve de id', async () => {
    expect(await hashTexto('abc')).toBe(await hashTexto('abc'))
    expect(await hashTexto('abc')).not.toBe(await hashTexto('abd'))
    expect(await hashTexto('abc')).toMatch(/^[0-9a-f]{32}$/)
  })
})

describe('documento → agente', () => {
  it('ida e volta devolve o mesmo agente', async () => {
    const a = agenteComImagens()
    const { doc, imagens } = await agenteParaDocumento(a)
    expect(await documentoParaAgente(doc, imagens)).toEqual(a)
  })

  it('os campos de primeiro nível vencem o JSON', async () => {
    const a = agenteComImagens()
    const { doc, imagens } = await agenteParaDocumento(a)
    const alterado = { ...doc, private: false, anyoneCanEdit: true, ownerId: 'outro', campaignId: null }
    const volta = await documentoParaAgente(alterado, imagens)
    expect(volta.sharing).toEqual({ private: false, gmCanEdit: false, anyoneCanEdit: true })
    expect(volta.ownerId).toBe('outro')
    expect(volta.campaignId).toBeNull()
  })

  it('imagem que falta vira vazio em vez de quebrar a ficha', async () => {
    const a = agenteComImagens()
    const { doc } = await agenteParaDocumento(a)
    const volta = await documentoParaAgente(doc, new Map())
    expect(volta.abilities[0].image).toBe('')
    expect(volta.inventory.items[0].image).toBe('')
    expect(volta.info.photoUrl).toBe(a.info.photoUrl)
  })

  it('JSON antigo sem campos novos é completado pelo esquema', async () => {
    const a = agenteComImagens()
    const { doc } = await agenteParaDocumento(a)
    const bruto = JSON.parse(doc.json)
    delete bruto.description
    const volta = await documentoParaAgente({ ...doc, json: JSON.stringify(bruto) }, new Map())
    expect(volta.description.notes).toBe('')
  })
})
