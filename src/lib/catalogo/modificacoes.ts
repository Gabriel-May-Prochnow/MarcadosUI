// Catálogo de modificações de armas, munições, proteções e acessórios, e das maldições
// de itens (livro básico v1.3 e Sobrevivendo ao Horror).
// Só dados de regra: nome, alvo, elemento, aumento de categoria, números fixos, restrições
// e a página do livro. O resumo é uma etiqueta mecânica curta, não o texto do livro.

import type { ModificacaoCatalogo } from './tipos'
import { MODIFICACOES_ARQUIVOS } from './modificacoes-arquivos'

type Entrada = Omit<ModificacaoCatalogo, 'id' | 'tipo' | 'categoria'>

function slug(nome: string) {
  return nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Modificação: aumenta a categoria em I. */
const mod = (e: Entrada): ModificacaoCatalogo => ({
  id: `${e.alvo}-${slug(e.nome)}`,
  tipo: 'modificacao',
  categoria: 1,
  ...e,
})

/** Maldição: a primeira do item aumenta a categoria em II, as seguintes em I. */
const maldicao = (e: Entrada): ModificacaoCatalogo => ({
  id: `${e.alvo}-${slug(e.nome)}`,
  tipo: 'maldicao',
  categoria: 2,
  ...e,
})

const CAC_DISPARO = 'Corpo a corpo e de disparo'
const FOGO = 'Armas de fogo'
const BALAS = 'Balas curtas e longas'

const MODIFICACOES_LIVROS: ModificacaoCatalogo[] = [
  // ---------- Armas (livro básico, p. 60) ----------
  mod({ nome: 'Alongada', alvo: 'arma', restricao: FOGO, efeitos: { ataque: 2 }, resumo: '+2 em testes de ataque', fonte: ['base', 60] }),
  mod({ nome: 'Calibre Grosso', alvo: 'arma', restricao: FOGO, resumo: '+1 dado de dano do mesmo tipo; munição própria', fonte: ['base', 60] }),
  mod({ nome: 'Certeira', alvo: 'arma', restricao: CAC_DISPARO, efeitos: { ataque: 2 }, resumo: '+2 em testes de ataque', fonte: ['base', 60] }),
  mod({ nome: 'Compensador', alvo: 'arma', restricao: 'Armas automáticas', resumo: 'Anula a penalidade de rajadas', fonte: ['base', 60] }),
  mod({ nome: 'Cruel', alvo: 'arma', restricao: CAC_DISPARO, efeitos: { dano: 2 }, resumo: '+2 em rolagens de dano', fonte: ['base', 60] }),
  mod({ nome: 'Discreta', alvo: 'arma', efeitos: { espacos: -1 }, resumo: '+5 para ocultar; espaço –1', fonte: ['base', 60] }),
  mod({ nome: 'Ferrolho Automático', alvo: 'arma', restricao: FOGO, resumo: 'A arma se torna automática', fonte: ['base', 60] }),
  mod({ nome: 'Mira Laser', alvo: 'arma', restricao: FOGO, efeitos: { margem: 2 }, resumo: '+2 na margem de ameaça', fonte: ['base', 60] }),
  mod({ nome: 'Mira Telescópica', alvo: 'arma', restricao: FOGO, resumo: 'Alcance +1 categoria; Ataque Furtivo a distância', fonte: ['base', 60] }),
  mod({ nome: 'Perigosa', alvo: 'arma', restricao: CAC_DISPARO, efeitos: { margem: 2 }, resumo: '+2 na margem de ameaça', fonte: ['base', 60] }),
  mod({ nome: 'Silenciador', alvo: 'arma', restricao: FOGO, resumo: 'Reduz a penalidade em Furtividade após atacar', fonte: ['base', 60] }),
  mod({ nome: 'Tática', alvo: 'arma', resumo: 'Sacar é ação livre', fonte: ['base', 60] }),
  mod({ nome: 'Visão de Calor', alvo: 'arma', restricao: FOGO, resumo: 'Ignora camuflagem', fonte: ['base', 60] }),
  // Sobrevivendo ao Horror, p. 38 (regra opcional de contagem de munição).
  mod({ nome: 'Carregador Rápido', alvo: 'arma', restricao: 'Armas de fogo, bestas e balestras', regraOpcional: true, resumo: 'Recarga como ação livre', fonte: ['sah', 38] }),

  // ---------- Munições (livro básico, p. 60) ----------
  mod({ nome: 'Dum Dum', alvo: 'municao', restricao: BALAS, efeitos: { multiplicador: 1 }, resumo: '+1 no multiplicador de crítico', fonte: ['base', 60] }),
  mod({ nome: 'Explosiva', alvo: 'municao', restricao: BALAS, efeitos: { danoExtra: '2d6' }, resumo: '+2d6 de dano', fonte: ['base', 60] }),

  // ---------- Proteções (livro básico, p. 62) ----------
  mod({ nome: 'Antibombas', alvo: 'protecao', restricao: 'Proteções pesadas', resumo: '+5 em resistência contra efeitos de área', fonte: ['base', 62] }),
  mod({ nome: 'Blindada', alvo: 'protecao', restricao: 'Proteções pesadas', efeitos: { rd: 5, espacos: 1 }, resumo: 'RD 5; espaço +1', fonte: ['base', 62] }),
  mod({ nome: 'Discreta', alvo: 'protecao', restricao: 'Proteções leves', efeitos: { espacos: -1 }, incompativel: ['protecao-reforcada'], resumo: '+5 para ocultar; espaço –1', fonte: ['base', 62] }),
  mod({ nome: 'Reforçada', alvo: 'protecao', efeitos: { defesa: 2, espacos: 1 }, incompativel: ['protecao-discreta'], resumo: 'Defesa +2; espaço +1', fonte: ['base', 62] }),

  // ---------- Acessórios (livro básico, p. 64; Sobrevivendo ao Horror) ----------
  mod({ nome: 'Aprimorado', alvo: 'acessorio', resumo: 'Um bônus em perícia vira +5', fonte: ['base', 64] }),
  mod({ nome: 'Discreto', alvo: 'acessorio', efeitos: { espacos: -1 }, resumo: '+5 para ocultar; espaço –1', fonte: ['base', 64] }),
  mod({ nome: 'Função Adicional', alvo: 'acessorio', resumo: '+2 em outra perícia', fonte: ['base', 64] }),
  mod({ nome: 'Instrumental', alvo: 'acessorio', resumo: 'Funciona como um kit de perícia', fonte: ['base', 64] }),
  mod({ nome: 'Bateria Potente', alvo: 'acessorio', restricao: 'Objetos elétricos', resumo: 'Dobra a bateria (taser: dano 1d8, DT +5)', fonte: ['sah', 39] }),
  // O livro não diz o aumento de categoria: vale a regra geral das modificações (+I, conferido em 17/12/2026).
  mod({ nome: 'Lente de Revelação', alvo: 'acessorio', restricao: 'Câmera de aura paranormal', paranormal: true, efeitos: { custoPE: 1 }, resumo: 'Vê seres invisíveis e incorpóreos; 1 PE: revela uma criatura', fonte: ['sah', 45] }),

  // ---------- Maldições para armas (livro básico, p. 145-146) ----------
  maldicao({ nome: 'Antielemento', alvo: 'arma', elemento: 'Conhecimento', efeitos: { custoPE: 2, danoExtra: '4d8', condicional: true, dadosPE: '4d8' }, resumo: '2 PE: +4d8 contra criatura de um elemento', fonte: ['base', 145] }),
  maldicao({ nome: 'Ritualística', alvo: 'arma', elemento: 'Conhecimento', efeitos: { custoPE: 1, custoVariavel: true }, resumo: 'Guarda um ritual (paga o custo) e o solta no acerto', fonte: ['base', 145] }),
  maldicao({ nome: 'Senciente', alvo: 'arma', elemento: 'Conhecimento', efeitos: { custoPE: 2, custoManter: 1 }, resumo: '2 PE: a arma flutua e ataca sozinha; 1 PE por turno mantém', fonte: ['base', 146] }),
  maldicao({ nome: 'Empuxo', alvo: 'arma', elemento: 'Energia', restricao: 'Armas corpo a corpo', resumo: 'Arremessável, +1 dado ao arremessar e volta', fonte: ['base', 146] }),
  maldicao({ nome: 'Energética', alvo: 'arma', elemento: 'Energia', efeitos: { custoPE: 2 }, resumo: '2 PE: +5 no ataque, ignora RD, dano de Energia', fonte: ['base', 146] }),
  maldicao({ nome: 'Vibrante', alvo: 'arma', elemento: 'Energia', resumo: 'Concede Ataque Extra (ou –1 PE no custo)', fonte: ['base', 146] }),
  maldicao({ nome: 'Consumidora', alvo: 'arma', elemento: 'Morte', efeitos: { custoPE: 2 }, resumo: 'Alvo lento; 2 PE: imóvel por 1 rodada', fonte: ['base', 146] }),
  maldicao({ nome: 'Erosiva', alvo: 'arma', elemento: 'Morte', efeitos: { danoExtra: '1d8', tipoDano: 'Morte', custoPE: 2, dadosPE: '2d4' }, resumo: '+1d8 de Morte; 2 PE: 2d4 por 2 rodadas', fonte: ['base', 146] }),
  maldicao({ nome: 'Repulsora', alvo: 'arma', elemento: 'Morte', efeitos: { defesa: 2, custoPE: 2 }, resumo: 'Defesa +2; 2 PE no bloqueio: +5', fonte: ['base', 146] }),
  maldicao({ nome: 'Lancinante', alvo: 'arma', elemento: 'Sangue', efeitos: { danoExtra: '1d8', tipoDano: 'Sangue', multiplicaNoCritico: true }, resumo: '+1d8 de Sangue, multiplicado no crítico', fonte: ['base', 146] }),
  maldicao({ nome: 'Predadora', alvo: 'arma', elemento: 'Sangue', resumo: 'Margem de ameaça dobra; ignora camuflagem leve', fonte: ['base', 146] }),
  maldicao({ nome: 'Sanguinária', alvo: 'arma', elemento: 'Sangue', resumo: 'Causa sangramento; crítico dá 2d10 PV temp.', fonte: ['base', 146] }),

  // ---------- Maldições para proteções (livro básico, p. 146-147) ----------
  maldicao({ nome: 'Abascanta', alvo: 'protecao', elemento: 'Conhecimento', efeitos: { custoPE: 1, custoVariavel: true }, resumo: '+5 resistindo a rituais; reflete pagando o custo deles', fonte: ['base', 146] }),
  maldicao({ nome: 'Profética', alvo: 'protecao', elemento: 'Conhecimento', efeitos: { resistencia: 10, custoPE: 2 }, resumo: 'Resist. Conhecimento 10; 2 PE: rerrola resistência', fonte: ['base', 146] }),
  maldicao({ nome: 'Sombria', alvo: 'protecao', elemento: 'Conhecimento', efeitos: { custoPE: 1 }, resumo: '+5 em Furtividade, sem pen. de carga; 1 PE: roupa comum', fonte: ['base', 147] }),
  maldicao({ nome: 'Cinética', alvo: 'protecao', elemento: 'Energia', efeitos: { defesa: 2 }, resumo: 'Defesa +2; RD 2 (leve/escudo) ou 5 (pesada)', fonte: ['base', 147] }),
  maldicao({ nome: 'Lépida', alvo: 'protecao', elemento: 'Energia', efeitos: { custoPE: 2 }, resumo: '+10 em Atletismo, +3m; 2 PE: escala e ignora terreno', fonte: ['base', 147] }),
  maldicao({ nome: 'Voltaica', alvo: 'protecao', elemento: 'Energia', efeitos: { resistencia: 10, custoPE: 2, dadosPE: '2d6' }, resumo: 'Resist. Energia 10; 2 PE: 2d6 em adjacentes', fonte: ['base', 147] }),
  maldicao({ nome: 'Letárgica', alvo: 'protecao', elemento: 'Morte', efeitos: { defesa: 2 }, resumo: 'Defesa +2; chance de ignorar crítico', fonte: ['base', 147] }),
  maldicao({ nome: 'Repulsiva', alvo: 'protecao', elemento: 'Morte', efeitos: { resistencia: 10, custoPE: 2, dadosPE: '2d8' }, resumo: 'Resist. Morte 10; 2 PE: 2d8 em quem ataca', fonte: ['base', 147] }),
  maldicao({ nome: 'Regenerativa', alvo: 'protecao', elemento: 'Sangue', efeitos: { resistencia: 10, custoPE: 1, dadosPE: '1d12', curaPE: true }, resumo: 'Resist. Sangue 10; 1 PE: cura 1d12 PV', fonte: ['base', 147] }),
  maldicao({ nome: 'Sádica', alvo: 'protecao', elemento: 'Sangue', resumo: '+1 em ataque e dano a cada 10 de dano sofrido', fonte: ['base', 147] }),

  // ---------- Maldições para acessórios: utensílios e vestimentas (livro básico, p. 147) ----------
  maldicao({ nome: 'Carisma', alvo: 'acessorio', elemento: 'Conhecimento', efeitos: { atributo: ['PRE', 1] }, resumo: '+1 em Presença (sem PE extra)', fonte: ['base', 147] }),
  maldicao({ nome: 'Conjuração', alvo: 'acessorio', elemento: 'Conhecimento', resumo: 'Contém um ritual de 1º círculo', fonte: ['base', 147] }),
  maldicao({ nome: 'Escudo Mental', alvo: 'acessorio', elemento: 'Conhecimento', efeitos: { resistencia: 10 }, resumo: 'Resistência mental 10', fonte: ['base', 147] }),
  maldicao({ nome: 'Reflexão', alvo: 'acessorio', elemento: 'Conhecimento', efeitos: { custoPE: 1, custoVariavel: true }, resumo: 'Reflete rituais pagando o custo deles', fonte: ['base', 147] }),
  maldicao({ nome: 'Sagacidade', alvo: 'acessorio', elemento: 'Conhecimento', efeitos: { atributo: ['INT', 1] }, resumo: '+1 em Intelecto (sem perícias extras)', fonte: ['base', 147] }),
  maldicao({ nome: 'Defesa', alvo: 'acessorio', elemento: 'Energia', efeitos: { defesa: 5 }, resumo: 'Defesa +5', fonte: ['base', 147] }),
  maldicao({ nome: 'Destreza', alvo: 'acessorio', elemento: 'Energia', efeitos: { atributo: ['AGI', 1] }, resumo: '+1 em Agilidade', fonte: ['base', 147] }),
  maldicao({ nome: 'Potência', alvo: 'acessorio', elemento: 'Energia', efeitos: { dt: 1 }, resumo: '+1 na DT de habilidades, poderes e rituais', fonte: ['base', 147] }),
  maldicao({ nome: 'Esforço Adicional', alvo: 'acessorio', elemento: 'Morte', efeitos: { pe: 5 }, resumo: '+5 PE após um dia de uso', fonte: ['base', 147] }),
  maldicao({ nome: 'Disposição', alvo: 'acessorio', elemento: 'Sangue', efeitos: { atributo: ['VIG', 1] }, resumo: '+1 em Vigor', fonte: ['base', 147] }),
  maldicao({ nome: 'Pujança', alvo: 'acessorio', elemento: 'Sangue', efeitos: { atributo: ['FOR', 1] }, resumo: '+1 em Força', fonte: ['base', 147] }),
  maldicao({ nome: 'Vitalidade', alvo: 'acessorio', elemento: 'Sangue', efeitos: { pv: 15 }, resumo: '+15 PV após um dia de uso', fonte: ['base', 147] }),
  maldicao({ nome: 'Proteção Elemental', alvo: 'acessorio', elemento: 'Varia', efeitos: { resistencia: 10 }, resumo: 'Resistência 10 contra um elemento', fonte: ['base', 147] }),
]

/** Modificações e maldições dos livros e dos Arquivos Secretos. */
export const MODIFICACOES: ModificacaoCatalogo[] = [...MODIFICACOES_LIVROS, ...MODIFICACOES_ARQUIVOS]
