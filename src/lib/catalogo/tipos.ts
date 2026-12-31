// Tipos do catálogo de regras. Só dados: nomes, números e a página do livro.
// Nenhum texto descritivo dos livros entra no catálogo (o repositório é público).

import type { AlvoAutomacao, Atributo, TipoItem } from '../regras'

/** Livros cobertos pelo catálogo. Material não oficial (homebrew) fica marcado e desligado por padrão. */
export const LIVROS = [
  { chave: 'base', nome: 'Ordem Paranormal RPG', curto: 'Livro básico', sigla: 'OPRPG', oficial: true },
  { chave: 'sah', nome: 'Sobrevivendo ao Horror', curto: 'Sobrevivendo ao Horror', sigla: 'SaH', oficial: true },
  { chave: 'as01', nome: 'Arquivos Secretos #1', curto: 'Arquivos Secretos #1', sigla: 'AS1', oficial: true },
  { chave: 'as02', nome: 'Arquivos Secretos #2', curto: 'Arquivos Secretos #2', sigla: 'AS2', oficial: true },
  { chave: 'as03', nome: 'Arquivos Secretos #3', curto: 'Arquivos Secretos #3', sigla: 'AS3', oficial: true },
  { chave: 'as04', nome: 'Arquivos Secretos #4', curto: 'Arquivos Secretos #4', sigla: 'AS4', oficial: true },
  { chave: 'as05', nome: 'Arquivos Secretos #5', curto: 'Arquivos Secretos #5', sigla: 'AS5', oficial: true },
  { chave: 'as06', nome: 'Arquivos Secretos #6', curto: 'Arquivos Secretos #6', sigla: 'AS6', oficial: true },
  { chave: 'as07', nome: 'Arquivos Secretos #7', curto: 'Arquivos Secretos #7', sigla: 'AS7', oficial: true },
  { chave: 'as09', nome: 'Arquivos Secretos #9', curto: 'Arquivos Secretos #9', sigla: 'AS9', oficial: true },
  { chave: 'as11', nome: 'Arquivos Secretos #11', curto: 'Arquivos Secretos #11', sigla: 'AS11', oficial: true },
  { chave: 'homebrew', nome: 'Homebrews 1.1', curto: 'Homebrews 1.1 (não oficial)', sigla: 'HB', oficial: false },
] as const
export type ChaveLivro = (typeof LIVROS)[number]['chave']

/** Livro e página. */
export type Fonte = [livro: ChaveLivro, pagina: number]

export interface RitualCatalogo {
  id: string
  nome: string
  elemento: string
  circulo: 1 | 2 | 3 | 4
  execucao: string
  alcance: string
  alvo?: string
  area?: string
  efeito?: string
  duracao?: string
  resistencia?: string
  /** Dados de dano/cura por forma: normal, discente, verdadeiro ('' = sem rolagem). */
  formas?: [string, string, string]
  /** PE a mais das formas discente e verdadeiro (0 = forma inexistente). */
  custoExtra?: [number, number]
  /** Tipo do dano, igual em todas as formas ou de cada uma; "Corte + Sangue" = metade de cada. Sem ele, o do elemento; '' = não se sabe. */
  tipoDano?: string | [string, string, string]
  /** Os dados são de outra coisa que não a metade para quem passa no teste: a mesa não faz a conta sozinha. */
  testeEspecial?: boolean
  /** Formas em que o alvo não tem direito ao teste. */
  semTeste?: ('normal' | 'discente' | 'verdadeiro')[]
  fonte: Fonte
}

export interface ArmaCatalogo {
  dano: string
  danoSecundario?: string
  /** Margem de ameaça e multiplicador. */
  critico: [number, number]
  tipoDano: string
  alcance: string
  proficiencia: string
  tipoArma: string
  empunhadura: string
  /** Perícia do ataque e atributo do dano, quando não são os de sempre (Instrumento elétrico: Artes e Presença). */
  pericia?: string
  atributoDano?: Atributo
  municao?: string
  /** Dano paranormal que soma ao da arma (armas amaldiçoadas: "mais 1d12 de Sangue"). */
  danoAdicional?: { dano: string; tipoDano: string; multiplicaNoCritico?: boolean }
  /** Bônus próprio no teste de ataque. */
  bonusAtaque?: number
  /** Dados a mais ou a menos no teste de ataque (arma improvisada: −1). */
  dadosAtaque?: number
  /** Dano sorteado a cada ataque com 1dN (Arcabuz dos Moretti). */
  tabelaDano?: string[]
}

export interface ItemCatalogo {
  id: string
  nome: string
  tipo: TipoItem
  categoria: number
  espacos: number
  grupo: string
  elemento?: string
  /** Bônus na Defesa (proteções). */
  defesa?: number
  arma?: ArmaCatalogo
  /** Itens amaldiçoados: PE para usar. */
  custoPE?: number
  /** O custo cresce a cada uso: a ficha pergunta quanto. */
  custoVariavel?: boolean
  /** Dados do efeito pago com PE. */
  dadosPE?: string
  fonte: Fonte
}

export const TIPOS_PODER = ['classe', 'habilidade', 'trilha', 'origem', 'paranormal', 'geral'] as const
export type TipoPoder = (typeof TIPOS_PODER)[number]

