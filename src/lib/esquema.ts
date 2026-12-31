// Formato de dados do agente, validado com Zod.
// É o mesmo formato usado para salvar no navegador e para importar/exportar JSON.
// Campo ausente recebe o valor padrão; campo com tipo errado vira erro de validação.
// Valores derivados (bônus, defesa, máximos etc.) NÃO ficam aqui: veja calculos.ts.

import { z } from 'zod'
import {
  ATRIBUTOS,
  CHAVES_AUTOMACAO,
  CHAVES_PERICIAS,
  CHAVES_TIPOS_ITEM,
  LIMITES_CREDITO,
  NOMES_CLASSES,
  OPCOES_NEX,
  PATENTES,
  PERICIAS,
  VALORES_TREINO,
  type Atributo,
} from './regras'
import { CHAVES_TEMAS, VALORES_AFINIDADE } from './temas'

z.config(z.locales.ptBR())

export function novoId(): string {
  return crypto.randomUUID()
}

const texto = (padrao = '') => z.string().default(padrao)
const inteiro = (padrao: number) => z.number().int().default(padrao)
const numero = (padrao: number) => z.number().default(padrao)
const numeroOuNulo = () => z.number().nullable().default(null)
const atributo = z.enum(ATRIBUTOS)

/** Aceita a categoria como número (0 a 4) ou algarismo romano ("I" a "IV"). */
const categoria = z.preprocess(
  (v) => {
    if (typeof v !== 'string') return v
    const romanos: Record<string, number> = { '0': 0, I: 1, II: 2, III: 3, IV: 4 }
    return romanos[v.trim().toUpperCase()] ?? v
  },
  z.number().int().min(0).max(4),
)

const periciaSchema = (padrao: Atributo) =>
  z
    .object({
      attr: atributo.default(padrao),
      training: z
        .number()
        .int()
        .refine((v) => VALORES_TREINO.includes(v), 'O treino deve ser 0, 5, 10 ou 15')
        .default(0),
      other: inteiro(0),
    })
    .prefault({})

const formaPericias = Object.fromEntries(
  PERICIAS.map((p) => [p.chave, periciaSchema(p.atributo)]),
) as Record<string, ReturnType<typeof periciaSchema>>

const chavePericia = z
  .string()
  .refine((v) => CHAVES_PERICIAS.includes(v), 'Perícia desconhecida')

const recursoSchema = z
  .object({
    current: numero(0),
    /** Quando preenchido, substitui o máximo calculado. */
    maxOverride: numeroOuNulo(),
  })
  .prefault({})

export const automacaoSchema = z.object({
  target: z.enum(CHAVES_AUTOMACAO),
  perNex: numero(0),
  flat: numero(0),
})

export const danoAdicionalSchema = z.object({
  id: z.string().min(1).default(novoId),
  value: texto(),
  damageType: texto(),
  /** Multiplica no crítico junto com o dano da arma (ex.: Machado do Mutilador). Padrão: não multiplica. */
  multipliesOnCrit: z.boolean().default(false),
})

export const ataqueSchema = z.object({
  id: z.string().min(1).default(novoId),
  name: texto(),
  skill: chavePericia.default('luta'),
  attackBonus: inteiro(0),
  damage: texto('1d6'),
  extraDamage: texto(),
  /** Danos adicionais (ex.: +4d6 de Conhecimento). Só multiplicam no crítico se marcados. */
  additionalDamage: z.array(danoAdicionalSchema).default([]),
  /** Dados a mais (ou a menos) no teste de ataque: −1 numa arma improvisada (–1d20). */
  attackDice: inteiro(0),
  /** Tabela de dano: se tiver entradas, cada ataque rola 1dN para escolher o dano (Arcabuz dos Moretti). */
  damageTable: z.array(z.string()).default([]),
  damageAttr: atributo.nullable().default(null),
  damageType: texto(),
  critMargin: inteiro(20),
  critMult: inteiro(2),
  range: texto('-'),
  notes: texto(),
  /** Item do inventário que gerou este ataque ao ser equipado. */
  itemId: z.string().nullable().default(null),
})

