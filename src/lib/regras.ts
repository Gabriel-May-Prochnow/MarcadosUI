// Regras e tabelas fixas do sistema (livro base de Ordem Paranormal).
// Só dados: nada aqui depende do estado da ficha.

/** Tamanho do nome de item, ataque, poder e ritual ao escrever: cabe em 3 linhas no celular. Nomes maiores já salvos não são cortados. */
export const LIMITE_NOME = 60

export const ATRIBUTOS = ['AGI', 'FOR', 'INT', 'PRE', 'VIG'] as const
export type Atributo = (typeof ATRIBUTOS)[number]

export const NOMES_ATRIBUTOS: Record<Atributo, string> = {
  AGI: 'Agilidade',
  FOR: 'Força',
  INT: 'Intelecto',
  PRE: 'Presença',
  VIG: 'Vigor',
}

export interface DefinicaoPericia {
  chave: string
  nome: string
  atributo: Atributo
  /** Sofre penalidade de carga. */
  carga?: boolean
  /** Só pode ser usada se treinada. */
  somenteTreinada?: boolean
}

export const PERICIAS: DefinicaoPericia[] = [
  { chave: 'acrobacia', nome: 'Acrobacia', atributo: 'AGI', carga: true },
  { chave: 'adestramento', nome: 'Adestramento', atributo: 'PRE', somenteTreinada: true },
  { chave: 'artes', nome: 'Artes', atributo: 'PRE', somenteTreinada: true },
  { chave: 'atletismo', nome: 'Atletismo', atributo: 'FOR' },
  { chave: 'atualidades', nome: 'Atualidades', atributo: 'INT' },
  { chave: 'ciencias', nome: 'Ciências', atributo: 'INT', somenteTreinada: true },
  { chave: 'crime', nome: 'Crime', atributo: 'AGI', carga: true, somenteTreinada: true },
  { chave: 'diplomacia', nome: 'Diplomacia', atributo: 'PRE' },
  { chave: 'enganacao', nome: 'Enganação', atributo: 'PRE' },
  { chave: 'fortitude', nome: 'Fortitude', atributo: 'VIG' },
  { chave: 'furtividade', nome: 'Furtividade', atributo: 'AGI', carga: true },
  { chave: 'iniciativa', nome: 'Iniciativa', atributo: 'AGI' },
  { chave: 'intimidacao', nome: 'Intimidação', atributo: 'PRE' },
  { chave: 'intuicao', nome: 'Intuição', atributo: 'PRE' },
  { chave: 'investigacao', nome: 'Investigação', atributo: 'INT' },
  { chave: 'luta', nome: 'Luta', atributo: 'FOR' },
  { chave: 'medicina', nome: 'Medicina', atributo: 'INT' },
  { chave: 'ocultismo', nome: 'Ocultismo', atributo: 'INT', somenteTreinada: true },
  { chave: 'percepcao', nome: 'Percepção', atributo: 'PRE' },
  { chave: 'pilotagem', nome: 'Pilotagem', atributo: 'AGI', somenteTreinada: true },
  { chave: 'pontaria', nome: 'Pontaria', atributo: 'AGI' },
  { chave: 'profissao', nome: 'Profissão', atributo: 'INT', somenteTreinada: true },
  { chave: 'reflexos', nome: 'Reflexos', atributo: 'AGI' },
  { chave: 'religiao', nome: 'Religião', atributo: 'PRE', somenteTreinada: true },
  { chave: 'sobrevivencia', nome: 'Sobrevivência', atributo: 'INT' },
  { chave: 'tatica', nome: 'Tática', atributo: 'INT', somenteTreinada: true },
  { chave: 'tecnologia', nome: 'Tecnologia', atributo: 'INT', somenteTreinada: true },
  { chave: 'vontade', nome: 'Vontade', atributo: 'PRE' },
]

export const CHAVES_PERICIAS = PERICIAS.map((p) => p.chave)

export function nomePericia(chave: string): string {
  return PERICIAS.find((p) => p.chave === chave)?.nome ?? chave
}

export const GRAUS_TREINO = [
  { valor: 0, nome: 'Destreinado' },
  { valor: 5, nome: 'Treinado' },
  { valor: 10, nome: 'Veterano' },
  { valor: 15, nome: 'Expert' },
] as const
export const VALORES_TREINO: number[] = GRAUS_TREINO.map((g) => g.valor)

/** NEX de 5% em 5% até 95%, mais 99%. */
export const OPCOES_NEX: number[] = [...Array.from({ length: 19 }, (_, i) => (i + 1) * 5), 99]

