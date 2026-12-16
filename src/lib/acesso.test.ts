import { describe, expect, it } from 'vitest'
import {
  alteracaoPermitida,
  campanhaDaFichaValida,
  podeEntrar,
  podeRetirar,
  podeUsarLog,
  podeUsarSecretas,
  type MetaCampanha,
  podeAdministrar,
  podeCriar,
  podeEditar,
  podeVer,
  type MetaFicha,
  type Usuario,
} from './acesso'

const ficha = (m: Partial<MetaFicha> = {}): MetaFicha => ({
  ownerId: 'dono',
  campaignId: 'camp1',
  private: false,
  gmCanEdit: true,
  anyoneCanEdit: false,
  ...m,
})

const dono: Usuario = { uid: 'dono', permitido: true, mestreDe: [] }
const mestre: Usuario = { uid: 'mestre', permitido: true, mestreDe: ['camp1'] }
const mestreOutra: Usuario = { uid: 'mestre2', permitido: true, mestreDe: ['camp2'] }
const jogador: Usuario = { uid: 'jogador', permitido: true, mestreDe: [] }
const deFora: Usuario = { uid: 'estranho', permitido: false, mestreDe: [] }
const anonimo: Usuario = { uid: null, permitido: false, mestreDe: [] }

describe('ver', () => {
  it('ficha pública: todo o grupo vê; quem está fora da lista ou sem login, não', () => {
    expect(podeVer(ficha(), dono)).toBe(true)
    expect(podeVer(ficha(), jogador)).toBe(true)
    expect(podeVer(ficha(), mestreOutra)).toBe(true)
    expect(podeVer(ficha(), deFora)).toBe(false)
    expect(podeVer(ficha(), anonimo)).toBe(false)
  })

  it('ficha privada: só o dono e o mestre da campanha dela', () => {
    const f = ficha({ private: true })
    expect(podeVer(f, dono)).toBe(true)
    expect(podeVer(f, mestre)).toBe(true)
    expect(podeVer(f, mestreOutra)).toBe(false)
    expect(podeVer(f, jogador)).toBe(false)
  })

  it('ficha privada sem campanha: só o dono', () => {
    const f = ficha({ private: true, campaignId: null })
    expect(podeVer(f, dono)).toBe(true)
    expect(podeVer(f, mestre)).toBe(false)
  })

  it('o dono fora da lista do grupo perde o acesso', () => {
    expect(podeVer(ficha(), { ...dono, permitido: false })).toBe(false)
  })
})

describe('editar', () => {
  it('o dono sempre edita', () => {
    expect(podeEditar(ficha({ private: true, gmCanEdit: false }), dono)).toBe(true)
  })

  it('o mestre edita só com gmCanEdit', () => {
    expect(podeEditar(ficha({ gmCanEdit: true }), mestre)).toBe(true)
    expect(podeEditar(ficha({ gmCanEdit: false }), mestre)).toBe(false)
    expect(podeEditar(ficha({ gmCanEdit: true, private: true }), mestre)).toBe(true)
    expect(podeEditar(ficha({ gmCanEdit: true }), mestreOutra)).toBe(false)
  })

  it('qualquer pessoa do grupo edita com anyoneCanEdit, menos em ficha privada', () => {
    expect(podeEditar(ficha(), jogador)).toBe(false)
    expect(podeEditar(ficha({ anyoneCanEdit: true }), jogador)).toBe(true)
    expect(podeEditar(ficha({ anyoneCanEdit: true, private: true }), jogador)).toBe(false)
    expect(podeEditar(ficha({ anyoneCanEdit: true }), deFora)).toBe(false)
  })
})

