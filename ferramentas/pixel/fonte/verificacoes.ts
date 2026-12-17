// Relatório só de leitura: aponta problemas no banco sem corrigir nada.
// Recebe o instantâneo lido do Firestore (ver `pacote.ts`); as correções são feitas no site ou no PC.

import { LIMITE_FICHAS, LIMITE_LOG } from '../../../src/lib/acesso'
import { imagensReferenciadas } from '../../../src/lib/nuvemMapeamento'
import type { Instantaneo } from './pacote'

/**
 * O site lê só as LIMITE_LOG (30) rolagens mais recentes, e o mestre apaga as antigas quando está
 * com a campanha aberta. Entre uma sessão e outra o log pode passar um pouco disso sem problema;
 * só avisa quando o acúmulo sugere que a limpeza não está acontecendo.
 */
export const LOG_AVISO = LIMITE_LOG * 5

export interface Problemas {
  /** Imagens guardadas que nenhuma ficha usa (ocupam espaço à toa). */
  imagensOrfas: { agenteId: string; nome: string; hash: string }[]
  /** Imagens que a ficha usa mas não existem (a ficha abre sem a imagem). */
  imagensFaltando: { agenteId: string; nome: string; hash: string }[]
  fichasSemDono: { agenteId: string; nome: string; ownerId: string }[]
  fichasDeCampanhaApagada: { agenteId: string; nome: string; campaignId: string }[]
  /** Pessoas com LIMITE_FICHAS - 1 fichas ou mais. */
  pertoDoLimite: { uid: string; nome: string; fichas: number }[]
  logAcimaDoLimite: { campanhaId: string; nome: string; rolagens: number }[]
  /** Lista `usuarios/{uid}.fichas` diferente das fichas de que a pessoa é dona (afeta o limite de 5). */
  listasDivergentes: { uid: string; nome: string; naLista: number; donoDe: number }[]
  /** null quando o backup não pôde ler as contas de login (falta o papel de leitura do Authentication). */
  permitidosQueNuncaEntraram: string[] | null
}

export function verificar(inst: Instantaneo): Problemas {
  const p: Problemas = {
    imagensOrfas: [],
    imagensFaltando: [],
    fichasSemDono: [],
    fichasDeCampanhaApagada: [],
    pertoDoLimite: [],
    logAcimaDoLimite: [],
    listasDivergentes: [],
    permitidosQueNuncaEntraram: null,
  }
  const campanhas = new Set(inst.campanhas.map((c) => c.id))
  const contas = inst.contas ? new Map(inst.contas.map((c) => [c.uid, c])) : null
  const donoDe = new Map<string, string[]>()
  const nomePorUid = new Map<string, string>()
  if (contas) for (const c of contas.values()) if (c.nome) nomePorUid.set(c.uid, c.nome)

  for (const a of inst.agentes) {
    const doc = a.doc as Record<string, unknown>
    const nome = String(doc.name ?? '') || '(sem nome)'
    const ownerId = String(doc.ownerId ?? '')
    const campaignId = String(doc.campaignId ?? '')
    const usadas = imagensReferenciadas(String(doc.json ?? ''))
    for (const hash of Object.keys(a.imagens)) if (!usadas.has(hash)) p.imagensOrfas.push({ agenteId: a.id, nome, hash })
    for (const hash of usadas) if (!(hash in a.imagens)) p.imagensFaltando.push({ agenteId: a.id, nome, hash })
    if (!ownerId || (contas && !contas.has(ownerId))) p.fichasSemDono.push({ agenteId: a.id, nome, ownerId })
    if (campaignId && !campanhas.has(campaignId)) p.fichasDeCampanhaApagada.push({ agenteId: a.id, nome, campaignId })
    if (ownerId) {
      donoDe.set(ownerId, [...(donoDe.get(ownerId) ?? []), a.id])
      if (!nomePorUid.has(ownerId) && doc.ownerName) nomePorUid.set(ownerId, String(doc.ownerName))
    }
  }

  const uids = new Set([...donoDe.keys(), ...Object.keys(inst.usuarios)])
  for (const uid of uids) {
    const nome = nomePorUid.get(uid) ?? uid
    const dono = donoDe.get(uid) ?? []
    const lista = (inst.usuarios[uid] as { fichas?: unknown } | undefined)?.fichas
    const naLista = Array.isArray(lista) ? lista.map(String) : []
    const fichas = Math.max(dono.length, naLista.length)
    if (fichas >= LIMITE_FICHAS - 1) p.pertoDoLimite.push({ uid, nome, fichas })
    const iguais = naLista.length === dono.length && naLista.every((id) => dono.includes(id))
    if (!iguais) p.listasDivergentes.push({ uid, nome, naLista: naLista.length, donoDe: dono.length })
  }

  for (const c of inst.campanhas) {
    const total = Object.keys(c.rolagens).length + Object.keys(c.secretas ?? {}).length
    if (total > LOG_AVISO) p.logAcimaDoLimite.push({ campanhaId: c.id, nome: String((c.doc as { name?: unknown }).name ?? ''), rolagens: total })
  }

  if (inst.contas) {
    const emails = new Set(inst.contas.map((c) => c.email.toLowerCase()).filter(Boolean))
    p.permitidosQueNuncaEntraram = Object.keys(inst.permitidos)
      .map((e) => e.toLowerCase())
      .filter((e) => !emails.has(e))
      .sort()
  }
  return p
}

