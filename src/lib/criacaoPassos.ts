// Passos da criação de ficha (usados também pela rota `#/criar/:passo`).

export const PASSOS = [
  { chave: 'inicio', nome: 'Começo' },
  { chave: 'origem', nome: 'Origem' },
  { chave: 'classe', nome: 'Classe' },
  { chave: 'atributos', nome: 'Atributos' },
  { chave: 'pericias', nome: 'Perícias' },
  { chave: 'poderes', nome: 'Poderes' },
  { chave: 'equipamento', nome: 'Equipamento' },
  { chave: 'detalhes', nome: 'Detalhes' },
  { chave: 'revisao', nome: 'Revisão' },
] as const
export type Passo = (typeof PASSOS)[number]['chave']
export const ehPasso = (v: unknown): v is Passo => PASSOS.some((p) => p.chave === v)
