// Motor de dados: expressões (2d6+3), testes de perícia (pool de d20) e ataques.
// O gerador aleatório é injetável para os testes automáticos.

export type Aleatorio = () => number // número em [0, 1)

export const aleatorioPadrao: Aleatorio = () =>
  crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32

export interface Dado {
  valor: number
  lados: number
  mantido: boolean
}

export class ErroExpressao extends Error {}

type Termo =
  | { sinal: 1 | -1; tipo: 'dado'; quantidade: number; lados: number }
  | { sinal: 1 | -1; tipo: 'numero'; valor: number }

const MAX_DADOS = 100
const MAX_LADOS = 1000
const MAX_POOL_TESTE = 20

export function rolarDado(lados: number, aleatorio: Aleatorio = aleatorioPadrao): number {
  return Math.floor(aleatorio() * lados) + 1
}

/** Lê uma expressão como "2d6+3", "d20-1" ou "1d8+1d6+2". */
export function lerExpressao(expressao: string): Termo[] {
  if (/[\dd]\s+[\dd]/i.test(expressao)) {
    throw new ErroExpressao('Separe os termos com + ou -, por exemplo 2d6+3.')
  }
  const limpa = expressao.replace(/\s+/g, '').toLowerCase()
  if (!limpa) throw new ErroExpressao('Digite uma expressão, por exemplo 2d6+3.')

  const termos: Termo[] = []
  const padrao = /([+-]?)(?:(\d*)d(\d+)|(\d+))/y
  let posicao = 0
  while (posicao < limpa.length) {
    padrao.lastIndex = posicao
    const m = padrao.exec(limpa)
    if (!m || (posicao > 0 && !m[1])) {
      throw new ErroExpressao(`Expressão inválida perto de "${limpa.slice(posicao)}".`)
    }
    const sinal = m[1] === '-' ? -1 : 1
    if (m[3] !== undefined) {
      const quantidade = m[2] ? Number(m[2]) : 1
      const lados = Number(m[3])
      if (quantidade < 1 || quantidade > MAX_DADOS) {
        throw new ErroExpressao(`Use de 1 a ${MAX_DADOS} dados por grupo.`)
      }
      if (lados < 2 || lados > MAX_LADOS) {
        throw new ErroExpressao(`Dados devem ter de 2 a ${MAX_LADOS} lados.`)
      }
      termos.push({ sinal, tipo: 'dado', quantidade, lados })
    } else {
      termos.push({ sinal, tipo: 'numero', valor: Number(m[4]) })
    }
    posicao = padrao.lastIndex
  }
  return termos
}

export function expressaoValida(expressao: string): boolean {
  try {
    lerExpressao(expressao)
    return true
  } catch {
    return false
  }
}

export interface ResultadoExpressao {
  dados: Dado[]
  modificador: number
  total: number
  /** Ex.: "[4, 2]+3 = 9". */
  detalhe: string
}

export interface OpcoesExpressao {
  /** Multiplica a quantidade de dados (crítico). */
  multiplicador?: number
  /** Soma um valor fixo ao resultado (ex.: atributo de dano). */
  bonus?: number
  aleatorio?: Aleatorio
}

export function rolarExpressao(expressao: string, opcoes: OpcoesExpressao = {}): ResultadoExpressao {
  const { multiplicador = 1, bonus = 0, aleatorio = aleatorioPadrao } = opcoes
  const dados: Dado[] = []
  let somaDados = 0
  let modificador = bonus
  for (const termo of lerExpressao(expressao)) {
    if (termo.tipo === 'numero') {
      modificador += termo.sinal * termo.valor
      continue
    }
    const quantidade = Math.min(termo.quantidade * multiplicador, MAX_DADOS * 4)
    for (let i = 0; i < quantidade; i++) {
      const valor = rolarDado(termo.lados, aleatorio)
      dados.push({ valor, lados: termo.lados, mantido: true })
      somaDados += termo.sinal * valor
    }
  }
  const total = somaDados + modificador
  return { dados, modificador, total, detalhe: formatarDetalhe(dados, modificador, total) }
}

export interface ResultadoTeste {
  dados: Dado[]
  /** Valor do d20 mantido. */
  natural: number
  bonus: number
  total: number
  detalhe: string
}

/**
 * Teste de atributo/perícia: rola tantos d20 quanto o atributo e fica com o maior.
 * Atributo 0 ou menor: rola 2d20 e fica com o menor.
 */
