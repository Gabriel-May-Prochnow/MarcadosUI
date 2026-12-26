// Aparência ("skin") dos dados 3D. Só cores e um acabamento, desenhado na hora por quem vê: nenhuma
// imagem é baixada, e a aparência de cada pessoa cabe numa mensagem da mesa. Puro, testado no Vitest.

import { z } from 'zod'
import type { Tema } from '../temas'
import { FALHAS, VITORIAS, type Critico, type Falha, type Vitoria } from './criticos'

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
export const imagensDaPele = (p: Pele): string[] => [p.imagem?.id, p.um, p.vinte].filter((id) => id !== undefined)
export const arquivosDaPele = (p: Pele): string[] => [...(p.som ? [p.som.id] : []), ...imagensDaPele(p)]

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

/** 'tema' = acompanha o tema da tela; 'minha' = cores escolhidas pela pessoa. */
export type Escolha = 'tema' | 'minha' | (typeof PELES)[number]['chave']

export type Trocavel = Critico | 'timbre'

export interface Preferencias {
  ligado: boolean
  /** Som dos dados, com ou sem o 3D, e o volume dele (0 a 1). */
  som: boolean
  volume: number
  escolha: Escolha
  minha: Pele
  /** Som próprio, com o nome do arquivo (que nunca sai do aparelho). Vale com qualquer aparência. */
  proprio: (NonNullable<Pele['som']> & { nome: string }) | null
  /** Som e animações trocados pela pessoa, para cada aparência; sem troca, valem os do próprio dado. */
  trocas: Partial<Record<Escolha, Pick<Pele, Trocavel>>>
}

export const ehEscolha = (v: unknown): v is Escolha => v === 'tema' || v === 'minha' || PELES.some((p) => p.chave === v)

/** Lê o que ficou guardado no aparelho; o que estiver faltando ou estragado volta ao padrão. */
export function lerPreferencias(texto: string | null, ligadoPadrao: boolean): Preferencias {
  let v: Record<string, unknown> = {}
  try {
    const lido: unknown = JSON.parse(texto ?? '{}')
    if (lido && typeof lido === 'object') v = lido as Record<string, unknown>
  } catch {
    // Texto estragado: tudo no padrão.
  }
  const minha = peleSchema.safeParse(v.minha)
  const trocas: Preferencias['trocas'] = {}
  for (const [k, c] of Object.entries(v.trocas ?? {})) if (ehEscolha(k)) trocas[k] = peleSchema.pick({ timbre: true, vitoria: true, falha: true }).safeParse(c).data
  const proprio = z.object({ ...peleSchema.shape.som.unwrap().shape, nome: z.string() }).safeParse(v.proprio)
  return {
    ligado: typeof v.ligado === 'boolean' ? v.ligado : ligadoPadrao,
    som: typeof v.som === 'boolean' ? v.som : true,
    volume: typeof v.volume === 'number' && v.volume > 0 && v.volume <= 1 ? v.volume : 0.7,
    escolha: ehEscolha(v.escolha) ? v.escolha : 'tema',
    minha: minha.success ? minha.data : { ...DO_TEMA.sangue },
    proprio: proprio.success ? proprio.data : null,
    trocas,
  }
}

/** A aparência escolhida, ainda com o som e as animações dela. */
export const peleSemTrocas = (p: Pick<Preferencias, 'escolha' | 'minha'>, tema: Tema): Pele =>
  p.escolha === 'minha' ? p.minha : (PELES.find((x) => x.chave === p.escolha)?.pele ?? peleDoTema(tema))

export function peleEscolhida(p: Omit<Preferencias, 'ligado' | 'som' | 'volume'>, tema: Tema): Pele {
  const pele = peleSemTrocas(p, tema)
  const trocas = p.trocas[p.escolha]
  return {
    ...pele,
    timbre: trocas?.timbre ?? timbreDe(pele),
    vitoria: trocas?.vitoria ?? animacaoDe(pele, 'vitoria'),
    falha: trocas?.falha ?? animacaoDe(pele, 'falha'),
    ...(p.proprio && { som: { id: p.proprio.id, uma: p.proprio.uma } }),
  }
}