export const habilidadeSchema = z.object({
  id: z.string().min(1).default(novoId),
  title: texto(),
  element: texto(),
  description: texto(),
  /** Imagem (data URL ou link). */
  image: texto(),
  automation: z.array(automacaoSchema).default([]),
  /** Entra sozinha nas contas (`habilidadesAutomaticas.ts`). null = a pessoa ainda não disse: pode estar somada à mão. */
  automatic: z.boolean().nullable().default(null),
  /** O elemento, o ritual, a perícia, a arma ou o atributo escolhido, nas habilidades que pedem um. */
  choice: texto(),
  /** Nas que treinam uma perícia "ou +2 se já for treinado": true = ela treinou, false = já era. null = pelo treino de agora. */
  trained: z.boolean().nullable().default(null),
  /** Ids do que ela já ensinou (`aprendizados.ts`). '' = a pessoa disse que já estava na ficha. */
  learned: z.array(z.string()).default([]),
  /** PE gastos ao usar. null = lido do catálogo ou da descrição (ver `gasto.ts`); 0 = não gasta. */
  cost: z.number().int().min(0).nullable().default(null),
  /** Entrada do catálogo que originou este registro ('' = criado à mão). */
  catalogId: texto(),
  /** Referência ao livro, ex.: "Livro básico, p. 124". */
  reference: texto(),
  /** Só por um tempo (`emprestados.ts`): até o fim da cena, o próximo interlúdio ou ser usado uma vez. '' = é da pessoa. */
  temporary: z.enum(['', 'scene', 'rest', 'once']).default(''),
})

export const ritualSchema = z.object({
  id: z.string().min(1).default(novoId),
  name: texto(),
  element: texto('Conhecimento'),
  circle: z.number().int().min(1).max(4).default(1),
  /** PE da forma normal. null = o do círculo. */
  cost: z.number().int().min(0).nullable().default(null),
  execution: texto('Padrão'),
  range: texto('Curto'),
  area: texto(),
  target: texto(),
  duration: texto(),
  effect: texto(),
  resistance: texto(),
  description: texto(),
  forms: z
    .object({ normal: texto(), discente: texto(), verdadeiro: texto() })
    .prefault({}),
  extraCost: z.object({ discente: numero(0), verdadeiro: numero(0) }).prefault({}),
  /** Entrada do catálogo que originou este registro ('' = criado à mão). */
  catalogId: texto(),
  /** Referência ao livro, ex.: "Livro básico, p. 124". */
  reference: texto(),
  temporary: z.enum(['', 'scene', 'rest', 'once']).default(''),
  /** Está no grimório, e não na memória: antes de conjurar, uma ação completa. */
  grimoire: z.boolean().default(false),
})

/** O catálogo dizia que os +3 PE de Desacelerar Impacto eram da forma verdadeira; no livro são da discente. */
function corrigirDoCatalogo(r: z.output<typeof ritualSchema>) {
  if (r.catalogId !== 'desacelerar-impacto' || r.extraCost.discente !== 0 || r.extraCost.verdadeiro !== 3) return r
  return { ...r, extraCost: { discente: 3, verdadeiro: 0 }, forms: { ...r.forms, discente: r.forms.discente || r.forms.verdadeiro, verdadeiro: '' } }
}

export const preparadoSchema = z.object({
  id: z.string().min(1).default(novoId),
  /** Com a forma, como na rolagem: "Escudo (Discente)". */
  name: texto(),
  element: texto(),
  /** Expressão dos dados, já com tudo somado; '' = sem dados. */
  dice: texto(),
  /** O que a DT de quem resiste tem a mais só nesta conjuração. */
  dt: inteiro(0),
  /** PE gastos nele, que só voltam depois de solto. */
  cost: inteiro(0),
  /** Lembretes do que ele faz a mais. */
  note: texto(),
  /** Guardado numa arma (Conjuração Marcial), e não no corpo. */
  inWeapon: z.boolean().default(false),
})

