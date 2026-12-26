// Funções puras das descrições do catálogo (testadas em descricoesTexto.test.ts).

/** Tamanho máximo de uma descrição (igual ao das regras do Firestore). */
export const LIMITE_DESCRICAO = 20000

/** Começo do texto para a lista: as primeiras palavras até ~`max` caracteres, sem cortar palavra. */
export function trecho(texto: string, max = 160): { texto: string; cortado: boolean } {
  const limpo = texto.replace(/\s+/g, ' ').trim()
  if (limpo.length <= max) return { texto: limpo, cortado: false }
  const corte = limpo.lastIndexOf(' ', max)
  const inicio = limpo.slice(0, corte > max * 0.6 ? corte : max).replace(/[\s,;:.–-]+$/, '')
  return { texto: inicio + '…', cortado: true }
}

/** Id da descrição de uma perícia, guardada em `descricoes/pericias`. */
export const idPericia = (chave: string) => `pericia-${chave}`

/** Nome do uso no começo do parágrafo ("Furto (DT 20). ..."), para destacar. O primeiro parágrafo é a apresentação. */
export function separarTitulo(paragrafo: string, indice: number): { titulo: string; resto: string } {
  const m = indice > 0 && /^((?:• )?(?!(?:Você|Est[ae]|Os|As|Um|Uma|Se|Num|Numa) )\p{Lu}[^.:!?()]{1,40}(?: ?\([^)]{1,40}\))?\.) (.+)$/su.exec(paragrafo)
  return m ? { titulo: m[1], resto: m[2] } : { titulo: '', resto: paragrafo }
}

/** Parágrafos do texto completo (separados por linha em branco). */
export function paragrafos(texto: string): string[] {
  return texto
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
}
