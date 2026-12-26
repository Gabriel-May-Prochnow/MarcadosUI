// Partes da ficha que viram abas: no computador, as cinco da coluna da direita; ao lado do mapa,
// também as perícias; no celular, todas, na barra de baixo.
export const ABAS_FICHA = [
  { chave: 'combate', nome: 'Combate', curto: 'Combate', icone: 'combate' },
  { chave: 'habilidades', nome: 'Habilidades', curto: 'Poderes', icone: 'habilidade' },
  { chave: 'rituais', nome: 'Rituais', curto: 'Rituais', icone: 'ritual' },
  { chave: 'inventario', nome: 'Inventário', curto: 'Itens', icone: 'inventario' },
  { chave: 'descricao', nome: 'Descrição', curto: 'Notas', icone: 'dossie' },
] as const
export const ABA_PERICIAS = { chave: 'pericias', nome: 'Perícias', curto: 'Perícias', icone: 'pericia' } as const
export const SECAO_AGENTE = { chave: 'agente', nome: 'Agente', curto: 'Agente', icone: 'agente' } as const

/** No celular, as partes sem Vida, Sanidade e Esforço no alto (pedido do usuário): Notas, e Agente, que já mostra as barras. */
export const SEM_RECURSOS: string[] = ['agente', 'descricao']

export type ChaveAba = (typeof ABAS_FICHA)[number]['chave'] | 'pericias'
/** Aba que a mesa pediu para abrir; um objeto novo a cada vez, para o mesmo pedido valer de novo. */
export interface PedidoAba {
  chave: ChaveAba
}
export type ChaveSecao = ChaveAba | 'agente'
