// Aparência ("skin") dos dados 3D. Só cores e um acabamento, desenhado na hora por quem vê: nenhuma
// imagem é baixada, e a aparência de cada pessoa cabe numa mensagem da mesa. Puro, testado no Vitest.

import { z } from 'zod'
import type { Tema } from '../temas'
import { FALHAS, VITORIAS, type Critico, type Falha, type Lance, type Vitoria } from './criticos'

export const ACABAMENTOS = [
  { chave: 'liso', nome: 'Resina' },
  { chave: 'marmore', nome: 'Mármore' },
  { chave: 'metal', nome: 'Metal' },
  { chave: 'cristal', nome: 'Cristal' },
  { chave: 'neon', nome: 'Neon' },
  { chave: 'fosco', nome: 'Pedra' },
] as const
export type Acabamento = (typeof ACABAMENTOS)[number]['chave']

/** Som das batidas. Os seis primeiros são os dos materiais, com a mesma chave. */
export const TIMBRES = [
  { chave: 'liso', nome: 'Resina' },
  { chave: 'marmore', nome: 'Mármore' },
  { chave: 'metal', nome: 'Metal' },
  { chave: 'cristal', nome: 'Cristal' },
  { chave: 'neon', nome: 'Neon' },
  { chave: 'fosco', nome: 'Pedra' },
  { chave: 'sangue', nome: 'Sangue' },
  { chave: 'osso', nome: 'Osso' },
  { chave: 'tumba', nome: 'Tumba' },
  { chave: 'sino', nome: 'Sino antigo' },
  { chave: 'sussurro', nome: 'Sussurro' },
  { chave: 'agua', nome: 'Água' },
  { chave: 'acido', nome: 'Ácido' },
  { chave: 'moedas', nome: 'Moedas' },
  { chave: 'madeira', nome: 'Madeira' },
] as const
export type Timbre = (typeof TIMBRES)[number]['chave']

