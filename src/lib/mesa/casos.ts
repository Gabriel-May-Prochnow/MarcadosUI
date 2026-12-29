// O quadro do caso: notas, fotos, pessoas e perguntas presas por fios, como a parede de um investigador. Fica
// no aparelho do mestre; os jogadores recebem só o que está à vista. Puro, testado no Vitest.

import { z } from 'zod'

export const LARGURA_QUADRO = 3200
export const ALTURA_QUADRO = 2000
export const LIMITE_CASOS = 30
export const LIMITE_CARTOES = 200
export const LIMITE_FIOS = 400
export const LETRAS_CARTAO = 600
export const LETRAS_FIO = 60
export const LETRAS_CASO = 80

/** Os papéis do investigador. `pergunta` = o que a Ordem quer saber; `texto` do cartão é a resposta. */
export const TIPOS_CARTAO = [
  { chave: 'nota', nome: 'Pista' },
  { chave: 'pessoa', nome: 'Pessoa' },
  { chave: 'lugar', nome: 'Lugar' },
  { chave: 'pergunta', nome: 'Pergunta' },
] as const
/** O resto que se põe no quadro. `documento` = imagem ou página de PDF. */
export const TIPOS_LIVRES = [
  { chave: 'documento', nome: 'Documento' },
  { chave: 'texto', nome: 'Texto' },
  { chave: 'retangulo', nome: 'Retângulo' },
  { chave: 'circulo', nome: 'Círculo' },
] as const
export type TipoCartao = (typeof TIPOS_CARTAO | typeof TIPOS_LIVRES)[number]['chave']
const TIPOS = [...TIPOS_CARTAO, ...TIPOS_LIVRES]
export const nomeDoTipo = (t: TipoCartao) => TIPOS.find((x) => x.chave === t)!.nome
export const ehPapel = (t: TipoCartao) => TIPOS_CARTAO.some((x) => x.chave === t)
export const ehForma = (t: TipoCartao) => t === 'retangulo' || t === 'circulo'

/** Do papel ou da forma; no texto solto, da letra. '' = a do tipo. */
export const CORES_CARTAO = ['', 'branco', 'amarelo', 'verde', 'azul', 'rosa', 'vermelho', 'preto'] as const
export type CorCartao = (typeof CORES_CARTAO)[number]

/** Largura de um cartão novo. */
export const LARGURA_CARTAO = 220
export const LARGURAS = { min: 40, max: 1600 }
export const ALTURAS = { min: 24, max: 1600 }
export const LETRAS = { min: 8, max: 120 }

const id = z.string().min(1).max(40)
const x = z.number().min(0).max(LARGURA_QUADRO)
const y = z.number().min(0).max(ALTURA_QUADRO)
const tipo = z.enum(TIPOS.map((t) => t.chave) as [TipoCartao, ...TipoCartao[]])
const texto = z.string().max(LETRAS_CARTAO)
/** Hash na biblioteca do mestre. */
const imagem = z.string().regex(/^[0-9a-f]{64}$/).nullable()
const largura = z.number().min(LARGURAS.min).max(LARGURAS.max)
/** Só das formas; null = a do que está dentro. */
const altura = z.number().min(ALTURAS.min).max(ALTURAS.max).nullable()
/** Em graus, em torno do canto de cima, à esquerda. Null = um pouco torto, como papel preso à mão. */
const giro = z.number().min(-180).max(180).nullable()
const cor = z.enum(CORES_CARTAO)
/** Tamanho da letra. */
const letra = z.number().min(LETRAS.min).max(LETRAS.max)
/** Trancado: não sai do lugar, não muda de tamanho e não é apagado. */
const preso = z.boolean()

const cartao = z.object({
  id,
  tipo,
  titulo: z.string().max(LETRAS_CASO).default(''),
  texto: texto.default(''),
  imagem: imagem.default(null),
  x,
  y,
  largura: largura.default(LARGURA_CARTAO),
  altura: altura.default(null),
  giro: giro.default(null),
  cor: cor.default(''),
  letra: letra.default(16),
  preso: preso.default(false),
  /** Só o mestre vê. */
  oculto: z.boolean().default(false),
  /** Pergunta já respondida ou pista já resolvida. */
  feito: z.boolean().default(false),
  /** Quem escreveu; '' = mestre. */
  autor: z.string().max(40).default(''),
})
const fio = z.object({ id, de: id, ate: id, texto: z.string().max(LETRAS_FIO).default('') })

export const casoSchema = z.object({
  id,
  nome: z.string().max(LETRAS_CASO).default('Caso'),
  cartoes: z.array(cartao).max(LIMITE_CARTOES).default([]),
  fios: z.array(fio).max(LIMITE_FIOS).default([]),
})
export type Cartao = z.infer<typeof cartao>
export type Fio = z.infer<typeof fio>
export type Caso = z.infer<typeof casoSchema>

const estilo = z.object({ x, y, largura, altura, giro, cor, letra, preso }).partial()
export type EstiloCartao = z.infer<typeof estilo>