export const armaSchema = z.object({
  damage: texto('1d6'),
  secondaryDamage: texto(),
  critMargin: inteiro(20),
  critMult: inteiro(2),
  damageType: texto(),
  range: texto('-'),
  proficiency: texto('Simples'),
  weaponType: texto('Corpo a Corpo'),
  grip: texto('Uma Mão'),
  skill: chavePericia.default('luta'),
  damageAttr: atributo.nullable().default('FOR'),
  ammunition: texto(),
  /** Dano que soma ao da arma (ex.: o de Sangue de uma arma amaldiçoada). Vai para o ataque. */
  additionalDamage: z.array(danoAdicionalSchema).default([]),
  /** Bônus próprio da arma no teste de ataque (fora as modificações). */
  attackBonus: inteiro(0),
  /** Dados a mais ou a menos no teste de ataque (arma improvisada: −1). */
  attackDice: inteiro(0),
  /** Tabela de dano rolada a cada ataque (ver ataqueSchema.damageTable). */
  damageTable: z.array(z.string()).default([]),
})

/** Modificação ou maldição aplicada a um item. */
export const modificacaoSchema = z.object({
  id: z.string().min(1).default(novoId),
  name: texto(),
  kind: z.enum(['modificacao', 'maldicao']).default('modificacao'),
  element: texto(),
  description: texto(),
  /** Entrada do catálogo que originou este registro ('' = criado à mão). */
  catalogId: texto(),
  /** Referência ao livro, ex.: "Livro básico, p. 60". */
  reference: texto(),
  /** PE gastos ao usar. null = lido do catálogo ou da descrição (ver `gasto.ts`); 0 = não gasta. */
  cost: z.number().int().min(0).nullable().default(null),
})

export const itemSchema = z.object({
  id: z.string().min(1).default(novoId),
  name: texto(),
  qty: z.number().int().min(1).default(1),
  category: categoria.default(0),
  spaces: z.number().min(0).default(1),
  kind: z.enum(CHAVES_TIPOS_ITEM).default('geral'),
  group: texto(),
  type: texto(),
  description: texto(),
  equipped: z.boolean().default(false),
  image: texto(),
  mods: z.array(modificacaoSchema).default([]),
  weapon: armaSchema.nullable().default(null),
  /** Bônus na Defesa que a proteção fornece (informativo; a Defesa usa "defense.equip"). */
  defense: inteiro(0),
  /** Itens amaldiçoados: PE gastos ao usar. null = lido do catálogo ou da descrição; 0 = não gasta. */
  cost: z.number().int().min(0).nullable().default(null),
  /** Munição: quantas cenas dura cada pacote. null = pelo livro (ver `municao.ts`). */
  packUses: z.number().int().min(1).nullable().default(null),
  /** Munição: quantas já foram gastas do pacote aberto. */
  packSpent: z.number().int().min(0).default(0),
  /** Perícias que o item ajuda, à escolha (utensílio, vestimenta, função adicional). Ver `itensAutomaticos.ts`. */
  skillBonus: z.array(texto()).default([]),
  /** Quantas vezes foi usado hoje: os itens amaldiçoados pedem um teste cada vez mais difícil. */
  usesToday: z.number().int().min(0).default(0),
  /** O que o item guarda: cargas, PV ou PE. */
  charge: z.number().int().min(0).default(0),
  /** Granada dupla e remédio com emulsificante: o id do catálogo do segundo efeito. */
  second: texto(),
  /** Feito na hora: some no fim da cena. */
  temporary: z.boolean().default(false),
  /** Não conta no limite de itens da patente (O Crime Compensa). */
  offLimit: z.boolean().default(false),
  /** Selo paranormal: o ritual que ele guarda e o que quem fez sabia (ver `selos.ts`). */
  seal: z.object({ ritual: ritualSchema, easy: z.boolean().default(false), supreme: z.boolean().default(false) }).nullable().default(null),
  /** Entrada do catálogo que originou este registro ('' = criado à mão). */
  catalogId: texto(),
  /** Referência ao livro, ex.: "Livro básico, p. 124". */
  reference: texto(),
})

