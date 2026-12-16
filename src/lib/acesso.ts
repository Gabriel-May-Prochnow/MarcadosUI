// Regras de acesso às fichas na nuvem, em TypeScript puro.
// Espelham `firestore.rules` (que é quem de fato protege os dados): a interface usa estas funções
// para saber se mostra a ficha como somente leitura, e os testes conferem os casos.

/** Máximo de fichas de que cada pessoa pode ser dona na conta online (igual a `limiteFichas()` nas regras). */
export const LIMITE_FICHAS = 5

/** O que as regras enxergam de uma ficha (campos de primeiro nível do documento). */
export interface MetaFicha {
  ownerId: string | null
  campaignId: string | null
  private: boolean
  gmCanEdit: boolean
  anyoneCanEdit: boolean
}

/** Quem está pedindo acesso. `uid` null = sem login; `mestreDe` = ids das campanhas em que é mestre. */
export interface Usuario {
  uid: string | null
  permitido: boolean
  mestreDe: readonly string[]
}

export function ehDono(ficha: MetaFicha, u: Usuario): boolean {
  return !!u.uid && ficha.ownerId === u.uid
}

export function ehMestreDaFicha(ficha: MetaFicha, u: Usuario): boolean {
  return !!u.uid && !!ficha.campaignId && u.mestreDe.includes(ficha.campaignId)
}

/** Ver: o dono, o mestre da campanha da ficha, ou qualquer pessoa do grupo se a ficha não for privada. */
export function podeVer(ficha: MetaFicha, u: Usuario): boolean {
  if (!u.uid || !u.permitido) return false
  return ehDono(ficha, u) || ehMestreDaFicha(ficha, u) || !ficha.private
}

/** Editar: o dono; o mestre se `gmCanEdit`; qualquer pessoa do grupo se `anyoneCanEdit` e a ficha não for privada. */
export function podeEditar(ficha: MetaFicha, u: Usuario): boolean {
  if (!podeVer(ficha, u)) return false
  if (ehDono(ficha, u)) return true
  if (ehMestreDaFicha(ficha, u) && ficha.gmCanEdit) return true
  return ficha.anyoneCanEdit && !ficha.private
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
  if (podeAdministrar(antes, u)) return depois.ownerId === antes.ownerId
  if (!podeEditar(antes, u)) return false
  return (
    depois.ownerId === antes.ownerId &&
    depois.campaignId === antes.campaignId &&
    depois.private === antes.private &&
    depois.gmCanEdit === antes.gmCanEdit &&
    depois.anyoneCanEdit === antes.anyoneCanEdit
  )
}

/** Criar: logado, permitido e dono da ficha nova. */
export function podeCriar(ficha: MetaFicha, u: Usuario): boolean {
  return !!u.uid && u.permitido && ficha.ownerId === u.uid
}
