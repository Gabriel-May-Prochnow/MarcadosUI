// O diário por sessão: cada dia de jogo abre com um título de data, posto sozinho na primeira anotação.
// É texto comum, que o mestre pode editar inteiro. Puro, testado no Vitest.

const TITULO = /^== (.+) ==$/

/** O dia do jogo: depois da meia-noite, até as 6h, ainda é a mesma sessão. */
export function diaDaSessao(agora: Date): string {
  return new Date(agora.getTime() - 6 * 3_600_000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** Acrescenta um trecho no fim, abrindo a sessão do dia se ela ainda não existe. */
export function acrescentar(diario: string, trecho: string, agora: Date): string {
  const dia = diaDaSessao(agora)
  const ultimo = diario.split('\n').findLast((l) => TITULO.test(l))
  return [diario.trimEnd(), ...(ultimo?.includes(dia) ? [] : [`== Sessão de ${dia} ==`]), trecho.trim()].filter(Boolean).join('\n\n')
}

/** As sessões, da mais antiga para a mais nova; o que veio antes do primeiro título fica sem um. */
export function porSessao(diario: string): { titulo: string; texto: string }[] {
  const partes = [{ titulo: '', texto: '' }]
  for (const l of diario.split('\n')) {
    const titulo = TITULO.exec(l)?.[1]
    if (titulo) partes.push({ titulo, texto: '' })
    else partes[partes.length - 1].texto += `${l}\n`
  }
  return partes.map((p) => ({ ...p, texto: p.texto.trim() })).filter((p) => p.titulo || p.texto)
}
