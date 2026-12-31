// Efeitos que valem até o fim da cena e não vêm de uma habilidade da própria ficha: um item usado, a ajuda de um
// aliado, um efeito de medo (puro, testado). Ficam em `scene.effects` pela chave daqui; repetida = conta mais vezes.
// As habilidades de cena estão em `habilidadesAutomaticas.ts`.

import type { ArmaDoAtaque, Efeito } from './efeitoRolagem'
import type { Agente, Ataque } from './esquema'
import type { Numeros } from './habilidadesAutomaticas'
import { EFEITOS_DOS_DRONES } from './drones'
import { efeitoDoRitual } from './efeitosDeRitual'
import { efeitoEmprestado } from './emprestados'
import { EFEITOS_DO_MONSTRO } from './monstruoso'
import { PERICIAS } from './regras'

export interface EfeitoDeCena {
  nome: string
  resumo: string
  numeros?: (forca: number, agente: Agente) => Numeros
  /** `perto`: ataque corpo a corpo. */
  ataque?: (perto: boolean, forca: number, agente: Agente, no: { ataque: Ataque; arma: ArmaDoAtaque }) => Efeito | null
  /** Dado somado a todos os testes. `impar`: Vida perdida quando ele sai ímpar. */
  somaDado?: { dados: string; impar?: string }
  /** Dado para somar a um teste, um por vez; se sair o máximo, tira isto de Sanidade. */
  umDado?: { dados: string; tiraSanidade: number }
  /** Vale numa arma: a escolhida (id do ataque; '' = em todas as que servem) e a chave com outra. */
  naArma?: { escolhida: string; soPerto: boolean; com: (ataque: string) => string }
  /** Botão que tira só uma das vezes. */
  conta?: string
  /** Custa 1 PE no começo de cada turno. `preco`: dano a mais, que resistência não segura. */
  sustentada?: boolean
  preco?: { dados: string; tipo: string }
  /** Continua depois da cena. */
  dia?: boolean
  /** O que acontece quando a cena acaba. */
  aoFim?: { texto: string; /** Condição que entra. */ condicao?: string; /** Teste que evita. */ teste?: { pericia: string; dt: number } }
}

/** Perícias de Força, Agilidade e Vigor. */
const dasFisicas = (n: number) => Object.fromEntries(PERICIAS.filter((p) => ['FOR', 'AGI', 'VIG'].includes(p.atributo)).map((p) => [p.chave, n]))

const dePresenca = (n: number) => Object.fromEntries(PERICIAS.filter((p) => p.atributo === 'PRE').map((p) => [p.chave, n]))

