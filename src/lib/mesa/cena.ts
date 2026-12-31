// Mesa virtual: a cena (mapa, grade e tokens). Partes puras, testadas no Vitest.
// A cena fica no aparelho do mestre (`armazenamentoMesa.ts`) e vai direto para os jogadores
// (`conexao.ts`); nada dela passa pelo Firestore. Posições em pixels do mapa, no centro do token.

import { z } from 'zod'
import { CHAVES_ALCANCE } from './alcance'
import { perigoNaFichaSchema } from '../esquema'
import { CHAVES_TIPO_ACAO, criaturaSchema, LETRAS_ACAO, testeSchema } from './criatura'
import { achatamento, deCasas, ehIsometrica, emCasas, encaixarNoLosango, losangoDe, noChao } from './chao'
import { iniciativaVista } from './iniciativa'
import { semTestes } from './testesPreparados'

export const LIMITE_TOKENS = 200
export const LIMITE_AREAS = 500
export const LIMITE_DESENHOS = 200
export const LIMITE_EFEITOS = 50
export const LIMITE_PAREDES = 1000
export const LIMITE_LUZES = 100
export const LIMITE_ACOES = 40
export const LIMITE_MODELOS = 200
export const LIMITE_PINOS = 100
/** Mapas numa cena só. */
export const LIMITE_MAPAS = 16
export const LETRAS_PASTA = 60
/** A pasta de um token leva o tipo na frente (`biblioteca.ts`). */
export const LETRAS_PASTA_TIPO = LETRAS_PASTA + 10
export const LETRAS_PINO = 5000
/** Números por traço (x e y alternados). */
export const LIMITE_PONTOS = 1200
/** Um quadrado da grade, em metros, até o mestre mudar (regra do Ordem Paranormal). */
export const METROS_POR_QUADRADO = 1.5
export const TOKEN_MIN = 0.1
export const TOKEN_MAX = 50
export const LADO_MAXIMO = 20_000
/** Tabuleiro usado enquanto não há mapa. */
export const TABULEIRO_VAZIO = { largura: 2100, altura: 1400 }

const hash = z.string().regex(/^[0-9a-f]{64}$/)
const posicao = z.number().min(-100_000).max(100_000)