/** Uma mudança no quadro. É também o que o jogador manda ao mestre. */
export const mudancaSchema = z.discriminatedUnion('como', [
  z.object({ como: z.literal('criar'), ...cartao.omit({ autor: true }).shape }),
  z.object({ como: z.literal('mover'), id, x, y }),
  z.object({ como: z.literal('escrever'), id, tipo, titulo: z.string().max(LETRAS_CASO), texto }),
  z.object({ como: z.literal('estilo'), id, estilo }),
  z.object({ como: z.literal('imagem'), id, imagem }),
  /** Para a frente ou para trás dos outros; `lugar` = posição na lista, do fundo para a frente. */
  z.object({ como: z.literal('ordem'), id, lugar: z.number().int().min(0).max(LIMITE_CARTOES) }),
  z.object({ como: z.literal('marcar'), id, feito: z.boolean() }),
  /** Só o mestre. */
  z.object({ como: z.literal('esconder'), id, oculto: z.boolean() }),
  z.object({ como: z.literal('apagar'), id }),
  z.object({ como: z.literal('ligar'), id, de: id, ate: id }),
  z.object({ como: z.literal('escreverFio'), id, texto: z.string().max(LETRAS_FIO) }),
  z.object({ como: z.literal('cortar'), id }),
])
export type MudancaQuadro = z.infer<typeof mudancaSchema>

export const novoCaso = (id: string, nome: string): Caso => ({ id, nome: nome.trim().slice(0, LETRAS_CASO) || 'Caso', cartoes: [], fios: [] })

/** Como cada tipo começa. */
const COMECO: Partial<Record<TipoCartao, Partial<Cartao>>> = {
  documento: { largura: 320, giro: 0 },
  texto: { largura: 320, letra: 32, giro: 0 },
  retangulo: { largura: 260, altura: 160, giro: 0, cor: 'azul' },
  circulo: { largura: 180, altura: 180, giro: 0, cor: 'vermelho' },
}
export function criarCartao(id: string, tipo: TipoCartao, novo: Partial<Cartao> & { x: number; y: number }): MudancaQuadro & { como: 'criar' } {
  const { autor: _, ...k } = cartao.parse({ id, tipo, ...COMECO[tipo], ...novo })
  return { como: 'criar', ...k }
}

/**
 * Aplica a mudança e devolve o quadro novo, ou null se ela não vale. `quem` = nome do jogador (null = mestre):
 * ele mexe em tudo o que vê, e só não vê nem cria escondidos. O que está trancado só pode ser destrancado.
 */
export function mudarCaso(c: Caso, m: MudancaQuadro, quem: string | null): Caso | null {
  const achar = (id: string) => c.cartoes.find((k) => k.id === id && (quem === null || !k.oculto))
  const livre = (id: string) => {
    const k = achar(id)
    return k?.preso ? undefined : k
  }
  const trocar = (k: Cartao | undefined, novo: Partial<Cartao>): Caso | null => (k ? { ...c, cartoes: c.cartoes.map((o) => (o === k ? { ...k, ...novo } : o)) } : null)
  const trocarFio = (id: string, fios: (f: Fio) => Fio[]): Caso | null => {
    const f = c.fios.find((f) => f.id === id)
    return f && achar(f.de) && achar(f.ate) ? { ...c, fios: c.fios.flatMap((x) => (x === f ? fios(x) : x)) } : null
  }
  if (m.como === 'criar') {
    if (c.cartoes.length >= LIMITE_CARTOES || c.cartoes.some((k) => k.id === m.id)) return null
    const { como: _, ...novo } = m
    return { ...c, cartoes: [...c.cartoes, { ...novo, oculto: quem === null && novo.oculto, autor: quem ?? '' }] }
  }
  if (m.como === 'mover') return trocar(livre(m.id), { x: m.x, y: m.y })
  if (m.como === 'escrever') return trocar(achar(m.id), { tipo: m.tipo, titulo: m.titulo, texto: m.texto })
  if (m.como === 'estilo') return trocar(m.estilo.preso === undefined ? livre(m.id) : achar(m.id), m.estilo)
  if (m.como === 'imagem') return trocar(achar(m.id), { imagem: m.imagem })
  if (m.como === 'marcar') return trocar(achar(m.id), { feito: m.feito })
  if (m.como === 'esconder') return quem === null ? trocar(achar(m.id), { oculto: m.oculto }) : null
  if (m.como === 'ordem') {
    const k = livre(m.id)
    if (!k) return null
    const outros = c.cartoes.filter((o) => o !== k)
    return { ...c, cartoes: outros.toSpliced(m.lugar, 0, k) }
  }
  if (m.como === 'apagar') {
    const k = livre(m.id)
    return k ? { ...c, cartoes: c.cartoes.filter((o) => o !== k), fios: c.fios.filter((f) => f.de !== k.id && f.ate !== k.id) } : null
  }
  if (m.como === 'ligar') {
    if (m.de === m.ate || !achar(m.de) || !achar(m.ate) || c.fios.length >= LIMITE_FIOS || c.fios.some((f) => f.id === m.id)) return null
    if (c.fios.some((f) => (f.de === m.de && f.ate === m.ate) || (f.de === m.ate && f.ate === m.de))) return null
    return { ...c, fios: [...c.fios, { id: m.id, de: m.de, ate: m.ate, texto: '' }] }
  }
  return trocarFio(m.id, (f) => (m.como === 'cortar' ? [] : [{ ...f, texto: m.texto }]))
}