export const EFEITOS_DE_CENA: Record<string, EfeitoDeCena> = {
  'item:rubra': { nome: 'Rubra', resumo: '+5 nos testes de Força, Agilidade e Vigor', numeros: () => ({ pericias: dasFisicas(5) }), aoFim: { texto: 'Rubra: sem outra dose, você perde 1d3 pontos de atributos físicos até dormir (1d6 para cada: 1 e 2 Força, 3 e 4 Agilidade, 5 e 6 Vigor)' } },
  'item:adrenalina': { nome: 'Aplicador de adrenalina', resumo: '+2 nos testes de Força, Agilidade e Vigor; some os 3 m de deslocamento à mão', numeros: () => ({ pericias: dasFisicas(2) }), aoFim: { texto: 'Adrenalina: fatigado por uma cena', condicao: 'fatigado' } },
  'item:perola': { nome: 'Pérola de Sangue', resumo: '+5 nos testes de Força, Agilidade e Vigor', numeros: () => ({ pericias: dasFisicas(5) }), aoFim: { texto: 'Pérola de Sangue: na falha, fatigado até o fim do dia; por 5 ou mais, morrendo', teste: { pericia: 'fortitude', dt: 20 } } },
  'item:larva': { nome: 'Larva da Fúria', resumo: '+4 no ataque e no dano corpo a corpo; nada que exija calma', ataque: (perto) => (perto ? { teste: 4, dano: 4 } : null) },
  'item:pe-de-coelho': { nome: 'Pé de Coelho', resumo: '+1d4 em todos os testes; ímpar tira 1d4 de Vida', somaDado: { dados: '1d4', impar: '1d4' } },
  'item:amolada': { nome: 'Arma amolada', resumo: '+1d4 de dano com armas de corte ou perfuração, corpo a corpo', ataque: (perto) => (perto ? { danoExtra: { dados: '1d4' } } : null) },
  'item:lodo': { nome: 'Injeção de Lodo', resumo: 'Ao chegar a 0 de Vida, fica com 1; vulnerável a dano balístico e de Energia' },
  'item:praga': { nome: "Dose d'A Praga", resumo: 'Arma de Sangue, Sangue de Ferro e Sangue Vivo: marque o que valer à mão', aoFim: { texto: "Dose d'A Praga: na falha, 2d4 de dano mental. A DT sobe 5 por dose no dia", teste: { pericia: 'fortitude', dt: 20 } } },
  'item:skate': { nome: 'Skate como escudo', resumo: '+5 na Defesa', numeros: () => ({ defesa: 5 }) },
  'item:sofisticado': { nome: 'Catalisador Sofisticado', resumo: 'Dados já usados nesta cena, de três' },
  'item:enxame': { nome: 'Enxame Fantasmagórico', resumo: 'Invisível; 1 de dano mental no começo de cada turno, que nada segura' },
  ...Object.fromEntries(['Sangue', 'Morte', 'Conhecimento', 'Energia'].map((e): [string, EfeitoDeCena] => [`prato:${e.toLowerCase()}`, { nome: `Prato de ${e}`, resumo: `Resistência a ${e} 10, se o prato deu certo. Vale até o fim da próxima cena`, numeros: () => ({ resiste: { [e]: 10 } }) }])),
  'estudo:fraqueza': { nome: 'Fraquezas estudadas', resumo: '+1 por pista contra o ser estudado, escolhido ao rolar. Tire no fim da missão', dia: true },
  // Da mesa: outra pessoa usou em você.
  'ajuda:ritmo': { nome: 'Ritmo Contagiante', resumo: '+5 na Defesa, e mais 1 a cada acerto crítico de quem ajuda', numeros: (forca) => ({ defesa: 4 + forca }) },
  'ajuda:discurso': { nome: 'Discurso Motivador', resumo: 'Dados a mais nos testes de perícia', numeros: (forca) => ({ dados: forca }) },
  'ajuda:resgate': { nome: 'Resgate', resumo: '+5 na Defesa, até o próximo turno de quem ajudou', numeros: () => ({ defesa: 5 }) },
  'ajuda:cobertura': { nome: 'Parede de Carne', resumo: '+5 na Defesa, enquanto estiver ao lado de quem protege', numeros: () => ({ defesa: 5 }) },
  'ajuda:confianca': { nome: 'Aura de Confiança', resumo: '+5 em Iniciativa e contra a presença perturbadora, perto de quem ajuda', numeros: () => ({ pericias: { iniciativa: 5 } }) },
  'ajuda:sincronia': { nome: 'Sincronia Paranormal', resumo: 'Dados a mais em Intelecto e Presença, nesta rodada: tire depois', numeros: (forca) => ({ dadosDe: Object.fromEntries(PERICIAS.filter((p) => ['INT', 'PRE'].includes(p.atributo)).map((p) => [p.chave, forca])) }) },
  // Efeitos de medo (Sobrevivendo ao Horror, p. 87).
  'medo:adrenalina': { nome: 'Adrenalina', resumo: '+5 no ataque e no dano', ataque: () => ({ teste: 5, dano: 5 }) },
  'medo:histeria': { nome: 'Histeria', resumo: '−1 dado em todos os testes', numeros: () => ({ dados: -1 }) },
  'medo:coragem': { nome: 'Encorajamento', resumo: '+1d20 num teste à escolha: role com um dado a mais e tire daqui' },
  'medo:ansiedade': { nome: 'Ansiedade', resumo: 'Falha no próximo teste: tire daqui depois dele' },
  'medo:desespero': { nome: 'Desespero', resumo: 'Falha em todo teste de Vontade' },
  'medo:alucinacao': { nome: 'Alucinação', resumo: 'Se o maior d20 do teste for ímpar, falha' },
  'medo:pavor': { nome: 'Pavor', resumo: 'Só foge da fonte do medo' },
  ...EFEITOS_DO_MONSTRO,
  ...EFEITOS_DOS_DRONES,
  'regra:barreira': { nome: 'Barreira do Oculto', resumo: '+2 na Defesa por PE, por 1 rodada', numeros: (forca) => ({ defesa: 2 * forca }) },
  'regra:pressao': { nome: 'Resistir à Pressão', resumo: '+2 em todas as perícias, só na rodada a mais da investigação', numeros: () => ({ pericias: Object.fromEntries(PERICIAS.map((p) => [p.chave, 2])) }) },
  'mestre:sangue': { nome: 'Grão-Mestre em Sangue', resumo: '+2d4 de dano de Sangue', ataque: () => ({ danoExtra: { dados: '2d4', tipo: 'Sangue' } }) },
  'mestre:conhecimento': { nome: 'Grão-Mestre em Conhecimento', resumo: '+2 em todas as perícias', numeros: () => ({ pericias: Object.fromEntries(PERICIAS.map((p) => [p.chave, 2])) }) },
  'acao:investida': { nome: 'Investida', resumo: '−5 na Defesa até o seu próximo turno: tire quando ele chegar', numeros: () => ({ defesa: -5 }) },
  'poder:sinestesia': { nome: 'Sinestesia Paranormal', resumo: 'Quatro perícias com o atributo trocado: escolha ao rolar' },
  // Usos de perícia (`usosDePericia.ts`).
  'uso:perigo': { nome: 'Analisar Perigo', resumo: 'Bônus nos testes e na Defesa, até o fim do seu próximo turno: tire daqui depois', numeros: (forca) => ({ defesa: forca, pericias: Object.fromEntries(PERICIAS.map((p) => [p.chave, forca])) }) },
  'uso:blindar': { nome: 'Blindar a mente', resumo: '+5 no próximo teste de Vontade: tire daqui depois dele', numeros: () => ({ pericias: { vontade: 5 } }) },
  'uso:impressionou': { nome: 'Impressionou', resumo: '+2 nos testes de Presença, só com quem você impressionou', numeros: () => ({ pericias: dePresenca(2) }) },
  'uso:decepcionou': { nome: 'Decepcionou', resumo: '−2 nos testes de Presença, só com quem viu', numeros: () => ({ pericias: dePresenca(-2) }) },
  'regra:espirito': { nome: 'Resguardar Espírito', resumo: '+2 em Vontade', numeros: () => ({ pericias: { vontade: 2 } }) },
}

/** O efeito da chave: da tabela daqui, de um ritual conjurado ou de algo emprestado. */
export const efeitoDaCena = (chave: string): EfeitoDeCena | undefined => EFEITOS_DE_CENA[chave] ?? efeitoDoRitual(chave) ?? efeitoEmprestado(chave) ?? undefined

/** Os efeitos em uso na ficha, com quantas vezes cada um conta. */
export function efeitosEmUso(agente: Agente): { chave: string; efeito: EfeitoDeCena; forca: number }[] {
  return [...new Set(agente.scene.effects)].flatMap((chave) => {
    const efeito = efeitoDaCena(chave)
    return efeito ? [{ chave, efeito, forca: agente.scene.effects.filter((x) => x === chave).length }] : []
  })
}
