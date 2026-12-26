// Modificações dos pacotes mensais Arquivos Secretos (Jambô).
// Só dados de regra; o resumo é uma etiqueta mecânica curta, não o texto do livro.

import type { ModificacaoCatalogo } from './tipos'

/** Modificação comum: aumenta a categoria do item em I. */
const mod = (e: Omit<ModificacaoCatalogo, 'tipo' | 'categoria'>): ModificacaoCatalogo => ({ tipo: 'modificacao', categoria: 1, ...e })

/** Maldição: a primeira do item aumenta a categoria em II. */
const maldicao = (e: Omit<ModificacaoCatalogo, 'tipo' | 'categoria'>): ModificacaoCatalogo => ({ tipo: 'maldicao', categoria: 2, ...e })

export const MODIFICACOES_ARQUIVOS: ModificacaoCatalogo[] = [
  // ---------- Arquivos Secretos #9: modificações para drones (p. 47; estatísticas de drones complexos na p. 50) ----------
  mod({ id: 'as09-drone-genial', nome: 'Drone Genial', alvo: 'acessorio', restricao: 'Drone inteligente', resumo: 'Controle neural, 20 km, carga 10', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-guardiao', nome: 'Drone Guardião', alvo: 'acessorio', restricao: 'Drone protetor', efeitos: { custoPE: 2 }, resumo: 'Bônus +10 na Defesa; 2 PE: RD 5', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-observador', nome: 'Drone Observador', alvo: 'acessorio', restricao: 'Drone espião', efeitos: { custoPE: 1 }, resumo: 'Bônus de veterano; habilidade por 1 PE', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-versatil', nome: 'Drone Versátil', alvo: 'acessorio', restricao: 'Drone de combate tático', resumo: 'Ganha outro tipo de aliado drone', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-cirurgiao', nome: 'Drone Cirurgião', alvo: 'acessorio', restricao: 'Drone médico', efeitos: { custoPE: 4, dadosPE: '4d10' }, resumo: 'Bônus de veterano; 4 PE: cura 4d10', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-codificador', nome: 'Drone Codificador', alvo: 'acessorio', restricao: 'Drone hacker', efeitos: { custoPE: 2 }, resumo: 'Bônus de veterano; 2 PE: rerrola Tecnologia', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-eficiente', nome: 'Drone Eficiente', alvo: 'acessorio', restricao: 'Drone utilitário', efeitos: { custoPE: 1 }, resumo: 'Bônus de veterano; habilidade por 1 PE', fonte: ['as09', 47] }),
  mod({ id: 'as09-drone-fuzilador', nome: 'Drone Fuzilador', alvo: 'acessorio', restricao: 'Drone atirador', resumo: 'Bônus de veterano; dano extra 5d8', fonte: ['as09', 47] }),
  // ---------- Arquivos Secretos #4: modificações para granadas (p. 71) ----------
  mod({ id: 'as04-adesiva', nome: 'Adesiva', alvo: 'acessorio', restricao: 'Granadas', resumo: 'Gruda no alvo; acerto anula a resistência', fonte: ['as04', 71] }),
  mod({ id: 'as04-dupla', nome: 'Dupla', alvo: 'acessorio', restricao: 'Granadas', resumo: 'Soma o efeito de outra granada', fonte: ['as04', 71] }),
  mod({ id: 'as04-programada', nome: 'Programada', alvo: 'acessorio', restricao: 'Granadas', resumo: 'Explode após os turnos escolhidos', fonte: ['as04', 71] }),
  // ---------- Arquivos Secretos #6: modificações e maldições para medicamentos (p. 74-75) ----------
  mod({ id: 'as06-emulsificante-quimico', nome: 'Emulsificante Químico', alvo: 'acessorio', restricao: 'Medicamentos', resumo: 'Soma o efeito de outro medicamento', fonte: ['as06', 74] }),
  mod({ id: 'as06-potencializador-quimico', nome: 'Potencializador Químico', alvo: 'acessorio', restricao: 'Medicamentos', resumo: 'Melhora o efeito (+5, +2d8 PV ou 2x/cena)', fonte: ['as06', 74] }),
  maldicao({ id: 'as06-aceleracao-espiral', nome: 'Aceleração Espiral', alvo: 'acessorio', restricao: 'Medicamentos', elemento: 'Morte', efeitos: { custoPE: 3 }, resumo: '3 PE: uma ação padrão adicional', fonte: ['as06', 74] }),
  maldicao({ id: 'as06-esforco-espiral', nome: 'Esforço Espiral', alvo: 'acessorio', restricao: 'Medicamentos', elemento: 'Morte', resumo: 'Recupera 1d8+1 PE ao usar', fonte: ['as06', 74] }),
]
