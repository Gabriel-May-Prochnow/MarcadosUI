// Rituais dos pacotes mensais Arquivos Secretos (Jambô).
// Só dados de regra e a página: nenhuma descrição entra aqui.
// Rituais de dois elementos ficam como 'Varia' (a ficha escolhe um elemento só); o par fica no comentário.

import type { RitualCatalogo } from './tipos'

export const RITUAIS_ARQUIVOS: RitualCatalogo[] = [
  // ---------- Arquivos Secretos #1 ----------
  // Sangue e Conhecimento.
  { id: 'as01-passagem-de-conhecimento', nome: 'Passagem de Conhecimento', elemento: 'Varia', circulo: 2, execucao: 'Completa', alcance: 'Toque', alvo: '1 pessoa', duracao: 'cena', resistencia: 'Vontade evita', custoExtra: [3, 7], fonte: ['as01', 48] },
  // Sangue e Conhecimento. O livro diz execução de 1 dia; a ficha só conhece as execuções de combate.
  { id: 'as01-passagem-de-conhecimento-expandido', nome: 'Passagem de Conhecimento Expandido', elemento: 'Varia', circulo: 4, execucao: 'Completa', alcance: 'Curto', alvo: 'até 10 pessoas', duracao: 'permanente', fonte: ['as01', 50] },
]