/** O que desfaz a mudança, olhando o quadro de antes dela. */
export function inversa(c: Caso, m: MudancaQuadro): MudancaQuadro[] {
  const deVolta = (f: Fio): MudancaQuadro[] => [{ como: 'ligar', id: f.id, de: f.de, ate: f.ate }, ...(f.texto ? [{ como: 'escreverFio' as const, id: f.id, texto: f.texto }] : [])]
  if (m.como === 'criar') return [{ como: 'apagar', id: m.id }]
  if (m.como === 'ligar') return [{ como: 'cortar', id: m.id }]
  if (m.como === 'cortar' || m.como === 'escreverFio') {
    const f = c.fios.find((f) => f.id === m.id)
    return !f ? [] : m.como === 'cortar' ? deVolta(f) : [{ ...m, texto: f.texto }]
  }
  const lugar = c.cartoes.findIndex((k) => k.id === m.id)
  const k = c.cartoes[lugar]
  if (!k) return []
  if (m.como === 'mover') return [{ ...m, x: k.x, y: k.y }]
  if (m.como === 'escrever') return [{ ...m, tipo: k.tipo, titulo: k.titulo, texto: k.texto }]
  if (m.como === 'estilo') return [{ ...m, estilo: Object.fromEntries(Object.keys(m.estilo).map((c) => [c, k[c as keyof EstiloCartao]])) }]
  if (m.como === 'imagem') return [{ ...m, imagem: k.imagem }]
  if (m.como === 'marcar') return [{ ...m, feito: k.feito }]
  if (m.como === 'esconder') return [{ ...m, oculto: k.oculto }]
  if (m.como === 'ordem') return [{ ...m, lugar }]
  const { autor: _, ...igual } = k
  return [{ como: 'criar', ...igual }, { como: 'ordem', id: k.id, lugar }, ...c.fios.filter((f) => f.de === k.id || f.ate === k.id).flatMap(deVolta)]
}

/** Como o quadro vai para os jogadores: sem os escondidos nem os fios que levam a eles. */
export function casoParaJogadores(c: Caso): Caso {
  const cartoes = c.cartoes.filter((k) => !k.oculto)
  const tem = new Set(cartoes.map((k) => k.id))
  return { ...c, cartoes, fios: c.fios.filter((f) => tem.has(f.de) && tem.has(f.ate)) }
}

/** Tamanho de um papel ainda sem nada escrito, para achar lugar. */
const TAMANHO = { largura: LARGURA_CARTAO, altura: 180 }
const VAO = 20

/** O lugar livre mais perto de `perto` para algo de um tamanho, sem ficar em cima dos outros. */
export function lugarLivre(c: Caso, perto = { x: 80, y: 80 }, { largura, altura } = TAMANHO, altoDe: (k: Cartao) => number = (k) => k.altura ?? TAMANHO.altura): { x: number; y: number } {
  const livre = (p: { x: number; y: number }) => !c.cartoes.some((k) => p.x < k.x + k.largura + VAO && k.x < p.x + largura + VAO && p.y < k.y + altoDe(k) + VAO && k.y < p.y + altura + VAO)
  const [maxX, maxY] = [Math.max(0, LARGURA_QUADRO - largura), Math.max(0, ALTURA_QUADRO - altura)]
  const dentro = (p: { x: number; y: number }) => ({ x: Math.max(0, Math.min(maxX, p.x)), y: Math.max(0, Math.min(maxY, p.y)) })
  const PASSO = 60
  for (let anel = 0; anel * PASSO <= LARGURA_QUADRO; anel++) {
    const volta: { x: number; y: number }[] = []
    for (let l = -anel; l <= anel; l++)
      for (let k = -anel; k <= anel; k += Math.abs(l) === anel || !anel ? 1 : 2 * anel) volta.push({ x: perto.x + k * PASSO, y: perto.y + l * PASSO })
    // No mesmo anel, primeiro o que está ao lado, e de preferência à direita e para baixo.
    volta.sort((a, b) => Math.hypot(a.x - perto.x, a.y - perto.y) - Math.hypot(b.x - perto.x, b.y - perto.y) || b.x + b.y - a.x - a.y)
    const p = volta.find((p) => p.x >= 0 && p.y >= 0 && p.x <= maxX && p.y <= maxY && livre(p))
    if (p) return p
  }
  return dentro(perto)
}
