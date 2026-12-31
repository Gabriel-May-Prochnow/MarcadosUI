// Dados de regra da criação de personagem: perícias das origens e o que cada classe recebe.
// Só números e nomes; conferidos no livro básico v1.2 (p. 14 a 35 e 52) e, para Arcano e Holista,
// no PDF Homebrews 1.1 (p. 1 a 9).

import type { Atributo, ClasseCalculo } from '../regras'

/**
 * Perícias treinadas de cada origem: tabela 1.1 do livro básico (p. 19) e tabela 1.1 do
 * Sobrevivendo ao Horror 1.3 (p. 12), e as dos Arquivos Secretos. Fora desta lista, alguém escolhe: as duas no Amnésico
 * (o mestre), uma no Profetizado (`PERICIA_FIXA_ORIGEM`) e um par em `PARES_ORIGEM`.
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
  // Sobrevivendo ao Horror
  'Amigo dos Animais': ['adestramento', 'percepcao'],
  Astronauta: ['ciencias', 'fortitude'],
  'Chef do Outro Lado': ['ocultismo', 'profissao'],
  Colegial: ['atualidades', 'tecnologia'],
  Cosplayer: ['artes', 'vontade'],
  Diplomata: ['atualidades', 'diplomacia'],
  Explorador: ['fortitude', 'sobrevivencia'],
  Experimento: ['atletismo', 'fortitude'],
  'Fanático por Criaturas': ['investigacao', 'ocultismo'],
  Fotógrafo: ['artes', 'percepcao'],
  'Inventor Paranormal': ['profissao', 'vontade'],
  'Jovem Místico': ['ocultismo', 'religiao'],
  'Legista do Turno da Noite': ['ciencias', 'medicina'],
  Mateiro: ['percepcao', 'sobrevivencia'],
  Mergulhador: ['atletismo', 'fortitude'],
  Motorista: ['pilotagem', 'reflexos'],
  'Nerd Entusiasta': ['ciencias', 'tecnologia'],
  Psicólogo: ['intuicao', 'profissao'],
  'Repórter Investigativo': ['atualidades', 'investigacao'],
  // Arquivos Secretos 1, 4, 5, 6, 7, 9 e 11
  'Transtornado Arrependido': ['luta', 'ocultismo'],
  'Caçador de Recompensas': ['crime', 'investigacao'],
  'Influencer Paranormal': ['enganacao', 'tecnologia'],
  'Funcionário de Beira de Estrada': ['fortitude', 'intuicao'],
  Ufólogo: ['ciencias', 'ocultismo'],
  'Cientista Ex-Panacea': ['atualidades', 'ciencias'],
  'Cobaia Sobrevivente': ['fortitude', 'vontade'],
  'Segurança Ex-Panacea': ['luta', 'pontaria'],
  Exorcizado: ['fortitude', 'ocultismo'],
  'Sensitivo Rebelde': ['intuicao', 'vontade'],
  'Veterano de Conflito Armado': ['luta', 'pontaria'],
  'Gaudério Abutre': ['luta', 'pilotagem'],
}

/** Origens em que se escolhe um par de perícias. `quando`: do que o par depende. */
export const PARES_ORIGEM: Record<string, { pericias: [string, string]; quando?: string }[]> = {
  'Ferido por Ritual': [
    { pericias: ['ocultismo', 'fortitude'], quando: 'Ritual de Sangue' },
    { pericias: ['ocultismo', 'vontade'], quando: 'Ritual de Morte ou de Conhecimento' },
    { pericias: ['ocultismo', 'reflexos'], quando: 'Ritual de Energia' },
  ],
  'Treinado pela Hell Hunters': [{ pericias: ['luta', 'fortitude'] }, { pericias: ['pontaria', 'reflexos'] }],
}

/** Origem que dá uma perícia certa e deixa a outra à escolha do jogador. */
export const PERICIA_FIXA_ORIGEM: Record<string, string> = { Profetizado: 'vontade' }

export interface CriacaoDaClasse {
  /** Papel no grupo, em palavras nossas. */
  resumo: string
  /** Perícias que a classe sempre dá. */
  fixas: string[]
  /** Pares em que se escolhe uma. */
  opcoes: [string, string][]
  /** Perícias à escolha, fora o Intelecto. */
  livres: number
  /** Perícias que sobem de grau em NEX 35% e 70%, fora o Intelecto. */
  grau: number
  proficiencias: string
  /** Habilidades recebidas sem escolha: id do catálogo e NEX. */
  habilidades: [id: string, nex: number][]
  /**
   * 'ocultista' = 3 de 1º círculo e mais um a cada NEX; 'marcado' = 2 de 1º círculo no NEX 10%
   * e mais um a cada NEX par (Homebrews 1.1); null = não aprende pela classe.
   */
  rituais: 'ocultista' | 'marcado' | null
  /** Classe oficial de onde a Versatilidade também tira poderes e trilhas (Homebrews 1.1). */
  versatilidade?: ClasseCalculo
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
    rituais: 'ocultista',
    atributos: { AGI: 1, FOR: 1, INT: 2, PRE: 3, VIG: 2 },
    pericias: ['investigacao', 'percepcao', 'fortitude', 'reflexos', 'religiao', 'intuicao', 'ciencias', 'diplomacia', 'iniciativa', 'medicina'],
  },
  // Sobrevivendo ao Horror, p. 30 e 31.
  Sobrevivente: {
    resumo: 'Uma pessoa comum em meio ao terror. Bem mais fraca que as outras classes, de propósito: foge, se esconde e resiste.',
    fixas: [],
    opcoes: [],
    livres: 1,
    grau: 0,
    proficiencias: 'Armas simples',
    habilidades: [['sobrevivente-empenho', 5]],
    rituais: null,
    atributos: { AGI: 2, FOR: 1, INT: 2, PRE: 1, VIG: 2 },
    pericias: ['furtividade', 'percepcao', 'atletismo', 'vontade', 'fortitude', 'reflexos'],
  },
  // Homebrews 1.1 (não oficiais).
  Arcano: {
    resumo: 'Mistura combate com o paranormal.',
    fixas: ['ocultismo'],
    opcoes: [['luta', 'pontaria']],
    livres: 2,
    grau: 2,
    proficiencias: 'Armas simples, armas táticas e proteções leves',
    habilidades: [['hb-arcano-ataque-especial', 5], ['hb-arcano-marcado-pelo-outro-lado', 10]],
    rituais: 'marcado',
    versatilidade: 'Combatente',
    atributos: { AGI: 2, FOR: 2, INT: 1, PRE: 2, VIG: 2 },
    pericias: ['vontade', 'fortitude', 'iniciativa', 'reflexos', 'percepcao', 'atletismo', 'tatica', 'intimidacao'],
  },
  Holista: {
    resumo: 'Mistura perícias e estudo com o paranormal.',
    fixas: ['ocultismo'],
    opcoes: [],
    livres: 5,
    grau: 5,
    proficiencias: 'Armas simples e proteções leves',
    habilidades: [
      ['hb-holista-estudo-individual', 5],
      ['hb-holista-marcado-pelo-outro-lado', 10],
      ['hb-holista-expansao-de-repertorio', 25],
      ['hb-holista-estudo-ampliado', 40],
    ],
    rituais: 'marcado',
    versatilidade: 'Especialista',
    atributos: { AGI: 2, FOR: 1, INT: 2, PRE: 2, VIG: 2 },
    pericias: ['investigacao', 'percepcao', 'vontade', 'tecnologia', 'ciencias', 'furtividade', 'reflexos', 'medicina', 'intuicao', 'fortitude', 'enganacao', 'diplomacia'],
  },
}