/** Só as contagens, sem nomes nem e-mails: é o que vai para o `ultimo-backup.json`, que fica aberto no Pixel. */
export function contarProblemas(p: Problemas): Record<keyof Problemas, number | null> {
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v === null ? null : v.length])) as Record<
    keyof Problemas,
    number | null
  >
}

/** Relatório legível (markdown), para o PC. Tem nomes e e-mails: não sai de `backup-cris/`. */
export function relatorioTexto(p: Problemas, data: string): string {
  const linhas = [`# Relatório do banco (backup de ${data})`, '', 'Só leitura: nada foi corrigido. As correções são feitas no site ou no console do Firebase.', '']
  const secao = (titulo: string, itens: string[] | null, vazio = 'Nada encontrado.') => {
    linhas.push(`## ${titulo}`, '')
    if (itens === null) linhas.push('Não verificado (o backup não tem acesso às contas de login).')
    else if (itens.length === 0) linhas.push(vazio)
    else for (const i of itens) linhas.push(`- ${i}`)
    linhas.push('')
  }
  secao('Imagens órfãs (guardadas, mas nenhuma ficha usa)', p.imagensOrfas.map((i) => `${i.nome} (${i.agenteId}): imagem ${i.hash}`))
  secao('Imagens faltando (a ficha usa, mas não existem)', p.imagensFaltando.map((i) => `${i.nome} (${i.agenteId}): imagem ${i.hash}`))
  secao('Fichas sem dono', p.fichasSemDono.map((f) => `${f.nome} (${f.agenteId})${f.ownerId ? `: dono ${f.ownerId} não tem conta` : ''}`))
  secao('Fichas de campanha apagada', p.fichasDeCampanhaApagada.map((f) => `${f.nome} (${f.agenteId}): campanha ${f.campaignId}`))
  secao(`Pessoas perto do limite de ${LIMITE_FICHAS} fichas`, p.pertoDoLimite.map((u) => `${u.nome}: ${u.fichas} de ${LIMITE_FICHAS}`))
  secao(`Log de campanha com mais de ${LOG_AVISO} rolagens guardadas (o site mostra as ${LIMITE_LOG} últimas)`, p.logAcimaDoLimite.map((c) => `${c.nome} (${c.campanhaId}): ${c.rolagens}`), 'Nada encontrado (o site do mestre apaga as mais antigas quando abre a campanha).')
  secao('Lista de fichas da pessoa diferente das fichas que ela tem', p.listasDivergentes.map((u) => `${u.nome}: ${u.naLista} na lista, dona de ${u.donoDe}`))
  secao('E-mails liberados que nunca entraram no site', p.permitidosQueNuncaEntraram)
  return linhas.join('\n')
}
