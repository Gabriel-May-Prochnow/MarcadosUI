// Modificações dos pacotes mensais Arquivos Secretos (Jambô).
// Só dados de regra; o resumo é uma etiqueta mecânica curta, não o texto do livro.

import type { ModificacaoCatalogo } from './tipos'

/** Modificação comum: aumenta a categoria do item em I. */
const mod = (e: Omit<ModificacaoCatalogo, 'tipo' | 'categoria'>): ModificacaoCatalogo => ({ tipo: 'modificacao', categoria: 1, ...e })

export const MODIFICACOES_ARQUIVOS: ModificacaoCatalogo[] = [
  // ---------- Arquivos Secretos #9: modificações para drones (p. 47; estatísticas de drones complexos na p. 50) ----------
  mod({ id: 'as09-drone-genial', nome: 'Drone Genial', alvo: 'acessorio', restricao: 'Drone inteligente', resumo: 'Controle neural, 20 km, carga 10', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-guardiao', nome: 'Drone Guardião', alvo: 'acessorio', restricao: 'Drone protetor', efeitos: { custoPE: 2 }, resumo: 'Bônus +10 na Defesa; 2 PE: RD 5', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-observador', nome: 'Drone Observador', alvo: 'acessorio', restricao: 'Drone espião', resumo: 'Bônus de veterano; habilidade por 1 PE', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-versatil', nome: 'Drone Versátil', alvo: 'acessorio', restricao: 'Drone de combate tático', resumo: 'Ganha outro tipo de aliado drone', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-cirurgiao', nome: 'Drone Cirurgião', alvo: 'acessorio', restricao: 'Drone médico', efeitos: { custoPE: 4 }, resumo: 'Bônus de veterano; 4 PE: cura 4d10', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-codificador', nome: 'Drone Codificador', alvo: 'acessorio', restricao: 'Drone hacker', efeitos: { custoPE: 2 }, resumo: 'Bônus de veterano; 2 PE: rerrola Tecnologia', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-eficiente', nome: 'Drone Eficiente', alvo: 'acessorio', restricao: 'Drone utilitário', resumo: 'Bônus de veterano; habilidade por 1 PE', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-fuzilador', nome: 'Drone Fuzilador', alvo: 'acessorio', restricao: 'Drone atirador', resumo: 'Bônus de veterano; dano extra 5d8', fonte: ['as09', 47] }),
]
