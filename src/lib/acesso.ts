// Regras de acesso às fichas na nuvem, em TypeScript puro.
// Espelham `firestore.rules` (que é quem de fato protege os dados): a interface usa estas funções
// para saber se mostra a ficha como somente leitura, e os testes conferem os casos.

/** Máximo de fichas de que cada pessoa pode ser dona na conta online (igual a `limiteFichas()` nas regras). */
export const LIMITE_FICHAS = 5

/** Máximo de campanhas que cada pessoa pode mestrar (igual a `limiteCampanhas()` nas regras). */
export const LIMITE_CAMPANHAS = 3

/** Quantas rolagens o log da campanha guarda (as mais antigas são apagadas pelo mestre). */
export const LIMITE_LOG = 30

/** O que as regras enxergam de uma ficha (campos de primeiro nível do documento). */
export interface MetaFicha {
  ownerId: string | null
  campaignId: string | null
  private: boolean
  gmCanEdit: boolean
  anyoneCanEdit: boolean
}

/**
 * Quem está pedindo acesso. `uid` null = sem login; `mestreDe` = ids das campanhas em que é mestre;
 * `jogadorDe` = ids das campanhas em que entrou como jogador.
 */
export interface Usuario {
  uid: string | null
  permitido: boolean
  mestreDe: readonly string[]
  jogadorDe?: readonly string[]
}

/** O que as regras enxergam de uma campanha. */
export interface MetaCampanha {
  gmUid: string
  members: readonly string[]
}

export function ehDono(ficha: MetaFicha, u: Usuario): boolean {
  return !!u.uid && ficha.ownerId === u.uid
}

export function ehMestreDaFicha(ficha: MetaFicha, u: Usuario): boolean {
  return !!u.uid && !!ficha.campaignId && u.mestreDe.includes(ficha.campaignId)
}

/**
 * Ver: só o dono e o mestre da campanha da ficha (Escudo). `private` e `anyoneCanEdit` ficam no
 * documento por compatibilidade, mas não dão acesso a ninguém.
 */
export function podeVer(ficha: MetaFicha, u: Usuario): boolean {
  if (!u.uid || !u.permitido) return false
  return ehDono(ficha, u) || ehMestreDaFicha(ficha, u)
}

/** Editar: o dono; o mestre da campanha da ficha se `gmCanEdit`. */
export function podeEditar(ficha: MetaFicha, u: Usuario): boolean {
  if (!podeVer(ficha, u)) return false
  if (ehDono(ficha, u)) return true
  return ehMestreDaFicha(ficha, u) && ficha.gmCanEdit
}

/** Só o dono muda compartilhamento, campanha, dono, e apaga a ficha. */
export function podeAdministrar(ficha: MetaFicha, u: Usuario): boolean {
  return !!u.permitido && ehDono(ficha, u)
}

/**
 * Uma gravação de quem não é dono não pode mexer nos campos de controle.
 * (As regras do Firestore fazem a mesma conferência com `diff().affectedKeys()`.)
 */
export function alteracaoPermitida(antes: MetaFicha, depois: MetaFicha, u: Usuario): boolean {
  if (podeAdministrar(antes, u)) return depois.ownerId === antes.ownerId && campanhaDaFichaValida(antes, depois, u)
  if (podeDesligar(antes, u) && depois.campaignId === null) return mesmosControles({ ...antes, campaignId: null }, depois)
  if (!podeEditar(antes, u)) return false
  return mesmosControles(antes, depois)
}

function mesmosControles(antes: MetaFicha, depois: MetaFicha): boolean {
  return (
    depois.ownerId === antes.ownerId &&
    depois.campaignId === antes.campaignId &&
    depois.private === antes.private &&
    depois.gmCanEdit === antes.gmCanEdit &&
    depois.anyoneCanEdit === antes.anyoneCanEdit
  )
}

/** O mestre só pode desligar a ficha da campanha dele, sem mudar mais nada. */
export function podeDesligar(ficha: MetaFicha, u: Usuario): boolean {
  return u.permitido && ehMestreDaFicha(ficha, u)
}

/** Criar: logado, permitido e dono da ficha nova. */
export function podeCriar(ficha: MetaFicha, u: Usuario): boolean {
  return !!u.uid && u.permitido && ficha.ownerId === u.uid && campanhaDaFichaValida(null, ficha, u)
}

/** Participa da campanha (como mestre ou jogador), pelo que o usuário sabe de si. */
export function participaDe(campaignId: string, u: Usuario): boolean {
  return u.mestreDe.includes(campaignId) || (u.jogadorDe ?? []).includes(campaignId)
}

/** A ficha só entra numa campanha de que o dono participa; sair dela ou não mudar é sempre permitido. */
export function campanhaDaFichaValida(antes: MetaFicha | null, depois: MetaFicha, u: Usuario): boolean {
  if (depois.campaignId === null) return true
  if (antes && antes.campaignId === depois.campaignId) return true
  return participaDe(depois.campaignId, u)
}

// ---------- Campanhas ----------

export function ehMestreDaCampanha(c: MetaCampanha, u: Usuario): boolean {
  return !!u.uid && u.permitido && c.gmUid === u.uid
}

export function ehJogadorDaCampanha(c: MetaCampanha, u: Usuario): boolean {
  return !!u.uid && u.permitido && c.members.includes(u.uid)
}

/** Ler o log e rolar nele: o mestre e os jogadores da campanha. */
export function podeUsarLog(c: MetaCampanha, u: Usuario): boolean {
  return ehMestreDaCampanha(c, u) || ehJogadorDaCampanha(c, u)
}

/** Rolagens secretas: só o mestre rola e vê. Apagar rolagens também é só com ele. */
export function podeUsarSecretas(c: MetaCampanha, u: Usuario): boolean {
  return ehMestreDaCampanha(c, u)
}

/** Entrar pelo convite: quem é do grupo, ainda não está na campanha, com o código certo. */
export function podeEntrar(c: MetaCampanha, u: Usuario, codigo: string, codigoCerto: string): boolean {
  return !!u.uid && u.permitido && !podeUsarLog(c, u) && codigo.length >= 16 && codigo === codigoCerto
}

/** Tirar alguém da campanha: a própria pessoa (sair) ou o mestre. */
export function podeRetirar(c: MetaCampanha, u: Usuario, uidRetirado: string): boolean {
  return c.members.includes(uidRetirado) && !!u.permitido && (u.uid === uidRetirado || ehMestreDaCampanha(c, u))
}

// ---------- Mesa virtual ----------

/** O mestre cria, abre, responde aos pedidos e apaga a mesa da campanha dele. */
export function podeMestrarMesa(c: MetaCampanha, u: Usuario): boolean {
  return ehMestreDaCampanha(c, u)
}

/** Pedir entrada não exige login: basta o link, e só na sessão que o mestre está com aberta. */
/** `conta`: a que a pessoa diz ser, se disser; tem de ser a que está aberta. */
export function podePedirEntrada(mesa: { aberta: string | null }, sessao: string, conta?: string, u?: Pick<Usuario, 'uid'>): boolean {
  return mesa.aberta !== null && mesa.aberta === sessao && (conta === undefined || (!!u?.uid && u.uid === conta))
}