const corLuz = z.string().regex(/^#[0-9a-f]{6}$/i)
/** Cor de uma luz sem cor escolhida. */
export const COR_DA_LUZ = '#ffd08a'
/** Menos que isto, a luz de um lado só viraria um risco. */
export const ABERTURA_MIN = 10
/** Em graus: 360 = em volta; menos = para um lado só, como a lanterna. */
const abertura = z.number().min(ABERTURA_MIN).max(360)
/** Para onde aponta, em graus no chão: 0 = direita, 90 = para baixo na tela. */
const rumo = z.number().min(0).max(360)

/** Tipo de luz que o mestre escolhe para um token (`luzes.ts`). */
export const tipoLuzSchema = z.object({ id: z.string().min(1).max(40), nome: z.string().max(40), metros: z.number().min(0.1).max(100_000), abertura, cor: corLuz })
export type TipoLuz = z.infer<typeof tipoLuzSchema>

/** A luz que um token leva, acesa ou não. Para quem não pode mexer nela, vai sem o nome. */
const fonteSchema = tipoLuzSchema.omit({ id: true }).extend({ tipo: z.string().max(40).nullable().default(null), abertura: abertura.default(360), cor: corLuz.default(COR_DA_LUZ), rumo: rumo.default(0) })
export type Fonte = z.infer<typeof fonteSchema>
/** O que a tela precisa saber de uma luz, além da distância. */
export const focoSchema = z.object({ abertura, rumo, cor: corLuz })

export type TesteMesa = z.infer<typeof testeSchema>

/** O que o mestre rola pelo token com um clique: um ataque, por exemplo. */
const acaoSchema = z.object({
  id: z.string().min(1).max(40),
  nome: z.string().max(60),
  /** null = só dano. */
  teste: testeSchema.nullable(),
  dano: z.string().max(60),
  /** Até onde chega; null = não se sabe. */
  alcance: z.enum(CHAVES_ALCANCE).nullable().default(null),
  /** Sem isto, ação padrão. */
  tipo: z.enum(CHAVES_TIPO_ACAO).optional(),
  /** O que ela faz. */
  texto: z.string().max(LETRAS_ACAO).optional(),
  /** Quantos ataques de uma vez; sem isto, vale o "×2" do nome (`vezesDaAcao`). */
  vezes: z.number().int().min(1).max(10).optional(),
  /** Crítico: 20/x2 quando não está escrito. */
  margem: z.number().int().min(2).max(20).optional(),
  multiplicador: z.number().int().min(1).max(10).optional(),
  /** Tipo do dano; com mais de um grupo de dados, na ordem: "Perfuração + Sangue". */
  tipoDano: z.string().max(80).optional(),
})

export const tokenSchema = z.object({
  id: z.string().min(1).max(40),
  nome: z.string().max(60),
  /** Hash da imagem; null = círculo colorido com as iniciais. */
  imagem: hash.nullable(),
  cor: z.string().regex(/^#[0-9a-f]{6}$/i),
  x: posicao,
  y: posicao,
  /** Lado do token, em quadrados da grade. */
  tamanho: z.number().min(TOKEN_MIN).max(TOKEN_MAX),
  /** `circulo` recorta e põe borda; `livre` mostra a imagem inteira, com o fundo transparente dela. */
  formato: z.enum(['circulo', 'livre']).default('circulo'),
  /** O mestre escolheu o formato; sem isso, imagem com fundo transparente entra como `livre`. */
  formatoEscolhido: z.boolean().default(false),
  opacidade: z.number().min(0.1).max(1).default(1),
  /** Giro da imagem, em graus. */
  angulo: z.number().min(0).max(360).default(0),
  /** Imagem virada como num espelho, antes do giro. */
  viradoH: z.boolean().default(false),
  viradoV: z.boolean().default(false),
  /** Desligado, só o mestre move. */
  jogadorMove: z.boolean(),
  /** Entre os jogadores, só o dono move; desligado, todos movem. */
  soDono: z.boolean().default(true),
  /** Nome na mesa do jogador dono. Token de ficha também é de quem é dono dela. */
  dono: z.string().max(40).nullable().default(null),
  /** Ninguém arrasta, nem o mestre, até soltar no cartão do token. */
  fixo: z.boolean().default(false),
  /** Token que este acompanha: montaria, quem está no colo, objeto carregado. */
  presoA: z.string().max(40).nullable().default(null),
  /** Parte do cenário: fica embaixo dos outros e não entra na iniciativa. */
  objeto: z.boolean().default(false),
  /** Na grade isométrica, a imagem fica deitada no chão (tapete, desenho visto de cima) em vez de em pé. */
  deitado: z.boolean().default(false),
  /** Telhado ou copa de árvore: fica por cima dos outros e some quando alguém entra embaixo. */
  porCima: z.boolean().default(false),
  /** Círculo em volta, medido da borda do token. */
  aura: z.object({ metros: z.number().min(0.1).max(10_000), cor: z.string().regex(/^#[0-9a-f]{6}$/i) }).nullable().default(null),
  /** Só o mestre vê; nem chega a ser enviado aos jogadores. */
  oculto: z.boolean().default(false),
  /** Ficha da campanha a que o token pertence: PV e condições ficam iguais nos dois. */
  fichaId: z.string().max(100).nullable().default(null),
  pv: z.object({ atual: z.number().int().min(-9999).max(9999), max: z.number().int().min(1).max(9999) }).nullable().default(null),
  /** PV a mais, só da mesa: o dano gasta estes primeiro. */
  temporarios: z.number().int().min(0).max(9999).default(0),
  /** Chaves de `condicoes.ts`; as de uma ficha acompanham a ficha. */
  condicoes: z.array(z.string().min(1).max(40)).max(60).default([]),
  /** Condições com hora de acabar: a última rodada delas, contada pela iniciativa. */
  prazos: z.array(z.object({ chave: z.string().min(1).max(40), fim: z.number().int().min(1).max(200_000) })).max(60).default([]),
  /** Só o mestre vê: venenos e outros perigos que ainda valem; os de uma ficha ficam nela. */
  perigos: z.array(perigoNaFichaSchema).max(20).optional(),
  /** Quantos turnos começou morrendo nesta cena; o de uma ficha são as marcas dela. */
  turnosMorrendo: z.number().int().min(0).max(3).optional(),
  /** Com os PV liberados na mesa, os deste token aparecem para os jogadores. */
  pvVisivel: z.boolean().default(true),
  /** Até onde enxerga, em metros, com a visão por personagem ligada; null = sem limite. */
  alcance: z.number().min(0).max(100_000).nullable().default(null),
  /** Até onde ilumina agora, em metros; null = não ilumina. */
  luz: z.number().min(0.1).max(100_000).nullable().default(null),
  /** A luz que leva, também quando está apagada. */
  fonte: fonteSchema.nullable().optional(),
  /** Só o mestre vê. Em token de ficha, vale a da ficha. */
  defesa: z.number().int().min(-99).max(999).nullable().default(null),
  /** Só o mestre vê. */
  acoes: z.array(acaoSchema).max(LIMITE_ACOES).default([]),
  /** Só o mestre vê: como rola a iniciativa; null = 1d20. Em token de ficha, vale a da ficha. */
  iniciativa: testeSchema.nullable().default(null),
  /** Só o mestre vê: id da ameaça do catálogo de onde o token veio. */
  ameaca: z.string().max(80).nullable().default(null),
  /** Só o mestre vê: testes, resistências e o resto de uma criatura feita por ele. */
  criatura: criaturaSchema.nullable().optional(),
  /** Só no que vai para os jogadores: está com metade dos PV ou menos. */
  machucado: z.boolean().default(false),
  /** Só no que vai para os jogadores: está com 0 PV ou menos. */
  semPv: z.boolean().default(false),
})

const modoArea = z.enum(['revelar', 'cobrir'])
const areaSchema = z.union([
  /** Polígono ou, com `largura`, traço de pincel. */
  z.object({
    modo: modoArea,
    pontos: z.array(posicao).min(4).max(LIMITE_PONTOS),
    largura: z.number().min(0.5).max(20_000).optional(),
    /** Forma do pincel (`pincel.ts`); sem ela, redondo. */
    ponta: z.enum(['quadrada', 'losango', 'casas', 'hexagonos', 'isometricas', 'dimetricas']).optional(),
  }),
  z.object({
    modo: modoArea,
    x: posicao,
    y: posicao,
    l: z.number().min(0).max(100_000),
    a: z.number().min(0).max(100_000),
  }),
])

const desenhoSchema = z.object({
  id: z.string().min(1).max(40),
  cor: z.string().regex(/^#[0-9a-f]{6}$/i),
  largura: z.number().min(0.5).max(200),
  pontos: z.array(posicao).min(2).max(LIMITE_PONTOS),
  /** Nome do jogador que fez; null = o mestre. */
  autor: z.string().max(40).nullable().default(null),
})

const efeitoSchema = z.object({
  id: z.string().min(1).max(40),
  tipo: z.enum(['circulo', 'cone', 'linha']),
  cor: z.string().regex(/^#[0-9a-f]{6}$/i),
  /** Origem. */
  x: posicao,
  y: posicao,
  /** Até onde vai: a borda do círculo ou a ponta do cone e da linha. */
  x2: posicao,
  y2: posicao,
  /** O ritual que a fez. */
  nome: z.string().max(80).optional(),
  /** O que ela faz sozinha: só o mestre tem. */
  ritual: z
    .object({
      id: z.string().max(80),
      forma: z.number().int().min(0).max(2),
      /** Token de quem conjurou; '' = ninguém. */
      autor: z.string().max(40),
      titulo: z.string().max(200),
      dtDoRitual: z.number().int().min(0).max(999),
      /** Chave de `perigos.ts`; '' = não faz nada em quem está dentro. */
      chave: z.string().max(700).default(''),
      quando: z.enum(['comeco', 'autor', 'fimDoAutor']).nullable().default(null),
      rodadas: z.number().int().min(0).max(99).nullable().default(null),
      segue: z.boolean().default(false),
      poupa: z.boolean().default(false),
      /** Pelo token: quem conjurou quis (ou não) que ele fosse afetado. */
      escolhas: z.record(z.string().max(40), z.boolean()).optional(),
      dt: z.number().int().default(0),
      lembrete: z.string().max(400).default(''),
    })
    .optional(),
})

/** Segura a visão. Porta aberta deixa passar. */
const paredeSchema = z.object({
  id: z.string().min(1).max(40),
  x1: posicao,
  y1: posicao,
  x2: posicao,
  y2: posicao,
  porta: z.enum(['aberta', 'fechada']).nullable().default(null),
})

/** Anotação do mestre num lugar do mapa; os jogadores só recebem as que ele mostrar. */
const pinoSchema = z.object({
  id: z.string().min(1).max(40),
  x: posicao,
  y: posicao,
  titulo: z.string().max(80),
  texto: z.string().max(LETRAS_PINO),
  /** Só o mestre vê, mesmo com o pino à mostra. */
  segredo: z.string().max(LETRAS_PINO).default(''),
  visivel: z.boolean().default(false),
  imagem: hash.nullable().default(null),
  /** Outra cena a que este lugar leva; só o mestre vê. */
  cena: z.string().max(40).nullable().default(null),
  /** O mestre é avisado quando um personagem chega a esta distância, em metros; null = não avisa. */
  avisar: z.number().min(0).max(10_000).nullable().default(null),
})

/** Luz parada no mapa: lustre, fogueira, poste. */
const luzSchema = z.object({ id: z.string().min(1).max(40), x: posicao, y: posicao, metros: z.number().min(0.1).max(100_000), tipo: z.string().max(40).nullable().optional(), abertura: abertura.optional(), rumo: rumo.optional(), cor: corLuz.optional() })

const iniciativaSchema = z.object({
  rodada: z.number().int().min(1).max(100_000),
  /** Token da vez; null = ainda não começou. */
  vez: z.string().max(40).nullable(),
  /** `desempate`: quem tem o mesmo valor fica do maior para o menor; nunca vai para os jogadores. */
  ordem: z.array(z.object({ id: z.string().min(1).max(40), valor: z.number().min(-9999).max(9999).nullable(), desempate: z.number().min(-9999).max(9999).optional() })).max(LIMITE_TOKENS),
  /** O mestre pediu: cada jogador sem valor tem um botão para rolar. */
  pedida: z.boolean().optional(),
  /** Não agem na primeira rodada. */
  surpresos: z.array(z.string().max(40)).max(LIMITE_TOKENS).optional(),
  /** Deixaram a vez passar para agir depois (atrasar) ou como reação (preparar). */
  esperando: z.array(z.object({ id: z.string().max(40), como: z.enum(['atrasar', 'preparar']) })).max(LIMITE_TOKENS).optional(),
  /** Como cada um se defende do próximo ataque e a última rodada em que já se defendeu; nunca vai para os jogadores. */
  defesas: z.array(z.object({ id: z.string().max(40), como: z.enum(['bloqueio', 'esquiva']).nullable(), usada: z.number().int().min(0).max(100_000) })).max(LIMITE_TOKENS).optional(),
  /** Última rodada em que o turno de quem está morrendo foi contado; nunca vai para os jogadores. */
  contados: z.array(z.object({ id: z.string().max(40), rodada: z.number().int().min(1).max(100_000) })).max(LIMITE_TOKENS).optional(),
  /** Em que rodada cada um já passou pelo começo da vez com Sangrando ou Em chamas (`comeco.ts`). */
  comecados: z.array(z.object({ id: z.string().max(40), rodada: z.number().int().min(1).max(100_000) })).max(LIMITE_TOKENS).optional(),
})

/** Um mapa na cena. Tamanho e lugar são os de como ele aparece, já girado. */
const mapaSchema = z.object({
  /** Só quando há mais de um. */
  id: z.string().min(1).max(40).optional(),
  imagem: hash,
  /** Tamanho em que o mapa aparece; pode ser diferente do tamanho da imagem. */
  largura: z.number().int().min(1).max(LADO_MAXIMO),
  altura: z.number().int().min(1).max(LADO_MAXIMO),
  /** Canto de cima, à esquerda; sem isto, 0. */
  x: posicao.optional(),
  y: posicao.optional(),
  /** Quartos de volta, no sentido do relógio. */
  giro: z.number().int().min(0).max(3).optional(),
  /** Mapa animado: a imagem é um vídeo. */
  video: z.boolean().default(false),
  /** Mapa animado: a imagem é um GIF, WebP ou PNG que se mexe. */
  animada: z.boolean().optional(),
})

export const cenaSchema = z.object({
  /** O mapa de baixo. `recortado`, só no que vai para os jogadores: os mapas parados chegam em pedaços (`pedacos.ts`), desta leva; sem isto, inteiros. */
  mapa: mapaSchema.extend({ recortado: z.number().int().min(1).optional() }).nullable(),
  /** Os outros mapas, de baixo para cima. Mudar sempre por `mapas.ts`: o canto do conjunto fica em 0, 0. */
  mapas: z.array(mapaSchema.extend({ id: z.string().min(1).max(40) })).max(LIMITE_MAPAS - 1).default([]),
  /** Quanto as posições da cena já andaram porque entrou mapa à esquerda ou em cima; a vista de cada um acompanha. */
  origem: z.object({ x: z.number(), y: z.number() }).optional(),
  grade: z.object({
    visivel: z.boolean(),
    encaixar: z.boolean(),
    /** Lado do quadrado, em pixels do mapa. */
    tamanho: z.number().min(10).max(1000),
    /** Onde a primeira linha passa, para casar com a grade já desenhada no mapa. */
    x: z.number().min(0).max(2000).default(0),
    y: z.number().min(0).max(2000).default(0),
    /**
     * Hexágonos em pé: `tamanho` é a largura de um lado reto ao outro. Losangos (`chao.ts`): `isometrica` tem os
     * lados a 30 graus e `dimetrica` é duas vezes mais larga que alta; `tamanho` é o lado da casa vista de cima.
     */
    tipo: z.enum(['quadrada', 'hexagonal', 'isometrica', 'dimetrica']).default('quadrada'),
    metros: z.number().min(0.01).max(100_000).default(METROS_POR_QUADRADO),
    opacidade: z.number().min(0.05).max(1).default(1),
  }),
  tokens: z.array(tokenSchema).max(LIMITE_TOKENS),
  /** Ligada, cobre o mapa todo; as áreas valem na ordem em que foram feitas. */
  nevoa: z
    .object({ ligada: z.boolean(), areas: z.array(areaSchema).max(LIMITE_AREAS) })
    .default({ ligada: false, areas: [] }),
  desenhos: z.array(desenhoSchema).max(LIMITE_DESENHOS).default([]),
  efeitos: z.array(efeitoSchema).max(LIMITE_EFEITOS).default([]),
  iniciativa: iniciativaSchema.nullable().default(null),
  paredes: z.array(paredeSchema).max(LIMITE_PAREDES).default([]),
  /** Os jogadores não atravessam paredes nem portas fechadas. */
  paredesSeguram: z.boolean().default(false),
  luzes: z.array(luzSchema).max(LIMITE_LUZES).default([]),
  /** Efeito animado por cima do mapa. */
  clima: z.enum(['chuva', 'neve', 'neblina', 'cinzas']).nullable().default(null),
  /** Cada jogador vê só o que os tokens dele enxergam. */
  visaoLigada: z.boolean().default(false),
  /** Com a visão ligada, quem não tem alcance próprio só vê o que está iluminado. */
  escuro: z.boolean().default(false),
  /** Com a visão ligada, o que já foi visto continua aparecendo apagado, sem os tokens. */
  lembrarVisto: z.boolean().default(true),
  pinos: z.array(pinoSchema).max(LIMITE_PINOS).default([]),
})

export type Token = z.infer<typeof tokenSchema>
/** Token guardado para usar de novo. */
export const modeloSchema = tokenSchema.extend({ pasta: z.string().max(LETRAS_PASTA_TIPO).default('') })
export type Modelo = z.infer<typeof modeloSchema>
export type Acao = z.infer<typeof acaoSchema>
export type Cena = z.infer<typeof cenaSchema>
export type Efeito = z.infer<typeof efeitoSchema>
export type Iniciativa = z.infer<typeof iniciativaSchema>
export type Parede = z.infer<typeof paredeSchema>
export type Clima = NonNullable<Cena['clima']>
export type Pino = z.infer<typeof pinoSchema>
export type Area = z.infer<typeof areaSchema>
export interface Retangulo {
  x: number
  y: number
  l: number
  a: number
}

export function cenaVazia(): Cena {
  return { mapa: null, mapas: [], grade: { visivel: true, encaixar: true, tamanho: 70, x: 0, y: 0, tipo: 'quadrada', metros: METROS_POR_QUADRADO, opacidade: 1 }, tokens: [], nevoa: { ligada: false, areas: [] }, desenhos: [], efeitos: [], iniciativa: null, paredes: [], paredesSeguram: false, luzes: [], visaoLigada: false, escuro: false, lembrarVisto: true, clima: null, pinos: [] }
}

/**
 * Lê o que não passa inteiro pelo esquema, mudando só o que está errado: número fora do limite vai para o
 * limite, texto comprido é cortado, item estragado sai da lista e o resto volta ao padrão. Null = sem conserto.
 */
export function consertar<T>(esquema: z.ZodType<T>, bruto: unknown): T | null {
  const primeira = esquema.safeParse(bruto)
  if (primeira.success) return primeira.data
  if (typeof bruto !== 'object' || !bruto) return null
  let r = primeira as z.ZodSafeParseResult<T>
  const valor = structuredClone(bruto)
  // Cada volta conserta um problema por caminho; um conserto pode mostrar outro.
  for (let volta = 0; volta < 20 && !r.success; volta++) {
    const tirar = new Map<unknown[], Set<number>>()
    for (const p of r.error.issues) if (!consertarUm(valor, p, tirar)) return null
    for (const [lista, quais] of tirar) lista.splice(0, lista.length, ...lista.filter((_, i) => !quais.has(i)))
    r = esquema.safeParse(valor)
  }
  return r.success ? r.data : null
}

function consertarUm(raiz: object, p: z.core.$ZodIssue, tirar: Map<unknown[], Set<number>>): boolean {
  type Pai = Record<PropertyKey, unknown>
  const pais = [raiz as Pai]
  for (const c of p.path.slice(0, -1)) {
    const filho = pais[pais.length - 1][c]
    if (typeof filho !== 'object' || !filho) return false
    pais.push(filho as Pai)
  }
  const pai = pais[pais.length - 1]
  const chave = p.path[p.path.length - 1]
  if (chave === undefined) return false
  const atual = pai[chave]
  const inteiro = p.code === 'invalid_type' && p.expected === 'int' && typeof atual === 'number' && Number.isFinite(atual)
  if (inteiro) pai[chave] = Math.round(atual as number)
  else if (p.code === 'too_big' && typeof atual === 'number') pai[chave] = Number(p.maximum)
  else if (p.code === 'too_small' && typeof atual === 'number') pai[chave] = Number(p.minimum)
  else if (p.code === 'too_big' && (typeof atual === 'string' || Array.isArray(atual))) pai[chave] = atual.slice(0, Number(p.maximum))
  else {
    // Sai o item de lista mais de dentro; número solto não sai, porque desencontraria os x dos y.
    for (let i = p.path.length - 1; i >= 0; i--) {
      const lista: unknown = pais[i]
      const n = p.path[i]
      if (!Array.isArray(lista) || typeof n !== 'number' || lista.some((v) => typeof v === 'number')) continue
      tirar.set(lista, (tirar.get(lista) ?? new Set()).add(n))
      return true
    }
    if (atual === undefined) return false
    delete pai[chave]
  }
  return true
}

/** Cena guardada ou de uma cópia, mesmo com defeito. `inteira` = nada precisou mudar. */
export function lerCena(bruto: unknown): { cena: Cena; inteira: boolean } {
  const r = cenaSchema.safeParse(bruto)
  if (r.success) return { cena: r.data, inteira: true }
  const antiga = typeof bruto === 'object' && bruto ? (bruto as Record<string, unknown>) : {}
  const padrao = cenaVazia()
  const base: Record<string, unknown> = { ...antiga, grade: { ...padrao.grade, ...(antiga.grade as object) }, tokens: antiga.tokens ?? [], mapa: antiga.mapa ?? null }
  // Névoa ilegível cobre tudo: melhor o mestre revelar de novo do que mostrar o que estava coberto.
  const nevoa = antiga.nevoa as Partial<Cena['nevoa']> | null | undefined
  if (nevoa !== undefined && typeof nevoa?.ligada !== 'boolean') base.nevoa = { ligada: true, areas: Array.isArray(nevoa?.areas) ? nevoa.areas : [] }
  const cena = consertar(cenaSchema, base)
  if (cena) return { cena, inteira: false }
  // Uma parte sem conserto não leva as outras: cada uma é lida sozinha.
  const partes = Object.entries(cenaSchema.shape).map(([k, esquema]) => {
    const parte = consertar(z.object({ v: esquema as z.ZodType }), { v: base[k] })
    return [k, parte ? parte.v : k === 'nevoa' ? { ligada: true, areas: [] } : padrao[k as keyof Cena]]
  })
  return { cena: cenaSchema.safeParse(Object.fromEntries(partes)).data ?? padrao, inteira: false }
}

const ALCANCE_EFEITO = 100_000

/** Área de efeito grande demais fica com a mesma direção, até onde a mesa aceita. */
export function segurarEfeitos(cena: Cena) {
  for (const e of cena.efeitos) {
    if (Math.max(Math.abs(e.x), Math.abs(e.y), Math.abs(e.x2), Math.abs(e.y2)) <= ALCANCE_EFEITO) continue
    const [x, y] = [limitar(e.x, -ALCANCE_EFEITO, ALCANCE_EFEITO), limitar(e.y, -ALCANCE_EFEITO, ALCANCE_EFEITO)]
    const [dx, dy] = [e.x2 - e.x, e.y2 - e.y]
    const cabe = (de: number, d: number) => (d ? (ALCANCE_EFEITO - Math.sign(d) * de) / Math.abs(d) : 1)
    const f = Math.min(1, cabe(x, dx), cabe(y, dy))
    Object.assign(e, { x, y, x2: limitar(x + dx * f, -ALCANCE_EFEITO, ALCANCE_EFEITO), y2: limitar(y + dy * f, -ALCANCE_EFEITO, ALCANCE_EFEITO) })
  }
}

export function dimensoes(cena: Cena): { largura: number; altura: number } {
  if (!cena.mapa) return TABULEIRO_VAZIO
  if (!cena.mapas.length) return { largura: cena.mapa.largura, altura: cena.mapa.altura }
  const mapas = mapasDa(cena)
  return { largura: Math.max(...mapas.map((m) => m.x + m.largura)), altura: Math.max(...mapas.map((m) => m.y + m.altura)) }
}

export type MapaNaCena = z.infer<typeof mapaSchema> & { id: string; x: number; y: number; giro: number }

/** Todos os mapas da cena, de baixo para cima. */
export function mapasDa(cena: Pick<Cena, 'mapa' | 'mapas'>): MapaNaCena[] {
  if (!cena.mapa) return []
  const { recortado: _, ...baixo } = cena.mapa
  return [baixo, ...cena.mapas].map((m) => ({ ...m, id: m.id ?? 'mapa', x: m.x ?? 0, y: m.y ?? 0, giro: m.giro ?? 0 }))
}

/** O token como modelo para usar de novo: sem dono, ficha, companhia e com os PV cheios. */
export function modeloDe(token: Token): Token {
  return { ...token, fichaId: null, presoA: null, dono: null, oculto: false, fixo: false, condicoes: [], prazos: [], perigos: undefined, temporarios: 0, pv: token.pv && { ...token.pv, atual: token.pv.max } }
}

/** "Zumbi", depois "Zumbi 2", "Zumbi 3"...; a cópia do "Zumbi 2" também segue a conta. */
export function nomeNumerado(cena: Cena, nome: string): string {
  const usados = new Set(cena.tokens.map((t) => t.nome))
  if (!nome || !usados.has(nome)) return nome
  const base = nome.replace(/ \d{1,3}$/, '').slice(0, 55)
  let n = 2
  while (usados.has(`${base} ${n}`)) n++
  return `${base} ${n}`
}

/** Mapa animado não dá para cortar em pedaços: cada jogador recebe o arquivo inteiro. */
export const vaiInteiro = (mapa: Pick<MapaNaCena, 'video' | 'animada'> | null): boolean => !!mapa && (mapa.video || !!mapa.animada)

/** A cena sem os mapas que chegam em pedaços: só os animados vão como arquivo. */
export const soInteiros = (cena: Cena): Cena => ({ ...cena, mapa: vaiInteiro(cena.mapa) ? cena.mapa : null, mapas: cena.mapas.filter(vaiInteiro) })

/** Hashes de todas as imagens usadas na cena, sem repetir; o mapa vem primeiro. */
export function imagensDaCena(cena: Cena): string[] {
  const lista = [cena.mapa?.imagem, ...cena.mapas.map((m) => m.imagem), ...cena.tokens.map((t) => t.imagem), ...cena.pinos.map((p) => p.imagem)]
  return [...new Set(lista.filter((h): h is string => !!h))]
}

export const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** Mantém o centro do token dentro do mapa. */
export function dentroDoMapa(cena: Cena, x: number, y: number): { x: number; y: number } {
  const { largura, altura } = dimensoes(cena)
  return { x: limitar(x, 0, largura), y: limitar(y, 0, altura) }
}

/** Encaixa um eixo: tokens de lado ímpar (ou menor que 1) no meio do quadrado, de lado par na linha. */
function encaixarEixo(valor: number, tamanho: number, inicio: number, lado: number, limite: number): number {
  const desvio = inicio + (Math.max(1, Math.round(lado)) % 2 === 1 ? tamanho / 2 : 0)
  let n = Math.round((valor - desvio) / tamanho)
  // Na beirada, volta para o último ponto que ainda cai dentro do mapa.
  while (n * tamanho + desvio > limite) n--
  while (n * tamanho + desvio < 0) n++
  return n * tamanho + desvio
}

/** Centro do hexágono mais perto, sem sair do mapa. */
export function centroHexagono(cena: Cena, x: number, y: number): { x: number; y: number } {
  const { tamanho: t, x: gx, y: gy } = cena.grade
  const { largura, altura } = dimensoes(cena)
  const alto = t / Math.sqrt(3)
  const linha0 = Math.round((y - gy - alto) / (1.5 * alto))
  let melhor = { x, y }
  let menor = Infinity
  for (let linha = linha0 - 2; linha <= linha0 + 2; linha++) {
    const cy = gy + alto + linha * 1.5 * alto
    const inicio = gx + (Math.abs(linha) % 2 ? t : t / 2)
    const coluna0 = Math.round((x - inicio) / t)
    for (let coluna = coluna0 - 1; coluna <= coluna0 + 1; coluna++) {
      const cx = inicio + coluna * t
      const d = Math.hypot(cx - x, cy - y)
      if (cx >= 0 && cy >= 0 && cx <= largura && cy <= altura && d < menor) [melhor, menor] = [{ x: cx, y: cy }, d]
    }
  }
  return melhor
}

/** Onde o token fica ao ser solto: dentro do mapa e, se ligado, encaixado na grade. */
export function posicaoFinal(
  cena: Cena,
  token: Pick<Token, 'tamanho'>,
  x: number,
  y: number,
  encaixar = cena.grade.encaixar,
): { x: number; y: number } {
  const p = dentroDoMapa(cena, x, y)
  if (!encaixar) return p
  if (cena.grade.tipo === 'hexagonal') return centroHexagono(cena, p.x, p.y)
  if (ehIsometrica(cena.grade)) return encaixarNoLosango(cena.grade, p, token.tamanho, dimensoes(cena))
  const { largura, altura } = dimensoes(cena)
  return dentroDoMapa(
    cena,
    encaixarEixo(p.x, cena.grade.tamanho, cena.grade.x, token.tamanho, largura),
    encaixarEixo(p.y, cena.grade.tamanho, cena.grade.y, token.tamanho, altura),
  )
}

/** Lugar para um token novo: o pedido ou, se já tem alguém ali, o quadrado vazio mais perto. */
export function lugarLivre(cena: Cena, token: Pick<Token, 'tamanho'>, x: number, y: number): { x: number; y: number } {
  // Encostar pode, cobrir não. Embaixo ou em cima do cenário também dá para ficar.
  const ocupado = (p: { x: number; y: number }) =>
    cena.tokens.some((t) => {
      const { i, j } = emCasas(cena.grade, t.x - p.x, t.y - p.y)
      return Math.max(Math.abs(i), Math.abs(j)) < (t.objeto || t.porCima ? 0.5 : Math.max(0.5, (t.tamanho + token.tamanho) / 2 - 0.25))
    })
  const inicio = posicaoFinal(cena, token, x, y)
  for (let volta = 0; volta <= 8; volta++) {
    for (let dy = -volta; dy <= volta; dy++) {
      for (let dx = -volta; dx <= volta; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== volta) continue
        const passo = deCasas(cena.grade, dx, dy)
        const p = posicaoFinal(cena, token, inicio.x + passo.x, inicio.y + passo.y)
        if (!ocupado(p)) return p
      }
    }
  }
  return inicio
}

/** Quadrado inicial para um mapa novo: cerca de 30 quadrados no lado maior. */
export function tamanhoGradeInicial(largura: number, altura: number): number {
  return Math.round(limitar(Math.max(largura, altura) / 30, 10, 1000))
}

export function iniciais(nome: string): string {
  const palavras = nome.trim().split(/\s+/).filter(Boolean)
  if (!palavras.length) return '?'
  const letras = palavras.length === 1 ? [palavras[0][0]] : [palavras[0][0], palavras[palavras.length - 1][0]]
  return letras.join('').toUpperCase()
}

const CORES = ['#2fbfa5', '#e5484d', '#f5a524', '#3fa7d6', '#8bc34a', '#d96fb0', '#c98b5a', '#8f9bb3']

/** Cor de um token novo: a menos usada na cena. */
export function proximaCor(cena: Cena): string {
  const usos = (cor: string) => cena.tokens.filter((t) => t.cor === cor).length
  return CORES.reduce((melhor, cor) => (usos(cor) < usos(melhor) ? cor : melhor))
}

/** Grade que casa com um retângulo marcado em volta de `quadrados` × `quadrados` do mapa. */
export function gradePelaMarcacao(r: Retangulo, quadrados: number, tipo: Cena['grade']['tipo'] = 'quadrada'): { tamanho: number; x: number; y: number } | null {
  const resto = (n: number, ciclo: number) => ((n % ciclo) + ciclo) % ciclo
  if (ehIsometrica({ tipo })) {
    // O retângulo em volta de um bloco de losangos: a ponta de cima fica no meio dele.
    const tamanho = (r.l + r.a * achatamento({ tipo })) / 2 / quadrados / Math.SQRT2
    if (!(tamanho >= 10 && tamanho <= 1000)) return null
    const { largura, altura } = losangoDe({ tipo, tamanho })
    return { tamanho, x: resto(r.x + r.l / 2, largura), y: resto(r.y, altura) }
  }
  const hexagonal = tipo === 'hexagonal'
  // Nos hexágonos só a largura conta: a marcação começa no canto de uma linha deles.
  const tamanho = (hexagonal ? r.l : (r.l + r.a) / 2) / quadrados
  if (!(tamanho >= 10 && tamanho <= 1000)) return null
  return { tamanho, x: resto(r.x, tamanho), y: resto(r.y, hexagonal ? tamanho * Math.sqrt(3) : tamanho) }
}

export const mesmoNome = (a: string, b: string) => a.trim().localeCompare(b.trim(), 'pt-BR', { sensitivity: 'base' }) === 0

/** O token é deste jogador? `donoDaFicha` = conta do dono da ficha ligada a ele. */
export function ehDono(token: Pick<Token, 'dono'>, jogador: { nome: string; uid?: string }, donoDaFicha?: string): boolean {
  return (!!donoDaFicha && donoDaFicha === jogador.uid) || (!!token.dono && mesmoNome(token.dono, jogador.nome))
}

/** Este jogador pode mover o token? */
export function jogadorPodeMover(
  token: Pick<Token, 'jogadorMove' | 'soDono' | 'dono' | 'oculto' | 'fixo'>,
  jogador: { nome: string; uid?: string },
  donoDaFicha?: string,
): boolean {
  if (token.oculto || token.fixo || !token.jogadorMove) return false
  return !token.soDono || ehDono(token, jogador, donoDaFicha)
}

/** Tokens que andam junto com estes, direto ou por tabela (quem está preso no lugar não anda). */
export function acompanhantes(cena: Cena, ids: string[]): string[] {
  const todos = new Set(ids)
  for (let antes = -1; antes !== todos.size; ) {
    antes = todos.size
    for (const t of cena.tokens) if (t.presoA && !t.fixo && todos.has(t.presoA)) todos.add(t.id)
  }
  return [...todos].filter((id) => !ids.includes(id))
}

/** PV depois de um dano (negativo), que gasta os temporários primeiro, ou de uma cura; entre 0 e o máximo. */
export function somarVida(t: Pick<Token, 'pv' | 'temporarios'>, soma: number): { atual: number; temporarios: number } {
  const { atual, max } = t.pv!
  if (soma >= 0) return { atual: Math.max(atual, Math.min(max, atual + soma)), temporarios: t.temporarios }
  const temporarios = Math.max(0, t.temporarios + soma)
  return { atual: Math.min(atual, Math.max(0, atual + soma + t.temporarios - temporarios)), temporarios }
}

/** Está com metade dos PV ou menos? */
export function metadeDosPv(t: Pick<Token, 'pv'>): boolean {
  return !!t.pv && t.pv.atual * 2 <= t.pv.max
}

/**
 * O que os jogadores podem receber: sem os pinos que o mestre não mostrou, sem tokens escondidos (nem na iniciativa), sem os valores da
 * iniciativa e com PV só se o mestre liberou na mesa (`mostrarPv`) e não reservou os daquele token. Com
 * `mostrarMachucado`, quem está com metade dos PV ou menos vai marcado, sem o número.
 * O id da ficha vai junto para o dono poder abri-la; as regras do Firestore é que protegem a ficha.
 */
export function cenaParaJogador(cena: Cena, mostrarPv: boolean, mostrarMachucado = false): Cena {
  const tokens = cena.tokens.filter((t) => !t.oculto).map((t) => ({
    ...t,
    dono: null,
    presoA: null,
    defesa: null,
    acoes: [],
    iniciativa: null,
    ameaca: null,
    criatura: null,
    perigos: undefined,
    // Dos outros, só o que a luz acesa mostra; o que está apagado, só quem pode acender sabe.
    ...(t.fonte ? { fonte: t.luz === null ? null : { ...t.fonte, tipo: null, nome: '' } } : {}),
    pv: mostrarPv && t.pvVisivel ? t.pv : null,
    temporarios: mostrarPv && t.pvVisivel ? t.temporarios : 0,
    machucado: mostrarMachucado && t.pvVisivel && metadeDosPv(t),
    semPv: mostrarMachucado && t.pvVisivel && !!t.pv && t.pv.atual <= 0,
  }))
  const visivel = (id: string) => tokens.some((t) => t.id === id)
  const iniciativa = cena.iniciativa && iniciativaVista(cena.iniciativa, visivel)
  return { ...cena, tokens, iniciativa, luzes: [], efeitos: cena.efeitos.map((e) => ({ ...e, ritual: undefined })), pinos: cena.pinos.filter((p) => p.visivel).map((p) => ({ ...p, texto: semTestes(p.texto), cena: null, segredo: '', avisar: null })) }
}

export type Eixo = 'horizontal' | 'vertical'

/** Vira a imagem do token como ela está na tela: o giro também se inverte. */
export function virarImagem(t: Pick<Token, 'angulo' | 'viradoH' | 'viradoV'>, eixo: Eixo) {
  if (eixo === 'horizontal') t.viradoH = !t.viradoH
  else t.viradoV = !t.viradoV
  t.angulo = (360 - t.angulo) % 360
}

/** O giro e a virada da imagem, para o CSS. */
export function transformacaoDaImagem(t: Pick<Token, 'angulo' | 'viradoH' | 'viradoV'>): string | undefined {
  const partes = [t.angulo ? `rotate(${t.angulo}deg)` : '', t.viradoH || t.viradoV ? `scale(${t.viradoH ? -1 : 1}, ${t.viradoV ? -1 : 1})` : '']
  return partes.filter(Boolean).join(' ') || undefined
}

/** Distância pelos pontos, de um em um, para a régua. */
export function medir(cena: Cena, ...pontos: { x: number; y: number }[]): string {
  const quadrados = pontos.reduce((d, p, i) => d + (i ? noChao(cena.grade, p.x - pontos[i - 1].x, p.y - pontos[i - 1].y) : 0), 0) / cena.grade.tamanho
  const n = (v: number) => (Math.round(v * 10) / 10).toLocaleString('pt-BR')
  const nome = cena.grade.tipo === 'hexagonal' ? 'hexágono' : 'quadrado'
  return `${n(quadrados)} ${nome}${Math.round(quadrados * 10) === 10 ? '' : 's'} · ${n(quadrados * cena.grade.metros)} m`
}

/**
 * Muda o tamanho do mapa em relação à grade. Tokens, névoa e desenhos acompanham o lugar do mapa em que
 * estavam; o tamanho dos tokens (em quadrados) não muda.
 */
export function redimensionarMapa(cena: Cena, largura: number, altura: number) {
  if (!cena.mapa) return
  const l = Math.round(limitar(largura, 10, LADO_MAXIMO))
  const a = Math.round(limitar(altura, 10, LADO_MAXIMO))
  const [fx, fy] = [l / cena.mapa.largura, a / cena.mapa.altura]
  Object.assign(cena.mapa, { largura: l, altura: a })
  transformar(cena, { ponto: (x, y) => ({ x: x * fx, y: y * fy }), fx, fy })
  paraDentro(cena)
}

export interface Transformacao {
  ponto(x: number, y: number): { x: number; y: number }
  /** Quanto cresce na largura e na altura, já depois do giro. */
  fx: number
  fy: number
  /** Quartos de volta. */
  giro?: number
}

/** Leva o que está na cena para outro lugar: tudo ou só o que `vai` (a caixa de cada coisa, em pixels do mapa). */
export function transformar(cena: Cena, { ponto, fx, fy, giro = 0 }: Transformacao, vai: (r: Retangulo) => boolean = () => true) {
  const lim = (n: number) => limitar(n, -100_000, 100_000)
  const em = (x: number, y: number) => {
    const p = ponto(x, y)
    return { x: lim(p.x), y: lim(p.y) }
  }
  const caixa = (xs: number[], ys: number[]) => ({ x: Math.min(...xs), y: Math.min(...ys), l: Math.max(...xs) - Math.min(...xs), a: Math.max(...ys) - Math.min(...ys) })
  const caixaDe = (p: number[]) => caixa(p.filter((_, i) => !(i % 2)), p.filter((_, i) => i % 2))
  const pontos = (lista: number[]) => lista.flatMap((_, i) => (i % 2 ? [] : Object.values(em(lista[i], lista[i + 1])).map((n) => Math.round(n * 10) / 10)))
  const grossura = Math.sqrt(fx * fy)
  for (const t of [...cena.tokens, ...cena.pinos, ...cena.luzes]) {
    if (!vai({ x: t.x, y: t.y, l: 0, a: 0 })) continue
    Object.assign(t, em(t.x, t.y))
    const lado = 'metros' in t ? t : 'fonte' in t ? t.fonte : null
    if (giro && lado?.rumo !== undefined) lado.rumo = (lado.rumo + giro * 90) % 360
    if (giro && 'objeto' in t && t.objeto) t.angulo = (t.angulo + giro * 90) % 360
  }
  for (const r of cena.nevoa.areas) {
    if (!vai('pontos' in r ? caixaDe(r.pontos) : r)) continue
    if ('pontos' in r) {
      r.pontos = pontos(r.pontos)
      if (r.largura) r.largura = limitar(r.largura * grossura, 0.5, 20_000)
    } else {
      const [p, q] = [ponto(r.x, r.y), ponto(r.x + r.l, r.y + r.a)]
      const [l, a] = giro % 2 ? [r.a, r.l] : [r.l, r.a]
      Object.assign(r, { x: lim(Math.min(p.x, q.x)), y: lim(Math.min(p.y, q.y)), l: lim(l * fx), a: lim(a * fy) })
    }
  }
  for (const e of cena.efeitos) {
    if (!vai({ x: e.x, y: e.y, l: 0, a: 0 })) continue
    const q = em(e.x2, e.y2)
    Object.assign(e, em(e.x, e.y), { x2: q.x, y2: q.y })
  }
  for (const p of cena.paredes) {
    if (!vai(caixa([p.x1, p.x2], [p.y1, p.y2]))) continue
    const [a, b] = [em(p.x1, p.y1), em(p.x2, p.y2)]
    Object.assign(p, { x1: a.x, y1: a.y, x2: b.x, y2: b.y })
  }
  for (const d of cena.desenhos) {
    if (!vai(caixaDe(d.pontos))) continue
    d.pontos = pontos(d.pontos)
    d.largura = limitar(d.largura * grossura, 0.5, 200)
  }
}

/** Ninguém fica fora do mapa, onde não daria para alcançar. */
export function paraDentro(cena: Cena) {
  for (const t of [...cena.tokens, ...cena.pinos, ...cena.luzes]) Object.assign(t, dentroDoMapa(cena, t.x, t.y))
}

/** Tamanho do token puxado pela alça: de meio em meio quadrado com o encaixe ligado, livre sem ele. */
export function tamanhoPuxado(cena: Cena, distancia: number, encaixar = cena.grade.encaixar): number {
  const quadrados = (distancia * 2) / cena.grade.tamanho
  return encaixar ? limitar(Math.round(quadrados * 2) / 2, 0.5, TOKEN_MAX) : limitar(Math.round(quadrados * 100) / 100, TOKEN_MIN, TOKEN_MAX)
}