export interface PoderCatalogo {
  id: string
  nome: string
  tipo: TipoPoder
  classe?: string
  trilha?: string
  /** NEX da habilidade de trilha. */
  nex?: number
  /** Estágio da habilidade de trilha do sobrevivente. */
  estagio?: number
  /** Origem que concede o poder. */
  origem?: string
  elemento?: string
  requisitos?: string
  /** Custo fixo, quando o poder tem um (ex.: "2 PE"). */
  custo?: string
  automacao?: { target: AlvoAutomacao; perNex?: number; flat?: number }[]
  fonte: Fonte
}

/** Onde a modificação ou maldição pode ser aplicada. */
export const ALVOS_MODIFICACAO = [
  { chave: 'arma', nome: 'Armas' },
  { chave: 'municao', nome: 'Munições' },
  { chave: 'protecao', nome: 'Proteções' },
  { chave: 'acessorio', nome: 'Acessórios' },
] as const
export type AlvoModificacao = (typeof ALVOS_MODIFICACAO)[number]['chave']

/** Números fixos de uma modificação ou maldição (ausente = não altera). */
export interface EfeitosModificacao {
  /** Bônus em testes de ataque. */
  ataque?: number
  /** Bônus fixo nas rolagens de dano. */
  dano?: number
  /** Dados de dano adicionais (ex.: "1d8"). */
  danoExtra?: string
  /** Tipo do dano adicional, quando diferente do da arma. */
  tipoDano?: string
  /** Os dados extras são multiplicados no crítico (entram no dano principal). */
  multiplicaNoCritico?: boolean
  /** O dano extra só vale em certas condições (ex.: gastar PE contra um elemento). */
  condicional?: boolean
  /** Aumento da margem de ameaça (a margem 20 vira 18 com +2). */
  margem?: number
  /** Aumento do multiplicador de crítico. */
  multiplicador?: number
  /** Bônus na Defesa. */
  defesa?: number
  /** Mudança nos espaços ocupados. */
  espacos?: number
  /** Resistência a dano fornecida. */
  rd?: number
  /** Resistência (a um elemento ou mental). */
  resistencia?: number
  atributo?: [atributo: 'AGI' | 'FOR' | 'INT' | 'PRE' | 'VIG', valor: number]
  pv?: number
  pe?: number
  /** Bônus na DT de habilidades, poderes e rituais. */
  dt?: number
  /** Custo em PE do efeito ativável. */
  custoPE?: number
  /** O custo muda a cada uso (ex.: o do ritual refletido): a ficha pergunta quanto. */
  custoVariavel?: boolean
  /** PE por rodada para manter o efeito. */
  custoManter?: number
  /** Dados do efeito ativável. */
  dadosPE?: string
  /** Os dados recuperam PV de quem usa. */
  curaPE?: boolean
}

export interface ModificacaoCatalogo {
  id: string
  nome: string
  tipo: 'modificacao' | 'maldicao'
  alvo: AlvoModificacao
  /** Elemento da maldição. */
  elemento?: string
  /** Aumento de categoria: modificação +I; maldição +II (a primeira do item; as seguintes +I). */
  categoria: number
  /** A que tipo de item se restringe dentro do alvo (ex.: "Armas de fogo"). */
  restricao?: string
  efeitos?: EfeitosModificacao
  /** Ids de entradas que não podem estar no mesmo item. */
  incompativel?: string[]
  /** Só vale com uma regra opcional (ex.: contagem de munição). */
  regraOpcional?: boolean
  /** Modificação paranormal (não é maldição, mas é do Outro Lado). */
  paranormal?: boolean
  /** Etiqueta mecânica curta (não é o texto do livro). */
  resumo: string
  fonte: Fonte
}

/**
 * Ataque de uma ameaça. Teste e dano como no livro, com o dado do livro escrito como d20:
 * "3d20+10" = rola 3d20, fica com o maior e soma 10; "-2d20" = rola 2d20 e fica com o menor.
 */
export interface AtaqueAmeaca {
  nome: string
  /** 'Corpo a corpo', 'Curto', 'Médio', 'Longo', 'Extremo' ou 'Distância'. */
  alcance: string
  /** Quantos ataques numa ação agredir (o "x2" do livro). */
  quantidade: number
  teste: string
  dano: string
  /** Crítico: 20/x2 quando não está escrito. */
  margem?: number
  multiplicador?: number
}

/** Ameaça (criatura, pessoa ou animal) para o Escudo do Mestre: só números de regra e livro/página. */
export interface AmeacaCatalogo {
  id: string
  nome: string
  /** Valor de desafio. */
  vd: number
  /** Ex.: 'Criatura Grande', 'Pessoa Média', 'Animal Médio'. */
  tipo: string
  elementos: string[]
  presenca?: { dt: number; dano: string; nexImune: number }
  defesa: number
  pv: number
  machucado?: number
  /** Testes no formato de AtaqueAmeaca.teste; ausente quando o livro remete ao texto. */
  fortitude?: string
  reflexos?: string
  vontade?: string
  percepcao?: string
  iniciativa?: string
  /** null = a ameaça não tem o atributo (ex.: Força de incorpóreos). */
  atributos: { AGI: number | null; FOR: number | null; INT: number | null; PRE: number | null; VIG: number | null }
  deslocamento?: string
  /** Ex.: ['Balístico 5', 'Sangue 10']. */
  resistencias: string[]
  vulnerabilidades: string[]
  imunidades: string[]
  ataques: AtaqueAmeaca[]
  fonte: Fonte
}
