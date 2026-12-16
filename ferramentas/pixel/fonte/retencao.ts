// Quais backups guardar: os dos últimos N dias e o primeiro de cada um dos últimos M meses.

export const PADRAO_ARQUIVO = /^marcados-(\d{4})-(\d{2})-(\d{2})\.tar\.gz\.age$/

export function nomeDoBackup(data: string): string {
  return `marcados-${data}.tar.gz.age`
}

/** Data (AAAA-MM-DD) no fuso de São Paulo, que é o do grupo (o Termux pode estar em UTC). */
export function dataLocal(agora = new Date(), fuso = 'America/Sao_Paulo'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora)
}

function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

export interface Retencao {
  diarios: number
  mensais: number
}

/** Nomes que podem ser apagados. O backup mais novo nunca é apagado; nomes fora do padrão são ignorados. */
export function escolherParaApagar(nomes: string[], hoje: string, { diarios, mensais }: Retencao): string[] {
  const backups = nomes
    .map((nome) => ({ nome, m: nome.match(PADRAO_ARQUIVO) }))
    .filter((b): b is { nome: string; m: RegExpMatchArray } => b.m !== null)
    .map(({ nome, m }) => ({ nome, data: `${m[1]}-${m[2]}-${m[3]}`, mes: `${m[1]}-${m[2]}` }))
    .sort((a, b) => a.data.localeCompare(b.data))
  if (backups.length === 0) return []

  const guardar = new Set<string>([backups[backups.length - 1].nome])
  for (const b of backups) if (diasEntre(b.data, hoje) < diarios) guardar.add(b.nome)

  const [ano, mes] = hoje.split('-').map(Number)
  const mesesGuardados = new Set<string>()
  for (let i = 0; i < mensais; i++) {
    const d = new Date(Date.UTC(ano, mes - 1 - i, 1))
    mesesGuardados.add(d.toISOString().slice(0, 7))
  }
  const primeiroDoMes = new Map<string, string>()
  for (const b of backups) if (!primeiroDoMes.has(b.mes)) primeiroDoMes.set(b.mes, b.nome)
  for (const [m, nome] of primeiroDoMes) if (mesesGuardados.has(m)) guardar.add(nome)

  return backups.filter((b) => !guardar.has(b.nome)).map((b) => b.nome)
}
