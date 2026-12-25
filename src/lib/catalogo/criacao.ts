// Dados de regra da criação de personagem: perícias das origens e o que cada classe recebe.
// Só números e nomes; conferidos no livro básico v1.2 (p. 14 a 35 e 52).

import type { Atributo, ClasseCalculo } from '../regras'

/**
 * Perícias treinadas de cada origem do livro básico (tabela 1.1, p. 19).
 * Origem fora desta lista: o jogador escolhe as duas (Amnésico, pelo livro; as dos
 * suplementos, porque as perícias delas ainda não foram conferidas).
 */
export const PERICIAS_ORIGEM: Record<string, [string, string]> = {
  Acadêmico: ['ciencias', 'investigacao'],
  'Agente de Saúde': ['intuicao', 'medicina'],
  Artista: ['artes', 'enganacao'],
  Atleta: ['acrobacia', 'atletismo'],
  Chef: ['fortitude', 'profissao'],
  Criminoso: ['crime', 'furtividade'],
  'Cultista Arrependido': ['ocultismo', 'religiao'],
  Desgarrado: ['fortitude', 'sobrevivencia'],
  Engenheiro: ['profissao', 'tecnologia'],
  Executivo: ['diplomacia', 'profissao'],
  Investigador: ['investigacao', 'percepcao'],
  Lutador: ['luta', 'reflexos'],
  Magnata: ['diplomacia', 'pilotagem'],
  Mercenário: ['iniciativa', 'intimidacao'],
  Militar: ['pontaria', 'tatica'],
  Operário: ['fortitude', 'profissao'],
  Policial: ['percepcao', 'pontaria'],
  Religioso: ['religiao', 'vontade'],
  'Servidor Público': ['intuicao', 'vontade'],
  'Teórico da Conspiração': ['investigacao', 'ocultismo'],
  'T.I.': ['investigacao', 'tecnologia'],
  'Trabalhador Rural': ['adestramento', 'sobrevivencia'],
  Trambiqueiro: ['crime', 'enganacao'],
  Universitário: ['atualidades', 'investigacao'],
  Vítima: ['reflexos', 'vontade'],
}

export interface CriacaoDaClasse {
  /** Papel no grupo, em palavras nossas. */
  resumo: string
  /** Perícias que a classe sempre dá. */
  fixas: string[]
  /** Pares em que se escolhe uma. */
  opcoes: [string, string][]
  /** Perícias à escolha, fora o Intelecto (null = não conferido: sem limite). */
  livres: number | null
  /** Perícias que sobem de grau em NEX 35% e 70%, fora o Intelecto (null = sem limite). */
  grau: number | null
  proficiencias: string
  /** Habilidades recebidas sem escolha: id do catálogo e NEX. */
  habilidades: [id: string, nex: number][]
  /** 'cota' = 3 de 1º círculo e mais um por NEX; 'livre' = quantos quiser; null = não aprende pela classe. */
  rituais: 'cota' | 'livre' | null
  /** Distribuição sugerida (9 no total: 5 iniciais + 4 pontos). */
  atributos: Record<Atributo, number>
  /** Perícias sugeridas, da mais para a menos importante. */
  pericias: string[]
}

/** Em que NEX vêm os poderes, os aumentos de atributo e os graus de treinamento (tabelas 1.3 a 1.5). */
export const NEX_PODER = [15, 30, 45, 60, 75, 90]
export const NEX_ATRIBUTO = [20, 50, 80, 95]
export const NEX_VERSATILIDADE = 50
export const NEX_TRILHA = 10

export const CRIACAO_CLASSES: Record<ClasseCalculo, CriacaoDaClasse> = {
  Combatente: {
    resumo: 'Fica na linha de frente. Aguenta mais dano e luta melhor, com armas brancas ou de fogo.',
    fixas: [],
    opcoes: [['luta', 'pontaria'], ['fortitude', 'reflexos']],
    livres: 1,
    grau: 2,
    proficiencias: 'Armas simples, armas táticas e proteções leves',
    habilidades: [['combatente-ataque-especial', 5]],
    rituais: null,
    atributos: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 },
    pericias: ['iniciativa', 'atletismo', 'percepcao', 'tatica', 'vontade', 'reflexos', 'fortitude', 'intimidacao', 'acrobacia', 'furtividade'],
  },
  Especialista: {
    resumo: 'Resolve problemas de todo tipo. É a classe com mais perícias, boa para investigar.',
    fixas: [],
    opcoes: [],
    livres: 7,
    grau: 5,
    proficiencias: 'Armas simples e proteções leves',
    habilidades: [['especialista-ecletico', 5], ['especialista-perito', 5], ['especialista-engenhosidade', 40]],
    rituais: null,
    atributos: { AGI: 2, FOR: 1, INT: 3, PRE: 2, VIG: 1 },
    pericias: ['investigacao', 'percepcao', 'tecnologia', 'medicina', 'furtividade', 'crime', 'diplomacia', 'pontaria', 'vontade', 'reflexos', 'intuicao', 'ciencias', 'enganacao', 'iniciativa', 'fortitude', 'atualidades'],
  },
  Ocultista: {
    resumo: 'Conhece o Outro Lado e usa rituais. Tem mais Sanidade e PE, mas é o mais frágil.',
    fixas: ['ocultismo', 'vontade'],
    opcoes: [],
    livres: 3,
    grau: 3,
    proficiencias: 'Armas simples',
    habilidades: [['ocultista-escolhido-pelo-outro-lado', 5]],
    rituais: 'cota',
    atributos: { AGI: 1, FOR: 1, INT: 2, PRE: 3, VIG: 2 },
    pericias: ['investigacao', 'percepcao', 'fortitude', 'reflexos', 'religiao', 'intuicao', 'ciencias', 'diplomacia', 'iniciativa', 'medicina'],
  },
  // Homebrews 1.1 (não oficiais): o que não foi conferido no material fica sem limite.
  Arcano: {
    resumo: 'Mistura combate com o paranormal.',
    fixas: [],
    opcoes: [],
    livres: null,
    grau: null,
    proficiencias: '',
    habilidades: [['hb-arcano-ataque-especial', 5], ['hb-arcano-marcado-pelo-outro-lado', 5]],
    rituais: 'livre',
    atributos: { AGI: 2, FOR: 2, INT: 1, PRE: 2, VIG: 2 },
    pericias: ['luta', 'ocultismo', 'vontade', 'fortitude', 'iniciativa'],
  },
  Holista: {
    resumo: 'Mistura perícias e estudo com o paranormal.',
    fixas: [],
    opcoes: [],
    livres: null,
    grau: null,
    proficiencias: '',
    habilidades: [['hb-holista-estudo-individual', 5], ['hb-holista-marcado-pelo-outro-lado', 5]],
    rituais: 'livre',
    atributos: { AGI: 2, FOR: 1, INT: 2, PRE: 2, VIG: 2 },
    pericias: ['ocultismo', 'investigacao', 'vontade', 'percepcao', 'furtividade'],
  },
}
