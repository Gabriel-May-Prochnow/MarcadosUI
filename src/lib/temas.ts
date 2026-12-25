// Temas do site: um por elemento de Ordem Paranormal. As cores de cada um ficam em `src/temas.css`.
// O tema do site é do aparelho; o da ficha vai junto com ela (campo `theme` do agente).

export const CHAVES_TEMAS = ['sangue', 'morte', 'conhecimento', 'energia', 'medo'] as const
export type Tema = (typeof CHAVES_TEMAS)[number]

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
