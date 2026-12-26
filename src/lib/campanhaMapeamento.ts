// Campanhas: partes puras (sem Firebase), testadas no Vitest.
//   - código e link de convite;
//   - rolagem ↔ documento do log compartilhado (`campanhas/{id}/rolagens` e `secretas`);
//   - junção das rolagens públicas e secretas na ordem do log.

import { LIMITE_LOG } from './acesso'
import type { DadoRolado, Rolagem } from './armazenamento'
import type { FocoFoto } from './foto'
import { ehTema, type Tema } from './temas'

/** Campanha como fica no Firestore (`campanhas/{id}`), com o id. */
export interface Campanha {
  id: string
  name: string
  gmUid: string
  gmName: string
  members: string[]
  createdAt: string
  /** Tema da campanha, escolhido pelo mestre ('' = o do site de cada um). */
  theme: Tema | ''
  /** Imagem da campanha (data URL), ou ''. */
  photo: string
  photoFocus: FocoFoto | null
  /** O mestre exige o teste de Ocultismo ao conjurar em todas as fichas da campanha. */
  ritualTest: boolean
}

/** Maior imagem que cabe na campanha, em caracteres do data URL (as regras conferem). */
export const LIMITE_IMAGEM_CAMPANHA = 300_000

/** Documento do Firestore → campanha. As antigas não têm tema nem imagem. */
export function documentoParaCampanha(id: string, d: Partial<Omit<Campanha, 'id'>>): Campanha {
  const f = d.photoFocus
  const focoValido = !!f && [f.x, f.y, f.zoom].every(Number.isFinite)
  return {
    id,
    name: d.name ?? '',
    gmUid: d.gmUid ?? '',
    gmName: d.gmName ?? '',
    members: d.members ?? [],
    createdAt: d.createdAt ?? '',
    theme: ehTema(d.theme) ? d.theme : '',
    // Só imagem embutida: um endereço de fora mostraria a quem abre a campanha uma página de terceiros.
    photo: typeof d.photo === 'string' && d.photo.startsWith('data:image/') ? d.photo : '',
    photoFocus: focoValido ? { x: f.x, y: f.y, zoom: f.zoom } : null,
    ritualTest: d.ritualTest === true,
  }
}

/** Entrada de um jogador (`campanhas/{id}/membros/{uid}`). */
export interface Membro {
  uid: string
  name: string
  joinedAt: string
}

/** Rolagem como fica no Firestore. Os nomes dos campos são conferidos pelas regras (`rolagemValida`). */
export interface DocumentoRolagem {
  uid: string
  playerName: string
  sheetId: string
  characterName: string
  createdAt: string
  kind: Rolagem['kind']
  label: string
  detail: string
  dice: DadoRolado[]
  modifier: number
  total: number
  attack: number | null
  damage: number | null
  critical: boolean
}

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'

/** Código aleatório do convite (24 caracteres; as regras exigem pelo menos 16). */
export function gerarCodigo(tamanho = 24, aleatorio: (n: number) => Uint8Array = aleatorioSeguro): string {
  const bytes = aleatorio(tamanho)
  let s = ''
  for (const b of bytes) s += ALFABETO[b % ALFABETO.length]
  return s
}

function aleatorioSeguro(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n))
}

/** Link que o mestre manda aos jogadores. `base` = endereço do site sem o `#`. */
export function linkConvite(base: string, campanhaId: string, codigo: string): string {
  return `${base.replace(/#.*$/, '')}#/convite/${encodeURIComponent(campanhaId)}/${encodeURIComponent(codigo)}`
}

const cortar = (s: string, max: number) => (s.length > max ? s.slice(0, max) : s)
const numero = (n: number) => (Number.isFinite(n) ? n : 0)
const numeroOuNulo = (n: number | null) => (n === null || !Number.isFinite(n) ? null : n)

/** Rolagem da ficha → documento do log, dentro dos limites das regras. */
export function rolagemParaDocumento(r: Rolagem, uid: string, playerName: string): DocumentoRolagem {
  return {
    uid,
    playerName: cortar(playerName, 120),
    sheetId: cortar(r.sheetId, 100),
    characterName: cortar(r.characterName, 200),
    createdAt: cortar(r.createdAt, 40),
    kind: r.kind,
    label: cortar(r.label, 200),
    detail: cortar(r.detail, 2000),
    dice: r.dice.slice(0, 200).map((d) => ({ value: d.value, sides: d.sides, kept: d.kept })),
    modifier: numero(r.modifier),
    total: numero(r.total),
    attack: numeroOuNulo(r.attack),
    damage: numeroOuNulo(r.damage),
    critical: r.critical,
  }
}

/** Documento do log → rolagem para mostrar. */
export function documentoParaRolagem(id: string, d: DocumentoRolagem, secreta: boolean): Rolagem {
  return {
    id,
    uid: d.uid,
    playerName: d.playerName,
    secret: secreta,
    sheetId: d.sheetId,
    characterName: d.characterName,
    createdAt: d.createdAt,
    kind: d.kind,
    label: d.label,
    detail: d.detail,
    dice: d.dice ?? [],
    modifier: d.modifier,
    total: d.total,
    attack: d.attack,
    damage: d.damage,
    critical: d.critical,
  }
}

/** Junta as rolagens públicas e as secretas em ordem de data (mais antiga primeiro), como o log mostra. */
export function juntarLog(publicas: Rolagem[], secretas: Rolagem[], limite = LIMITE_LOG): Rolagem[] {
  const todas = [...publicas.slice(-limite), ...secretas.slice(-limite)]
  return todas.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))
}