export const CLASSES = {
  Combatente: { pvInicial: 20, pvPorNex: 4, peInicial: 2, pePorNex: 2, sanInicial: 12, sanPorNex: 3, pdInicial: 6, pdPorNex: 3 },
  Especialista: { pvInicial: 16, pvPorNex: 3, peInicial: 3, pePorNex: 3, sanInicial: 16, sanPorNex: 4, pdInicial: 8, pdPorNex: 4 },
  Ocultista: { pvInicial: 12, pvPorNex: 2, peInicial: 4, pePorNex: 4, sanInicial: 20, sanPorNex: 5, pdInicial: 10, pdPorNex: 5 },
  // Sobrevivendo ao Horror, p. 31: sobe por estágio, não por NEX (`sobrevivente.ts`).
  Sobrevivente: { pvInicial: 8, pvPorNex: 0, peInicial: 2, pePorNex: 0, sanInicial: 8, sanPorNex: 0, pdInicial: 4, pdPorNex: 0 },
  // Homebrews 1.1 (material de fãs, não oficial). Não traz PD: segue a proporção das oficiais (metade da
  // Sanidade inicial e o mesmo por NEX).
  Arcano: { pvInicial: 17, pvPorNex: 4, peInicial: 3, pePorNex: 2, sanInicial: 16, sanPorNex: 4, pdInicial: 8, pdPorNex: 4 },
  Holista: { pvInicial: 14, pvPorNex: 3, peInicial: 3, pePorNex: 3, sanInicial: 18, sanPorNex: 4, pdInicial: 9, pdPorNex: 4 },
} as const
export const NOMES_CLASSES_OFICIAIS = ['Combatente', 'Especialista', 'Ocultista'] as const
/** Classes do Homebrews 1.1 (não oficiais): aparecem num grupo separado no seletor. */
export const NOMES_CLASSES_HOMEBREW = ['Arcano', 'Holista'] as const
export const NOMES_CLASSES = [...NOMES_CLASSES_OFICIAIS, ...NOMES_CLASSES_HOMEBREW, 'Sobrevivente'] as const
export type ClasseCalculo = (typeof NOMES_CLASSES)[number]

export const PATENTES = [
  'Mundano',
  'Recruta',
  'Operador',
  'Agente especial',
  'Oficial de operações',
  'Agente de elite',
] as const
export type Patente = (typeof PATENTES)[number]

/** Limite de itens por categoria (I, II, III, IV). "Mundano" não altera os limites. */
export const LIMITES_PATENTE: Partial<Record<Patente, [number, number, number, number]>> = {
  Recruta: [2, 0, 0, 0],
  Operador: [3, 1, 0, 0],
  'Agente especial': [3, 2, 1, 0],
  'Oficial de operações': [3, 3, 2, 1],
  'Agente de elite': [3, 3, 3, 2],
}

export const LIMITES_CREDITO = ['Baixo', 'Médio', 'Alto', 'Ilimitado'] as const

export const CATEGORIAS = ['0', 'I', 'II', 'III', 'IV'] as const

export const TIPOS_DANO = [
  'Balístico', 'Conhecimento', 'Corte', 'Eletricidade', 'Energia', 'Fogo', 'Frio',
  'Impacto', 'Medo', 'Mental', 'Morte', 'Perfuração', 'Sangue', 'Químico',
]

const FISICOS = ['Balístico', 'Corte', 'Impacto', 'Perfuração']
/** O que a vida temporária "só física" segura. Dano sem tipo conhecido costuma ser de arma: conta como físico. */
export const ehFisico = (tipo: string) => !tipo || FISICOS.includes(tipo)

export const ALCANCES_ATAQUE = ['-', 'Curto', 'Médio', 'Longo', 'Extremo', 'Ilimitado']

export const ELEMENTOS = ['Conhecimento', 'Energia', 'Medo', 'Morte', 'Sangue', 'Varia']
/** Elemento opressor de cada elemento (livro básico, p. 101-107): oprimido → opressor. */
export const ELEMENTO_OPRESSOR: Record<string, string> = {
  Conhecimento: 'Sangue',
  Sangue: 'Morte',
  Energia: 'Conhecimento',
  Morte: 'Energia',
}
/** Verdadeiro se um dos dois elementos é o opressor do outro. */
export function elementosOpressores(a: string, b: string): boolean {
  return ELEMENTO_OPRESSOR[a] === b || ELEMENTO_OPRESSOR[b] === a
}
export const EXECUCOES = ['Padrão', 'Movimento', 'Completa', 'Reação', 'Livre']
export const ALCANCES_RITUAL = ['Pessoal', 'Toque', 'Curto', 'Médio', 'Longo', 'Extremo', 'Ilimitado']
/** Custo base em PE por círculo do ritual. */
export const CUSTO_CIRCULO: Record<number, number> = { 1: 1, 2: 3, 3: 6, 4: 10 }

export const TIPOS_ITEM = [
  { chave: 'arma', nome: 'Arma' },
  { chave: 'municao', nome: 'Munição' },
  { chave: 'protecao', nome: 'Proteção' },
  { chave: 'geral', nome: 'Geral' },
  { chave: 'amaldicoado', nome: 'Item amaldiçoado' },
] as const
export const CHAVES_TIPOS_ITEM = ['arma', 'municao', 'protecao', 'geral', 'amaldicoado'] as const
export type TipoItem = (typeof CHAVES_TIPOS_ITEM)[number]

export const PROFICIENCIAS_ARMA = ['Simples', 'Táticas', 'Pesadas']
export const TIPOS_ARMA = ['Corpo a Corpo', 'Arremesso', 'Disparo', 'Arma de Fogo']
export const EMPUNHADURAS = ['Leve', 'Uma Mão', 'Duas Mãos']

/** Campos derivados que uma habilidade pode modificar automaticamente. */
export const ALVOS_AUTOMACAO = [
  { chave: 'pv.max', nome: 'PV máximo' },
  { chave: 'san.max', nome: 'SAN máxima' },
  { chave: 'pe.max', nome: 'PE máximo' },
  { chave: 'defesa', nome: 'Defesa' },
] as const
export const CHAVES_AUTOMACAO = ['pv.max', 'san.max', 'pe.max', 'defesa'] as const
export type AlvoAutomacao = (typeof CHAVES_AUTOMACAO)[number]