export function rolarTeste(
  valorAtributo: number,
  bonus: number,
  aleatorio: Aleatorio = aleatorioPadrao,
): ResultadoTeste {
  const desvantagem = valorAtributo <= 0
  const quantidade = desvantagem ? 2 : Math.min(valorAtributo, MAX_POOL_TESTE)
  const valores = Array.from({ length: quantidade }, () => rolarDado(20, aleatorio))
  const escolhido = desvantagem ? Math.min(...valores) : Math.max(...valores)
  const indice = valores.indexOf(escolhido)
  const dados = valores.map((valor, i) => ({ valor, lados: 20, mantido: i === indice }))
  const total = escolhido + bonus
  return { dados, natural: escolhido, bonus, total, detalhe: formatarDetalhe(dados, bonus, total) }
}

/** Formato do detalhe: "[9d, 19, 8d]+19 = 38" ("d" marca dado descartado). */
export function formatarDetalhe(dados: Dado[], modificador: number, total: number): string {
  const lista = dados.length ? `[${dados.map((d) => `${d.valor}${d.mantido ? '' : 'd'}`).join(', ')}]` : ''
  const mod = modificador === 0 ? '' : modificador > 0 ? `+${modificador}` : `${modificador}`
  return `${lista}${mod || (lista ? '' : '0')} = ${total}`
}

export interface DadosAtaque {
  valorAtributoPericia: number
  bonusPericia: number
  ataqueBonus: number
  dano: string
  danoExtra?: string
  valorAtributoDano: number
  margemCritico: number
  multiplicadorCritico: number
  /** Danos adicionais somados ao dano. Texto ou sem `multiplica`: não multiplicam no crítico. */
  danosAdicionais?: (string | { expressao: string; multiplica?: boolean; tipo?: string })[]
  /** Tipo do dano principal (e do extra). */
  tipoDano?: string
  /** Dados a mais (ou a menos) no teste de ataque. */
  dadosAtaque?: number
  /** No crítico, os dados de dano saem no máximo (Atirar para Matar). */
  maximoNoCritico?: boolean
  /** Tabela de dano: rola 1dN e usa a entrada sorteada no lugar de `dano`. */
  tabelaDano?: string[]
}

export interface ParteDano {
  valor: number
  tipo: string
}

export interface ResultadoAtaque {
  ataque: ResultadoTeste
  dano: ResultadoExpressao
  critico: boolean
  /** O dano separado por tipo ('' = sem tipo), na ordem em que foi rolado. */
  partes: ParteDano[]
  /** Entrada sorteada da tabela de dano, quando houver. */
  tabela?: { valor: number; lados: number; dano: string }
}

/** Rola ataque e dano juntos. No crítico, os dados de dano são multiplicados (o bônus fixo não). */
export function rolarAtaque(d: DadosAtaque, aleatorio: Aleatorio = aleatorioPadrao): ResultadoAtaque {
  const ataque = rolarTeste(d.valorAtributoPericia + (d.dadosAtaque ?? 0), d.bonusPericia + d.ataqueBonus, aleatorio)
  const critico = ataque.natural >= d.margemCritico
  const multiplicador = critico ? Math.max(1, d.multiplicadorCritico) : 1
  const doDano: Aleatorio = critico && d.maximoNoCritico ? () => 1 - Number.EPSILON : aleatorio
  const opcoes = (d.tabelaDano ?? []).map((e) => e.trim()).filter(Boolean)
  let tabela: ResultadoAtaque['tabela']
  let base = d.dano
  if (opcoes.length) {
    const valor = rolarDado(opcoes.length, aleatorio)
    base = opcoes[valor - 1]
    tabela = { valor, lados: opcoes.length, dano: base }
  }
  const extra = d.danoExtra?.trim() ?? ''
  const expressao = !extra ? base : /^[+-]/.test(extra) ? `${base}${extra}` : `${base}+${extra}`
  const principal = rolarExpressao(expressao, { multiplicador, bonus: d.valorAtributoDano, aleatorio: doDano })
  const adicionais = (d.danosAdicionais ?? [])
    .map((e) => (typeof e === 'string' ? { expressao: e.trim(), multiplica: false, tipo: '' } : { ...e, expressao: e.expressao.trim() }))
    .filter((e) => e.expressao && e.expressao !== '0')
    .map((e) => ({ tipo: e.tipo ?? '', ...rolarExpressao(e.expressao, { multiplicador: e.multiplica ? multiplicador : 1, aleatorio: doDano }) }))
  const partes = [{ valor: principal.total, tipo: d.tipoDano ?? '' }, ...adicionais.map((r) => ({ valor: r.total, tipo: r.tipo }))]
  const resultado = { ataque, critico, partes, ...(tabela ? { tabela } : {}) }
  if (!adicionais.length) return { ...resultado, dano: principal }

  const dados = [principal, ...adicionais].flatMap((r) => r.dados)
  const modificador = [principal, ...adicionais].reduce((s, r) => s + r.modificador, 0)
  const total = [principal, ...adicionais].reduce((s, r) => s + r.total, 0)
  return { ...resultado, dano: { dados, modificador, total, detalhe: formatarDetalhe(dados, modificador, total) } }
}
