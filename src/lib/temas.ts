// Temas do site: um por elemento de Ordem Paranormal. As cores de cada um ficam em `src/temas.css`.
// O tema do site é do aparelho; o da ficha vai junto com ela (campo `theme` do agente).

export const CHAVES_TEMAS = ['sangue', 'morte', 'conhecimento', 'energia', 'medo'] as const
export type Tema = (typeof CHAVES_TEMAS)[number]

/** Elementos com que um agente pode ter afinidade (Medo não entra). */
export const ELEMENTOS_AFINIDADE = ['sangue', 'morte', 'conhecimento', 'energia'] as const
/** '' = ainda não escolheu; 'nenhuma' = escolheu ficar sem. */
export const VALORES_AFINIDADE = ['', 'nenhuma', ...ELEMENTOS_AFINIDADE] as const
export type Afinidade = (typeof VALORES_AFINIDADE)[number]
/** NEX em que a afinidade é escolhida. */
export const NEX_AFINIDADE = 50

/** Tema que acompanha a afinidade, ou null se não há elemento. */
export const temaDaAfinidade = (a: Afinidade): Tema | null => (a && a !== 'nenhuma' ? a : null)

export const TEMA_PADRAO: Tema = 'sangue'

export const TEMAS: { chave: Tema; nome: string; cores: string }[] = [
  { chave: 'sangue', nome: 'Sangue', cores: 'Vermelho e escuro' },
  { chave: 'morte', nome: 'Morte', cores: 'Preto e branco' },
  { chave: 'conhecimento', nome: 'Conhecimento', cores: 'Dourado e amarelo' },
  { chave: 'energia', nome: 'Energia', cores: 'Roxo, verde e ciano neon' },
  { chave: 'medo', nome: 'Medo', cores: 'Branco e azul, claro' },
]

export const ehTema = (v: unknown): v is Tema => CHAVES_TEMAS.includes(v as Tema)
export const nomeTema = (t: Tema) => TEMAS.find((x) => x.chave === t)!.nome

/** Primeiro elemento citado num texto livre ("Sangue 2", "ENERGIA"), ou null. */
export function elementoDe(texto: string): Tema | null {
  const t = texto.toLowerCase()
  const achados = CHAVES_TEMAS.filter((c) => new RegExp(`(^|[^\\p{L}])${c}($|[^\\p{L}])`, 'u').test(t))
  return achados.sort((a, b) => t.indexOf(a) - t.indexOf(b))[0] ?? null
}
