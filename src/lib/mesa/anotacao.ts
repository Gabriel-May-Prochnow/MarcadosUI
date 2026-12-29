// O texto dos pinos e das notas: tópicos com "- ", ligações com [[Título de outro pino]] e testes prontos. Puro, testado no Vitest.

import { separarTestes, type TestePreparado } from './testesPreparados'

export type Pedaco = { texto: string; pino?: string; teste?: TestePreparado }
export interface Linha {
  topico: boolean
  pedacos: Pedaco[]
}

const igual = new Intl.Collator('pt-BR', { sensitivity: 'base' })

export function lerAnotacao(texto: string, pinos: { id: string; titulo: string }[]): Linha[] {
  return texto.split('\n').map((l) => {
    const topico = /^\s*[-*•](\s|$)/.test(l)
    const pedacos = separarTestes(topico ? l.replace(/^\s*[-*•]\s*/, '') : l).flatMap((trecho): Pedaco[] =>
      trecho.teste
        ? [trecho]
        : trecho.texto.split(/\[\[([^[\]]+)\]\]/).map((parte, i) => {
            const pino = i % 2 ? pinos.find((p) => igual.compare(p.titulo.trim(), parte.trim()) === 0) : undefined
            return { texto: parte, ...(pino ? { pino: pino.id } : {}) }
          }),
    )
    return { topico, pedacos: pedacos.filter((p) => p.texto) }
  })
}
