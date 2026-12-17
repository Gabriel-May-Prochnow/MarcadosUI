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
  // ---------- Arquivos Secretos #4 ----------
  { id: 'as04-backup', nome: 'Backup', elemento: 'Energia', circulo: 2, execucao: 'Padrão', alcance: 'Curto', alvo: 'veja texto', duracao: '24 horas', custoExtra: [2, 5], fonte: ['as04', 68] },
  // ---------- Arquivos Secretos #6 ----------
  { id: 'as06-hesitacao-forcada', nome: 'Hesitação Forçada', elemento: 'Conhecimento', circulo: 1, execucao: 'Padrão', alcance: 'Curto', alvo: '1 pessoa', duracao: 'sustentada', resistencia: 'Vontade parcial', custoExtra: [2, 5], fonte: ['as06', 72] },
  // ---------- Arquivos Secretos #7 ----------
  { id: 'as07-vampirismo', nome: 'Vampirismo', elemento: 'Sangue', circulo: 2, execucao: 'Completa', alcance: 'Toque', alvo: '1 pessoa', duracao: '1 dia', custoExtra: [7, 12], fonte: ['as07', 76] },
  // ---------- Arquivos Secretos #2 ----------
  // Mapa Sanguíneo só tem forma discente.
  { id: 'as02-mapa-sanguineo', nome: 'Mapa Sanguíneo', elemento: 'Sangue', circulo: 2, execucao: 'Padrão', alcance: 'Toque', alvo: '1 superfície', duracao: 'cena', resistencia: 'Vontade evita', custoExtra: [3, 0], fonte: ['as02', 65] },
  { id: 'as02-capturar-momento', nome: 'Capturar Momento', elemento: 'Morte', circulo: 2, execucao: 'Padrão', alcance: 'Médio', alvo: 'esfera de 18m de raio', duracao: 'permanente até dissipado', custoExtra: [3, 7], fonte: ['as02', 66] },
  { id: 'as02-labirinto-mental', nome: 'Labirinto Mental', elemento: 'Conhecimento', circulo: 2, execucao: 'Padrão', alcance: 'Médio', alvo: '1 pessoa', duracao: '1d4 rodadas', resistencia: 'Vontade evita', custoExtra: [3, 7], fonte: ['as02', 66] },
  { id: 'as02-rajada-caotica', nome: 'Rajada Caótica', elemento: 'Energia', circulo: 2, execucao: 'Padrão', alcance: 'Médio', alvo: '1 ser', duracao: 'instantânea', resistencia: 'Reflexos reduz à metade', custoExtra: [3, 7], fonte: ['as02', 67] },
]
