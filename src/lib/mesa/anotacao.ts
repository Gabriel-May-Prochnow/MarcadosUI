// O texto dos pinos: tópicos com "- " e ligações com [[Título de outro pino]]. Puro, testado no Vitest.

export type Pedaco = { texto: string; pino?: string }
export interface Linha {
  topico: boolean
  pedacos: Pedaco[]
}

const igual = new Intl.Collator('pt-BR', { sensitivity: 'base' })

export function lerAnotacao(texto: string, pinos: { id: string; titulo: string }[]): Linha[] {
  return texto.split('\n').map((l) => {
    const topico = /^\s*[-*•](\s|$)/.test(l)
    const pedacos = (topico ? l.replace(/^\s*[-*•]\s*/, '') : l).split(/\[\[([^[\]]+)\]\]/).map((parte, i): Pedaco => {
      const pino = i % 2 ? pinos.find((p) => igual.compare(p.titulo.trim(), parte.trim()) === 0) : undefined
      return { texto: parte, ...(pino ? { pino: pino.id } : {}) }
    })
    return { topico, pedacos: pedacos.filter((p) => p.texto) }
  })
}