/** Vida temporária de uma fonte (ritual, poder ou escrita à mão). */
export const vidaTemporariaSchema = z.object({
  source: texto(),
  amount: z.number().int().min(0).default(0),
  /** Só segura dano balístico, de corte, de impacto ou de perfuração. */
  physical: z.boolean().default(false),
})

const marcas = () =>
  z.array(z.boolean()).length(3).default([false, false, false])

/** Um perigo que ainda vale (`perigos.ts`); também no token solto da mesa. */
export const perigoNaFichaSchema = z.object({
  key: texto(),
  stage: z.number().int().min(0).default(0),
  tests: z.number().int().min(0).default(0),
  passes: z.number().int().min(0).default(0),
  left: z.number().int().min(0).nullable().default(null),
  lost: z.number().int().min(0).default(0),
  conditions: z.array(texto()).default([]),
})

export const agenteSchema = z.object({
  id: z.string().min(1).default(novoId),
  ownerId: z.string().nullable().default(null),
  campaignId: z.string().nullable().default(null),
  ruleVersion: z.enum(['base', 'sobrevivendo']).default('base'),
  createdAt: z.string().default(() => new Date().toISOString()),
  updatedAt: z.string().default(() => new Date().toISOString()),
  /** Tema de cores da ficha ('' = o do site). Um valor desconhecido também vira ''. */
  theme: z.enum(['', ...CHAVES_TEMAS]).default('').catch(''),
  /** Afinidade com um elemento, a partir do NEX 50% ('' = não escolheu, 'nenhuma' = ficou sem). */
  affinity: z.enum(VALORES_AFINIDADE).default('').catch(''),
  info: z
    .object({
      name: texto(),
      player: texto(),
      origin: texto(),
      class: texto(),
      track: texto(),
      photoUrl: texto(),
      /** Parte da foto que aparece quando ela é cortada (ver `foto.ts`); null = o padrão de cada tela. */
      photoFocus: z
        .object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100), zoom: z.number().min(0).max(3) })
        .nullable()
        .default(null)
        .catch(null),
      /** Classe usada nas fórmulas de PV/PE/SAN (separada do texto livre "class"). */
      classCalc: z.enum(NOMES_CLASSES).default('Combatente'),
      /** Estágio do sobrevivente, de 1 a 5; 0 = nunca foi. Continua depois de virar outra classe (`sobrevivente.ts`). */
      stage: z.number().int().min(0).max(5).default(0).catch(0),
    })
    .prefault({}),
  /** Música tema (`musicaDaFicha.ts`): o trecho vai com a ficha, e os links são só do Spotify e do YouTube. */
  music: z
    .object({
      name: z.string().max(200).default('').catch(''),
      clip: z.string().regex(/^(data:audio\/|nuvem-imagem:)/).or(z.literal('')).default('').catch(''),
      spotify: z.string().max(300).regex(/^https:\/\/(open\.spotify\.com|spotify\.link|spotify\.app\.link)\//).or(z.literal('')).default('').catch(''),
      youtube: z.string().max(300).regex(/^https:\/\/www\.youtube\.com\//).or(z.literal('')).default('').catch(''),
    })
    .prefault({})
    .catch({ name: '', clip: '', spotify: '', youtube: '' }),
  attributes: z
    .object({ AGI: inteiro(1), FOR: inteiro(1), INT: inteiro(1), PRE: inteiro(1), VIG: inteiro(1) })
    .prefault({}),
  nex: z
    .number()
    .int()
    .refine((v) => OPCOES_NEX.includes(v), 'O NEX deve ser múltiplo de 5 entre 5 e 95, ou 99')
    .default(5),
  peLimitOverride: numeroOuNulo(),
  /** Pontos de possessão já gastos (trilha Possuído; `monstruoso.ts`). */
  possession: z.number().int().min(0).default(0).catch(0),
  /** Venenos, doenças e outros perigos que ainda valem (`perigos.ts`). */
  hazards: z
    .array(
      perigoNaFichaSchema,
    )
    .max(20)
    .default([])
    .catch([]),
  movement: z.object({ meters: numero(9) }).prefault({}),
  resources: z
    .object({ pv: recursoSchema, san: recursoSchema, pe: recursoSchema, pd: recursoSchema })
    .prefault({}),
  /** Sanidade perdida para sempre: sai do máximo calculado. */
  sanityLost: z.number().int().min(0).default(0),
  /** O que o interlúdio e a folga deixaram guardado: bônus para gastar em testes, até o fim da missão. */
  restBonuses: z
    .object({
      exercise: z.number().int().min(0).default(0),
      reading: z.number().int().min(0).default(0),
      /** Dados de tática (Tática de Abordagem) e quantos lados eles têm. */
      tactics: z.number().int().min(0).default(0),
      tacticsDie: z.number().int().min(6).max(12).default(6),
      /** +1d6 de um relacionamento bem cuidado na folga. */
      bond: z.number().int().min(0).default(0),
      /** O que a folga mudou no máximo de PE desta missão. */
      leisure: z.number().int().min(-99).max(99).default(0),
      /** Interesse pessoal com um problema a resolver; '' = nenhum. */
      trouble: z.enum(['', 'relacionamento', 'trabalho']).default(''),
      /** Perícia do manual lido, até o próximo interlúdio. */
      manual: texto(),
      /** Manual aprimorado: +5 na perícia. */
      manualPlus: z.boolean().default(false),
      /** Ensaio (trilha Performático): margem a mais nos ataques, até o próximo interlúdio. */
      rehearsal: z.number().int().min(0).max(4).default(0),
    })
    .prefault({}),
  /** Escolhas das habilidades de classe, usadas nas rolagens (ver `habilidadesClasse.ts`). */
  classChoices: z
    .object({
      /** Perito: as duas perícias. */
      expertSkills: z.array(chavePericia).default([]),
      /** Estudo Individual e Expansão de Repertório: os atributos. */
      studyAttributes: z.array(atributo).default([]),
      /** Aniquilador e Maestro de Arma: nome da arma favorita, igual ao do ataque. */
      favoriteWeapon: texto(),
    })
    .prefault({}),
  /** O que vale só até o fim da cena. */
  scene: z
    .object({
      /** Habilidades em uso, pelo nome simples; repetida = conta mais vezes. */
      effects: z.array(texto()).default([]),
      /** PE (ou PD) temporários: são gastos primeiro. */
      tempPe: z.number().int().min(0).default(0),
      /** PE (ou PD) temporários que não acabam com a cena: ficam até gastar. */
      lastingPe: z.number().int().min(0).default(0),
      /** Quantos já vieram das habilidades que têm um máximo por cena. */
      tempGained: z.number().int().min(0).default(0),
      /** Vida temporária: o dano gasta esta primeiro (ver `vidaTemporaria.ts`). */
      tempPv: z.array(vidaTemporariaSchema).default([]),
      /** Veneno passado em cada arma: id do ataque e chave de `perigos.ts`. */
      poisons: z.array(z.object({ attack: texto(), key: texto() })).max(20).default([]),
      /** Efeitos de medo já sofridos nesta cena (ver `medo.ts`). */
      fear: z.array(z.object({ effect: z.number().int().min(2).max(20), active: z.boolean().default(true) })).max(50).default([]),
      /** Entregou-se ao medo: falta recuperar Sanidade na rodada seguinte. */
      gaveIn: z.boolean().default(false),
    })
    .prefault({}),
  /** Condições: Morrendo / Enlouquecendo, cada uma com 3 marcas. */
  conditions: z
    .object({
      dying: z.boolean().default(false),
      deathMarks: marcas(),
      maddening: z.boolean().default(false),
      madnessMarks: marcas(),
      /** As outras condições ligadas: chaves de `condicoes.ts`. */
      active: z.array(z.string().min(1).max(40)).max(60).default([]),
    })
    .prefault({}),
  /** Regras opcionais (Sobrevivendo ao Horror). */
  optionalRules: z
    .object({
      /** Jogando sem Sanidade: troca SAN e PE por Determinação (PD). */
      determination: z.boolean().default(false),
      /** Teste de Ocultismo ao conjurar, com perda de Sanidade. O mestre pode exigir na campanha (`ritualTest`). */
      ritualTest: z.boolean().default(false),
      /** Conjuração complexa: rituais em três etapas, uma por rodada. */
      complexCasting: z.boolean().default(false),
      /** NEX & Experiência: nível separado do NEX. Por ora só guardado. */
      nexLevel: z.boolean().default(false),
      /** Medo em jogo: com 0 de Sanidade, efeitos de medo no lugar da insanidade. */
      fear: z.boolean().default(false),
      nexText: texto(),
    })
    .prefault({}),
  /** Preferências de compartilhamento (usadas quando houver versão online). */
  sharing: z
    .object({
      private: z.boolean().default(false),
      gmCanEdit: z.boolean().default(true),
      anyoneCanEdit: z.boolean().default(false),
    })
    .prefault({}),
  defense: z
    .object({
      equip: inteiro(0),
      other: inteiro(0),
      blockOverride: numeroOuNulo(),
      evadeOverride: numeroOuNulo(),
    })
    .prefault({}),
  protection: texto(),
  resistances: texto(),
  proficiencies: texto(),
  skills: z.object(formaPericias).prefault({}),
  attacks: z.array(ataqueSchema).default([]),
  abilities: z.array(habilidadeSchema).default([]),
  rituals: z
    .object({
      dt: numeroOuNulo(),
      list: z.array(ritualSchema.transform(corrigirDoCatalogo)).default([]),
      /** Rituais já conjurados e guardados, à espera da reação que os solta (conjuração complexa). */
      prepared: z.array(preparadoSchema).default([]),
    })
    .prefault({}),
  inventory: z
    .object({
      prestige: inteiro(0),
      rank: z.enum(PATENTES).default('Recruta'),
      creditLimit: z.enum(LIMITES_CREDITO).default('Baixo'),
      itemLimits: z
        .object({ I: inteiro(2), II: inteiro(0), III: inteiro(0), IV: inteiro(0) })
        .prefault({}),
      maxLoadOverride: numeroOuNulo(),
      items: z.array(itemSchema).default([]),
    })
    .prefault({}),
  description: z
    .object({
      notes: texto(),
      appearance: texto(),
      personality: texto(),
      history: texto(),
      goal: texto(),
    })
    .prefault({}),
  /** De onde a ficha veio, quando importada de outro sistema. */
  source: z
    .object({
      system: texto(),
      id: texto(),
      ownerUid: texto(),
      campaignId: texto(),
      importedAt: texto(),
    })
    .nullable()
    .default(null),
  /** Campos de outros sistemas sem equivalente aqui, guardados para não se perderem. */
  extras: z.record(z.string(), z.unknown()).default({}),
})

