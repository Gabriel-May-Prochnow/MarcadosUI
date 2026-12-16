import { describe, expect, it } from 'vitest'
import {
  alteracaoPermitida,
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
    expect(podeCriar(ficha({ ownerId: 'jogador' }), jogador)).toBe(true)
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