const arquivo = z.string().regex(/^[0-9a-f]{64}$/)
const cor = z.string().regex(/^#[0-9a-f]{6}$/i)

export const peleSchema = z.object({
  corpo: cor,
  /** Segunda cor: veios, brilho de dentro ou contorno, conforme o acabamento. */
  veio: cor,
  numero: cor,
  acabamento: z.enum(ACABAMENTOS.map((a) => a.chave) as [Acabamento, ...Acabamento[]]),
  /** Som das batidas; sem ele, o do material. */
  timbre: z.enum(TIMBRES.map((t) => t.chave) as [Timbre, ...Timbre[]]).optional().catch(undefined),
  /** Arquivo de som da pessoa, no lugar do que o dado faz. Vai à parte. */
  som: z.object({ id: arquivo, /** Toca uma vez por jogada, e não a cada batida. */ uma: z.boolean() }).optional(),
  /** Arquivos de som da pessoa para o 20, o crítico da arma e o 1. */
  somVitoria: arquivo.optional(),
  somCritico: arquivo.optional(),
  somFalha: arquivo.optional(),
  /** Imagem que cobre o dado: repetida em cada face ou uma só no dado inteiro. */
  imagem: z.object({ id: arquivo, modo: z.enum(['faces', 'inteiro']) }).optional(),
  /** Imagens no lugar do 1 e do 20 do d20. */
  um: arquivo.optional(),
  vinte: arquivo.optional(),
  /** Animações do 20 e do 1 no d20. Uma que esta versão não conheça fica de fora. */
  vitoria: z.enum(VITORIAS.map((v) => v.chave) as [Vitoria, ...Vitoria[]]).optional().catch(undefined),
  falha: z.enum(FALHAS.map((f) => f.chave) as [Falha, ...Falha[]]).optional().catch(undefined),
})
export type Pele = z.infer<typeof peleSchema>

/** Arquivos que esta aparência usa. */
export const imagensDaPele = (p: Partial<Pele>): string[] => [p.imagem?.id, p.um, p.vinte].filter((id) => id !== undefined)
export const sonsDaPele = (p: Partial<Pele>): string[] => [p.som?.id, p.somVitoria, p.somCritico, p.somFalha].filter((id) => id !== undefined)
export const arquivosDaPele = (p: Partial<Pele>): string[] => [...sonsDaPele(p), ...imagensDaPele(p)]

export const SOM_DO_LANCE = { vitoria: 'somVitoria', critico: 'somCritico', falha: 'somFalha' } as const satisfies Record<Lance, keyof Pele>

/** Animações de quem não escolheu nenhuma: as que combinam com o material. */
const DO_MATERIAL: Record<Acabamento, { vitoria: Vitoria; falha: Falha }> = {
  liso: { vitoria: 'fogos', falha: 'rachadura' },
  marmore: { vitoria: 'espiral', falha: 'rachadura' },
  metal: { vitoria: 'luz', falha: 'rachadura' },
  cristal: { vitoria: 'cristais', falha: 'estilhacos' },
  neon: { vitoria: 'raios', falha: 'curto' },
  fosco: { vitoria: 'chamas', falha: 'cinzas' },
}
export const timbreDe = (p: Pele): Timbre => p.timbre ?? p.acabamento
export const animacaoDe = <C extends Critico>(p: Pele, critico: C): NonNullable<Pele[C]> => (p[critico] ?? DO_MATERIAL[p.acabamento][critico]) as NonNullable<Pele[C]>

/** Dados de cada elemento, usados também por quem escolhe "Igual ao tema". */
const DO_TEMA: Record<Tema, Pele> = {
  sangue: { corpo: '#8c0f18', veio: '#2a0205', numero: '#ffe9e2', acabamento: 'marmore', timbre: 'sangue', vitoria: 'pulso', falha: 'sangue' },
  morte: { corpo: '#17171a', veio: '#8b8b90', numero: '#ffffff', acabamento: 'marmore', timbre: 'tumba', vitoria: 'espiral', falha: 'cinzas' },
  conhecimento: { corpo: '#d9a226', veio: '#7a4d05', numero: '#2b1800', acabamento: 'metal', timbre: 'sino', vitoria: 'ritual', falha: 'rachadura' },
  energia: { corpo: '#1c0b38', veio: '#35f0d0', numero: '#e58bff', acabamento: 'neon', vitoria: 'raios', falha: 'curto' },
  medo: { corpo: '#7fb4f0', veio: '#f2f8ff', numero: '#0b2350', acabamento: 'cristal', timbre: 'sussurro', vitoria: 'cristais', falha: 'trevas' },
}

export const peleDoTema = (t: Tema): Pele => DO_TEMA[t]

export const PELES = [
  { chave: 'sangue', nome: 'Sangue', pele: DO_TEMA.sangue },
  { chave: 'morte', nome: 'Morte', pele: DO_TEMA.morte },
  { chave: 'conhecimento', nome: 'Conhecimento', pele: DO_TEMA.conhecimento },
  { chave: 'energia', nome: 'Energia', pele: DO_TEMA.energia },
  { chave: 'medo', nome: 'Medo', pele: DO_TEMA.medo },
  { chave: 'osso', nome: 'Osso', pele: { corpo: '#e3d5b4', veio: '#a08555', numero: '#3a1f10', acabamento: 'fosco', timbre: 'osso', vitoria: 'chamas', falha: 'cinzas' } },
  { chave: 'prata', nome: 'Prata', pele: { corpo: '#c3c9d2', veio: '#5d6673', numero: '#14181f', acabamento: 'metal', vitoria: 'luz', falha: 'rachadura' } },
  { chave: 'esmeralda', nome: 'Esmeralda', pele: { corpo: '#0f9d58', veio: '#b8ffd8', numero: '#ffffff', acabamento: 'cristal', vitoria: 'cristais', falha: 'estilhacos' } },
  { chave: 'ametista', nome: 'Ametista', pele: { corpo: '#7a3fc4', veio: '#efd9ff', numero: '#ffffff', acabamento: 'cristal', vitoria: 'ritual', falha: 'trevas' } },
  { chave: 'oceano', nome: 'Oceano', pele: { corpo: '#0d4f8b', veio: '#6fd6e8', numero: '#ffffff', acabamento: 'marmore', timbre: 'agua', vitoria: 'espiral', falha: 'estilhacos' } },
  { chave: 'toxico', nome: 'Tóxico', pele: { corpo: '#10210a', veio: '#8dff2f', numero: '#d8ff9e', acabamento: 'neon', timbre: 'acido', vitoria: 'raios', falha: 'curto' } },
  { chave: 'ouro', nome: 'Ouro', pele: { corpo: '#ffe27d', veio: '#9a5a08', numero: '#3a1c00', acabamento: 'metal', timbre: 'moedas', vitoria: 'ouro', falha: 'rachadura' } },
  { chave: 'cobre', nome: 'Cobre', pele: { corpo: '#e98a5b', veio: '#54200f', numero: '#2b0d04', acabamento: 'metal', vitoria: 'chamas', falha: 'cinzas' } },
  { chave: 'aco-negro', nome: 'Aço negro', pele: { corpo: '#5a616d', veio: '#0c0d11', numero: '#f1f3f7', acabamento: 'metal', vitoria: 'espiral', falha: 'trevas' } },
  { chave: 'titanio', nome: 'Titânio', pele: { corpo: '#6fa8ff', veio: '#46208c', numero: '#ffffff', acabamento: 'metal', vitoria: 'luz', falha: 'curto' } },
  { chave: 'carmesim', nome: 'Carmesim', pele: { corpo: '#f0394a', veio: '#3d0010', numero: '#ffe7c2', acabamento: 'metal', vitoria: 'chamas', falha: 'sangue' } },
  { chave: 'classico', nome: 'Clássico', pele: { corpo: '#f3f1ea', veio: '#d5d1c4', numero: '#151515', acabamento: 'liso', vitoria: 'fogos', falha: 'rachadura' } },
] as const satisfies readonly { chave: string; nome: string; pele: Pele }[]

/** 'tema' = acompanha o tema da tela; 'minha' = o que a pessoa está montando; 'meu-…' = um que ela salvou. */
export type Escolha = 'tema' | 'minha' | `meu-${string}` | (typeof PELES)[number]['chave']

/** O que a pessoa troca num dado pronto sem ele virar um personalizado. */
const trocavel = peleSchema.pick({ timbre: true, vitoria: true, falha: true, som: true, somVitoria: true, somCritico: true, somFalha: true })
export type Trocas = z.infer<typeof trocavel>

const salvoSchema = z.object({ id: z.templateLiteral(['meu-', z.string().min(1)]), nome: z.string().trim().min(1), pele: peleSchema })
/** Dado personalizado que a pessoa guardou com um nome (que nunca sai do aparelho). */
export type DadoSalvo = z.infer<typeof salvoSchema>
export const LIMITE_SALVOS = 30
export const LIMITE_NOME = 30

export interface Preferencias {
  ligado: boolean
  /** Som dos dados, com ou sem o 3D, e o volume dele (0 a 1). */
  som: boolean
  volume: number
  escolha: Escolha
  minha: Pele
  salvos: DadoSalvo[]
  /** Som e animações trocados nos dados prontos; sem troca, valem os do próprio dado. */
  trocas: Partial<Record<Escolha, Trocas>>
  /** Nome dos arquivos de som, que nunca sai do aparelho. */
  nomes: Record<string, string>
}

/** Os da pessoa mudam por dentro; os prontos ficam como são, com as trocas à parte. */
export const ehDaPessoa = (e: Escolha) => e === 'minha' || e.startsWith('meu-')
const ehPronto = (v: unknown): v is Escolha => v === 'tema' || PELES.some((p) => p.chave === v)

/** Lê o que ficou guardado no aparelho; o que estiver faltando ou estragado volta ao padrão. */
export function lerPreferencias(texto: string | null, ligadoPadrao: boolean): Preferencias {
  let v: Record<string, unknown> = {}
  try {
    const lido: unknown = JSON.parse(texto ?? '{}')
    if (lido && typeof lido === 'object') v = lido as Record<string, unknown>
  } catch {
    // Texto estragado: tudo no padrão.
  }
  const lida = peleSchema.safeParse(v.minha)
  let minha: Pele = lida.success ? lida.data : { ...DO_TEMA.sangue }
  const salvos = (Array.isArray(v.salvos) ? v.salvos : []).flatMap((d) => salvoSchema.safeParse(d).data ?? []).slice(0, LIMITE_SALVOS)
  const escolha = ehPronto(v.escolha) || v.escolha === 'minha' || salvos.some((d) => d.id === v.escolha) ? (v.escolha as Escolha) : 'tema'
  const trocas: Preferencias['trocas'] = {}
  for (const [k, c] of Object.entries(v.trocas ?? {})) {
    const lidas = trocavel.safeParse(c).data
    if (!lidas) continue
    if (ehPronto(k)) trocas[k] = lidas
    // Até 26/12/2026 as trocas do personalizado também ficavam à parte, e o som próprio valia para todos.
    else if (k === 'minha') minha = { ...minha, ...definidas(lidas) }
  }
  const nomes = z.record(arquivo, z.string()).safeParse(v.nomes).data ?? {}
  const proprio = z.object({ ...peleSchema.shape.som.unwrap().shape, nome: z.string() }).safeParse(v.proprio).data
  if (proprio) {
    const som = { id: proprio.id, uma: proprio.uma }
    nomes[proprio.id] = proprio.nome
    if (escolha === 'minha') minha = { ...minha, som }
    else trocas[escolha] = { ...trocas[escolha], som }
  }
  return {
    ligado: typeof v.ligado === 'boolean' ? v.ligado : ligadoPadrao,
    som: typeof v.som === 'boolean' ? v.som : true,
    volume: typeof v.volume === 'number' && v.volume > 0 && v.volume <= 1 ? v.volume : 0.7,
    escolha,
    minha,
    salvos,
    trocas,
    nomes,
  }
}

/** Sem os campos vazios, que apagariam os do dado ao juntar. */
const definidas = (t: Trocas) => Object.fromEntries(Object.entries(t).filter(([, v]) => v !== undefined)) as Trocas

type Escolhida = Pick<Preferencias, 'escolha' | 'minha' | 'salvos' | 'trocas'>

/** O dado escolhido, ainda sem as trocas. */
export const peleSemTrocas = (p: Omit<Escolhida, 'trocas'>, tema: Tema): Pele =>
  p.escolha === 'minha' ? p.minha : (p.salvos.find((d) => d.id === p.escolha)?.pele ?? PELES.find((x) => x.chave === p.escolha)?.pele ?? peleDoTema(tema))

export function peleEscolhida(p: Escolhida, tema: Tema): Pele {
  const pele: Pele = { ...peleSemTrocas(p, tema), ...definidas(p.trocas[p.escolha] ?? {}) }
  return { ...pele, timbre: timbreDe(pele), vitoria: animacaoDe(pele, 'vitoria'), falha: animacaoDe(pele, 'falha') }
}