describe('administrar, criar e campos de controle', () => {
  it('só o dono administra', () => {
    expect(podeAdministrar(ficha(), dono)).toBe(true)
    expect(podeAdministrar(ficha({ gmCanEdit: true }), mestre)).toBe(false)
    expect(podeAdministrar(ficha({ anyoneCanEdit: true }), jogador)).toBe(false)
  })

  it('criar só como dono da ficha nova', () => {
    expect(podeCriar(ficha({ ownerId: 'jogador', campaignId: null }), jogador)).toBe(true)
    expect(podeCriar(ficha({ ownerId: 'dono' }), jogador)).toBe(false)
    expect(podeCriar(ficha({ ownerId: 'estranho' }), deFora)).toBe(false)
  })

  it('o dono muda o compartilhamento, mas não passa a ficha para outro dono', () => {
    const antes = ficha()
    expect(alteracaoPermitida(antes, { ...antes, private: true, anyoneCanEdit: true }, dono)).toBe(true)
    expect(alteracaoPermitida(antes, { ...antes, ownerId: 'jogador' }, dono)).toBe(false)
  })

  it('o mestre edita o conteúdo, mas não o compartilhamento', () => {
    const antes = ficha({ gmCanEdit: true })
    expect(alteracaoPermitida(antes, antes, mestre)).toBe(true)
    expect(alteracaoPermitida(antes, { ...antes, gmCanEdit: false }, mestre)).toBe(false)
    expect(alteracaoPermitida(antes, { ...antes, private: true }, mestre)).toBe(false)
    expect(alteracaoPermitida(antes, { ...antes, campaignId: null }, mestre)).toBe(false)
  })

  it('quem não pode editar não grava nada', () => {
    const antes = ficha()
    expect(alteracaoPermitida(antes, antes, jogador)).toBe(false)
  })
})

describe('ficha e campanha', () => {
  const jogadorNaCamp: Usuario = { uid: 'jogador', permitido: true, mestreDe: [], jogadorDe: ['camp1'] }

  it('a ficha só entra numa campanha de que o dono participa', () => {
    const antes = ficha({ ownerId: 'jogador', campaignId: null })
    expect(alteracaoPermitida(antes, { ...antes, campaignId: 'camp1' }, jogadorNaCamp)).toBe(true)
    expect(alteracaoPermitida(antes, { ...antes, campaignId: 'camp2' }, jogadorNaCamp)).toBe(false)
    expect(alteracaoPermitida(antes, { ...antes, campaignId: 'camp1' }, { ...jogador })).toBe(false)
    // O mestre pode pôr as próprias fichas (NPCs) na campanha dele.
    const doMestre = ficha({ ownerId: 'mestre', campaignId: null })
    expect(alteracaoPermitida(doMestre, { ...doMestre, campaignId: 'camp1' }, mestre)).toBe(true)
  })

  it('sair da campanha ou manter a mesma é sempre permitido', () => {
    const antes = ficha({ ownerId: 'jogador', campaignId: 'camp9' })
    expect(campanhaDaFichaValida(antes, { ...antes, campaignId: null }, jogador)).toBe(true)
    expect(campanhaDaFichaValida(antes, antes, jogador)).toBe(true)
  })

  it('criar ficha já numa campanha só se participar dela', () => {
    expect(podeCriar(ficha({ ownerId: 'jogador', campaignId: 'camp1' }), jogadorNaCamp)).toBe(true)
    expect(podeCriar(ficha({ ownerId: 'jogador', campaignId: 'camp1' }), jogador)).toBe(false)
  })
})

describe('campanhas', () => {
  const camp: MetaCampanha = { gmUid: 'mestre', members: ['jogador'] }

  it('o log é do mestre e dos jogadores; as secretas, só do mestre', () => {
    expect(podeUsarLog(camp, mestre)).toBe(true)
    expect(podeUsarLog(camp, jogador)).toBe(true)
    expect(podeUsarLog(camp, dono)).toBe(false)
    expect(podeUsarLog(camp, { ...jogador, permitido: false })).toBe(false)
    expect(podeUsarSecretas(camp, mestre)).toBe(true)
    expect(podeUsarSecretas(camp, jogador)).toBe(false)
  })

  it('entrar exige o código certo e não estar na campanha', () => {
    const codigo = 'a'.repeat(20)
    expect(podeEntrar(camp, dono, codigo, codigo)).toBe(true)
    expect(podeEntrar(camp, dono, 'errado-errado-errado', codigo)).toBe(false)
    expect(podeEntrar(camp, jogador, codigo, codigo)).toBe(false)
    expect(podeEntrar(camp, mestre, codigo, codigo)).toBe(false)
    expect(podeEntrar(camp, deFora, codigo, codigo)).toBe(false)
  })

  it('sair: a própria pessoa; tirar alguém: o mestre', () => {
    expect(podeRetirar(camp, jogador, 'jogador')).toBe(true)
    expect(podeRetirar(camp, mestre, 'jogador')).toBe(true)
    expect(podeRetirar(camp, dono, 'jogador')).toBe(false)
    expect(podeRetirar(camp, mestre, 'dono')).toBe(false)
  })
})