export type Agente = z.output<typeof agenteSchema>
export type Pericia = Agente['skills'][string]
export type Ataque = z.output<typeof ataqueSchema>
export type Habilidade = z.output<typeof habilidadeSchema>
export type Automacao = z.output<typeof automacaoSchema>
export type RitualPreparado = z.output<typeof preparadoSchema>
export type Ritual = z.output<typeof ritualSchema>
export type Item = z.output<typeof itemSchema>
export type VidaTemporaria = z.output<typeof vidaTemporariaSchema>
export type Arma = z.output<typeof armaSchema>
export type Modificacao = z.output<typeof modificacaoSchema>
export type DanoAdicional = z.output<typeof danoAdicionalSchema>
export type ChaveRecurso = 'pv' | 'san' | 'pe' | 'pd'

export const novoAtaque = (): Ataque => ataqueSchema.parse({})
export const novaHabilidade = (): Habilidade => habilidadeSchema.parse({})
export const novoRitual = (): Ritual => ritualSchema.parse({})
export const novoItem = (): Item => itemSchema.parse({})
export const novaArma = (): Arma => armaSchema.parse({})
export const novoDanoAdicional = (): DanoAdicional => danoAdicionalSchema.parse({})
export const novaModificacao = (): Modificacao => modificacaoSchema.parse({})
