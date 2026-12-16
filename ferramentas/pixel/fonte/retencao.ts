// Quais backups guardar: todos os dos últimos N meses do calendário (decisão do usuário: 3).

export const PADRAO_ARQUIVO = /^marcados-(\d{4})-(\d{2})-(\d{2})\.tar\.gz\.age$/

export function nomeDoBackup(data: string): string {
  return `marcados-${data}.tar.gz.age`
}

/** Data (AAAA-MM-DD) no fuso de São Paulo, que é o do grupo (o Termux pode estar em UTC). */
export function dataLocal(agora = new Date(), fuso = 'America/Sao_Paulo'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora)
}

export interface Retencao {
  /** Quantos meses do calendário guardar, contando o atual (3 = este mês e os dois anteriores). */
  meses: number
}

/** Primeiro mês (AAAA-MM) que ainda fica guardado. */
export function primeiroMesGuardado(hoje: string, meses: number): string {
  const [ano, mes] = hoje.split('-').map(Number)
  return new Date(Date.UTC(ano, mes - meses, 1)).toISOString().slice(0, 7)
}

/**
 * Nomes que podem ser apagados: os backups de meses anteriores aos últimos `meses` meses do calendário.
 * Quando começa um mês novo, sai o mês mais antigo inteiro. O backup mais novo nunca é apagado;
 * nomes fora do padrão são ignorados.
 */
export function escolherParaApagar(nomes: string[], hoje: string, { meses }: Retencao): string[] {
  const backups = nomes
    .map((nome) => ({ nome, m: nome.match(PADRAO_ARQUIVO) }))
    .filter((b): b is { nome: string; m: RegExpMatchArray } => b.m !== null)
    .map(({ nome, m }) => ({ nome, mes: `${m[1]}-${m[2]}` }))
    .sort((a, b) => a.nome.localeCompare(b.nome))
  if (backups.length === 0) return []
  const corte = primeiroMesGuardado(hoje, Math.max(1, meses))
  const maisNovo = backups[backups.length - 1].nome
  return backups.filter((b) => b.mes < corte && b.nome !== maisNovo).map((b) => b.nome)
}
