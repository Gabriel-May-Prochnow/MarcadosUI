// Passos de "Passar de nível" (usados também pela rota `#/nivel/:id/:passo`).

export const PASSOS_NIVEL = [
  { chave: 'nivel', nome: 'Nível' },
  { chave: 'atributos', nome: 'Atributos' },
  { chave: 'pericias', nome: 'Perícias' },
  { chave: 'poderes', nome: 'Poderes' },
  { chave: 'revisao', nome: 'Revisão' },
] as const
export type PassoNivel = (typeof PASSOS_NIVEL)[number]['chave']
export const ehPassoNivel = (v: unknown): v is PassoNivel => PASSOS_NIVEL.some((p) => p.chave === v)
