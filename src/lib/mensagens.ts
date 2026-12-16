// Traduz erros técnicos (Firebase, rede) em mensagens que qualquer pessoa entende.

export function mensagemAmigavel(e: unknown): string {
  const codigo = (e as { code?: string } | null)?.code ?? ''
  const nome = (e as { name?: string } | null)?.name ?? ''
  if (nome === 'ErroLimiteFichas' || nome === 'ErroLimiteCampanhas') return (e as Error).message
  switch (codigo) {
    case 'permission-denied':
      return 'Você não tem permissão para fazer isso.'
    case 'unavailable':
    case 'auth/network-request-failed':
      return 'Sem conexão com a internet. Confira a conexão e tente de novo.'
    case 'resource-exhausted':
      return 'O site atingiu o limite de uso gratuito de hoje. Tente de novo amanhã.'
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela de login. Permita janelas deste site e tente de novo.'
    case 'auth/unauthorized-domain':
      return 'Este endereço do site ainda não foi liberado para login.'
  }
  if (e instanceof Error) return e.message
  return String(e)
}
