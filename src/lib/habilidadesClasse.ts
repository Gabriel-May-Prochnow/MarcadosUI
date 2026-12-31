// Habilidades de classe usadas na hora de rolar: Ataque Especial, Perito, Eclético e Estudo Individual
// (puro, testado). Livro de Regras, p. 24 a 30; Arcano e Holista, Homebrews 1.1.
// Quem gasta e rola é `rolagens.ts`; as opções aparecem em `src/ficha/UsarNaRolagem.svelte`.

import { semAcento } from './agentes'
import { achar, nomeDaHabilidade, type Efeito } from './efeitoRolagem'
import type { Agente, Ataque, Habilidade } from './esquema'
import { ondeAparece, opcoesDeRolagem, opcoesValidas } from './opcoesDeRolagem'
import { rolaDeNovo } from './rolarDeNovo'
import { ATRIBUTOS, GRAUS_TREINO, PERICIAS, nomePericia, type Atributo } from './regras'

/** NEX em que Ataque Especial e Perito melhoram: um PE a mais em cada um. */
const NEX_MELHORA = [5, 25, 55, 85]
const DADOS_PERITO = ['1d6', '1d8', '1d10', '1d12']
/** Eclético + Engenhosidade e Estudo Individual + Estudo Ampliado: grau, NEX e PE além do custo básico. */
const GRAUS_EMPRESTADOS = [
  { treino: 5, nex: 5, aMais: 0 },
  { treino: 10, nex: 40, aMais: 2 },
  { treino: 15, nex: 75, aMais: 4 },
]
const BONUS_ATAQUE_ESPECIAL = 5
const CUSTO_BASICO = 2
export const LIMITE_PERITO = 2

export const etapaDoNex = (nex: number) => Math.max(1, NEX_MELHORA.filter((n) => nex >= n).length)

export { nomeDaHabilidade }

/** A classe escrita na ficha. A das contas começa em Combatente em toda ficha, então sozinha ela não prova nada. */
function ehDaClasse(agente: Agente, classe: string): boolean {
  const { class: escrita, classCalc } = agente.info
  return semAcento(escrita.trim() || (classCalc === 'Combatente' ? '' : classCalc)).includes(classe)
}

/** Custo básico da habilidade, ou null se o agente não a tem (nem na lista, nem pela classe). */
function custoBasico(agente: Agente, titulo: string, classes: string[]): number | null {
  const h = achar(agente, titulo)
  if (h) return h.cost ?? CUSTO_BASICO
  return classes.some((c) => ehDaClasse(agente, c)) ? CUSTO_BASICO : null
}

export interface AtaqueEspecial {
  custo: number
  /** Quantos bônus de +5 cabem no NEX. */
  maximo: number
  /** Valor de cada bônus: 5, ou 10 com Potência Máxima em ataque corpo a corpo. */
  valor: number
  /** Arcano: todos os bônus vão para o mesmo lugar, ataque ou dano. */
  umLugarSo: boolean
}

export function ataqueEspecial(agente: Agente, pericia: string): AtaqueEspecial | null {
  const custo = custoBasico(agente, 'ataque especial', ['combatente', 'arcano'])
  if (custo === null) return null
  // Pancada Forte, de quem era sobrevivente, vira desconto.
  const desconto = achar(agente, 'ataque especial') && achar(agente, 'pancada forte') ? 1 : 0
  const id = achar(agente, 'ataque especial')?.catalogId
  const dobra = pericia === 'luta' && !!achar(agente, 'potencia maxima')
  return {
    custo: Math.max(0, custo - desconto),
    maximo: etapaDoNex(agente.nex),
    valor: BONUS_ATAQUE_ESPECIAL * (dobra ? 2 : 1),
    umLugarSo: id ? id.startsWith('hb-arcano') : ehDaClasse(agente, 'arcano'),
  }
}

/** Soma ou tira um bônus de um dos lados. Sem espaço, o bônus vem do outro lado. */
export function moverBonus(e: AtaqueEspecial, atual: { ataque: number; dano: number }, lado: 'ataque' | 'dano', passo: 1 | -1) {
  const outro = lado === 'ataque' ? 'dano' : 'ataque'
  const novo = Math.min(e.maximo, Math.max(0, atual[lado] + passo))
  const resto = e.umLugarSo && novo ? 0 : Math.min(atual[outro], e.maximo - novo)
  return { [lado]: novo, [outro]: resto } as { ataque: number; dano: number }
}

export const temPerito = (agente: Agente) => custoBasico(agente, 'perito', ['especialista']) !== null

/** As perícias de Perito: as da ficha ou, sem elas, as que a criação passo a passo anotou na descrição. */
export function periciasDoPerito(agente: Agente): string[] {
  const { expertSkills } = agente.classChoices
  if (expertSkills.length) return expertSkills
  const nota = achar(agente, 'perito')?.description.match(/^Perícias escolhidas: ([^.\n]+)\./)?.[1]
  if (!nota) return []
  return nota.split(' e ').flatMap((n) => PERICIAS.find((p) => semAcento(p.nome) === semAcento(n.trim()))?.chave ?? [])
}

/** Perito não vale em Luta nem em Pontaria e pede perícia treinada. */
export const podeSerDoPerito = (agente: Agente, pericia: string) =>
  pericia !== 'luta' && pericia !== 'pontaria' && agente.skills[pericia].training > 0

export const temEstudo = (agente: Agente) => custoBasico(agente, 'estudo individual', ['holista']) !== null
/** Estudo Individual dá um atributo; Expansão de Repertório, mais um em NEX 25%, 55% e 85%. */
export const limiteDoEstudo = (agente: Agente) => Math.min(ATRIBUTOS.length, etapaDoNex(agente.nex))

/** Uma forma de usar a habilidade: quanto custa e o que dá. */
export interface Nivel {
  valor: number
  custo: number
  rotulo: string
}

export interface OpcoesDeTeste {
  /** Dado somado ao resultado: `valor` é a posição do dado, a partir de 1. */
  perito: Nivel[]
  /** Grau emprestado: `valor` é o treino. Só os maiores que o da ficha. */
  treino: Nivel[]
  /** De onde vem o grau emprestado. */
  nomeTreino: string
  /** Conhecimento Aplicado: trocar o atributo por Intelecto. Null = não tem ou não muda nada. */
  intelecto: number | null
}

export function opcoesDeTeste(agente: Agente, pericia: string): OpcoesDeTeste {
  const p = agente.skills[pericia]
  const cheio = periciasDoPerito(agente).includes(pericia) ? custoBasico(agente, 'perito', ['especialista']) : null
  // Entendido, de quem era sobrevivente, vira desconto.
  const perito = cheio && achar(agente, 'perito') && achar(agente, 'entendido') ? cheio - 1 : cheio
  const ecletico = custoBasico(agente, 'ecletico', ['especialista'])
  const estudo = agente.classChoices.studyAttributes.includes(p.attr) ? custoBasico(agente, 'estudo individual', ['holista']) : null
  const base = ecletico ?? estudo
  const aplicado = achar(agente, 'conhecimento aplicado')
  const podeTrocar = pericia !== 'luta' && pericia !== 'pontaria' && p.attr !== 'INT'
  return {
    perito: perito === null ? [] : DADOS_PERITO.slice(0, etapaDoNex(agente.nex)).map((d, i) => ({ valor: i + 1, custo: perito + i, rotulo: `+${d}` })),
    treino:
      base === null
        ? []
        : GRAUS_EMPRESTADOS.filter((g) => agente.nex >= g.nex && g.treino > p.training).map((g) => ({
            valor: g.treino,
            custo: base + g.aMais,
            rotulo: GRAUS_TREINO.find((x) => x.valor === g.treino)!.nome,
          })),
    nomeTreino: ecletico !== null ? 'Eclético' : 'Estudo Individual',
    // Conhecimento Prático deixa o Aplicado mais barato.
    intelecto: aplicado && podeTrocar ? Math.max(0, (aplicado.cost ?? CUSTO_BASICO) - +!!achar(agente, 'conhecimento pratico')) : null,
  }
}

/** O que a pessoa escolheu usar numa rolagem. Zero ou falso = não usar. */
export interface Uso {
  /** Bônus do Ataque Especial em cada lado. */
  ataque: number
  dano: number
  perito: number
  treino: number
  intelecto: boolean
  /** Ids das outras habilidades (`opcoesDeRolagem.ts`). */
  opcoes: string[]
}

export const semUso = (): Uso => ({ ataque: 0, dano: 0, perito: 0, treino: 0, intelecto: false, opcoes: [] })

/** A rolagem é de um ataque: com ele, entram as habilidades que dependem da arma. */
type DeAtaque = boolean | Ataque
const oAtaque = (a: DeAtaque) => (typeof a === 'object' ? a : null)

export interface ContaDoUso {
  custo: number
  /** Vida gasta, além do PE. */
  pv: number
  /** Sanidade perdida. */
  san: number
  /** Quantas habilidades pagas entraram (Alquebrado cobra de cada uma). */
  pagas: number
  /** Uma habilidade só, no custo mínimo: o livro deixa usar mesmo acima do limite de PE por turno. */
  noMinimo: boolean
  bonusTeste: number
  bonusDano: number
  /** Dado somado ao teste ('' = nenhum). */
  dado: string
  /** Atributo que troca o da perícia. */
  atributo: Atributo | null
  /** Perícia que troca a do teste. */
  pericia: string | null
  /** O que as outras habilidades mudam. */
  efeitos: Efeito[]
  /** Quanto do custo só é pago se o ataque acertar, e de que habilidade. */
  aoAcertar: { custo: number; nome: string } | null
  /** Volta sozinho se não for acerto crítico. */
  noCritico: { custo: number; nome: string } | null
  /** O que foi usado, para o aviso e o log. */
  textos: string[]
}

const sinal = (n: number) => `+${n}`

/** Confere o que foi escolhido com o que a ficha tem agora e soma tudo. `ataque`: a rolagem é de um ataque. */
export function contaDoUso(agente: Agente, pericia: string, uso: Uso, ataque: DeAtaque = false): ContaDoUso {
  const custos: { custo: number; minimo: number }[] = []
  const r: ContaDoUso = { custo: 0, pv: 0, san: 0, pagas: 0, noMinimo: true, bonusTeste: 0, bonusDano: 0, dado: '', atributo: null, pericia: null, efeitos: [], aoAcertar: null, noCritico: null, textos: [] }

  const especial = ataque ? ataqueEspecial(agente, pericia) : null
  if (especial) {
    const noAtaque = Math.min(uso.ataque, especial.maximo)
    const noDano = especial.umLugarSo && noAtaque ? 0 : Math.min(uso.dano, especial.maximo - noAtaque)
    const quantos = noAtaque + noDano
    if (quantos) {
      custos.push({ custo: especial.custo + quantos - 1, minimo: especial.custo })
      r.bonusTeste += noAtaque * especial.valor
      r.bonusDano += noDano * especial.valor
      const partes = [noAtaque && `${sinal(noAtaque * especial.valor)} no ataque`, noDano && `${sinal(noDano * especial.valor)} no dano`]
      r.textos.push(`Ataque Especial: ${partes.filter(Boolean).join(' e ')}`)
    }
  }

  const opcoes = opcoesDeTeste(agente, pericia)
  const treino = opcoes.treino.find((n) => n.valor === uso.treino)
  if (treino) {
    custos.push({ custo: treino.custo, minimo: opcoes.treino[0].custo })
    r.bonusTeste += treino.valor - agente.skills[pericia].training
    r.textos.push(`${opcoes.nomeTreino}: ${nomePericia(pericia)} como ${treino.rotulo.toLowerCase()}`)
  }
  const perito = opcoes.perito.find((n) => n.valor === uso.perito)
  if (perito) {
    custos.push({ custo: perito.custo, minimo: opcoes.perito[0].custo })
    r.dado = DADOS_PERITO[perito.valor - 1]
    r.textos.push(`Perito: ${perito.rotulo}`)
  }
  if (uso.intelecto && opcoes.intelecto !== null) {
    custos.push({ custo: opcoes.intelecto, minimo: opcoes.intelecto })
    r.atributo = 'INT'
    r.textos.push('Conhecimento Aplicado: com Intelecto')
  }
  // Nas perícias, `ataque` true sem o ataque não mostra nada: não dá para saber a arma.
  for (const o of ataque === true ? [] : opcoesValidas(agente, pericia, oAtaque(ataque), uso.opcoes)) {
    if (o.custo) custos.push({ custo: o.custo, minimo: o.custo })
    r.pv += o.pv ?? 0
    r.san += o.san ?? 0
    r.efeitos.push(o.efeito)
    r.atributo ??= o.efeito.atributo ?? null
    r.pericia ??= o.efeito.pericia ?? null
    if (o.aoAcertar && o.custo) r.aoAcertar = { custo: o.custo, nome: o.grupo }
    if (o.soNoCritico && o.custo) r.noCritico = { custo: o.custo, nome: o.grupo }
    r.textos.push(o.texto ? `${o.grupo}: ${o.texto}` : o.grupo)
  }

  r.custo = custos.reduce((t, c) => t + c.custo, 0)
  r.pagas = custos.length
  r.noMinimo = custos.length <= 1 && custos.every((c) => c.custo === c.minimo)
  return r
}

/** Nomes do que dá para usar nesta rolagem; vazio = não há o que mostrar. */
export function nomesDoUso(agente: Agente, pericia: string, ataque: DeAtaque = false): string[] {
  const o = opcoesDeTeste(agente, pericia)
  return [
    ataque && ataqueEspecial(agente, pericia) && 'Ataque Especial',
    o.perito.length && 'Perito',
    o.treino.length && o.nomeTreino,
    o.intelecto !== null && 'Conhecimento Aplicado',
    ...(ataque === true ? [] : new Set(opcoesDeRolagem(agente, pericia, oAtaque(ataque)).map((x) => x.grupo))),
  ].filter((n): n is string => !!n)
}

/** O que vem marcado ao abrir as opções: a habilidade principal, no menor custo ou como foi usada da última vez. */
export function usoInicial(agente: Agente, pericia: string, ataque: DeAtaque, ultimo: Uso): Uso {
  const uso = semUso()
  const especial = ataque ? ataqueEspecial(agente, pericia) : null
  if (especial) return { ...uso, ...(ultimo.ataque + ultimo.dano ? { ataque: ultimo.ataque, dano: ultimo.dano } : { ataque: 1 }) }
  // Sem Ataque Especial, a habilidade de ataque que mais se usa.
  if (oAtaque(ataque) && opcoesDeRolagem(agente, pericia, oAtaque(ataque)).some((x) => x.id === 'furtivo')) return { ...uso, opcoes: ['furtivo'] }
  const o = opcoesDeTeste(agente, pericia)
  if (o.perito.length) return { ...uso, perito: Math.min(ultimo.perito || 1, o.perito.length) }
  if (o.treino.length) return { ...uso, treino: (o.treino.find((n) => n.valor === ultimo.treino) ?? o.treino[0]).valor }
  return { ...uso, intelecto: o.intelecto !== null }
}

/** Habilidades que se usam no ponto da rolagem, e não pela aba Habilidades. */
const ONDE: Record<string, 'Combate' | 'Perícias'> = {
  'ataque especial': 'Combate',
  perito: 'Perícias',
  ecletico: 'Perícias',
  engenhosidade: 'Perícias',
  'estudo individual': 'Perícias',
  'estudo ampliado': 'Perícias',
  'conhecimento aplicado': 'Perícias',
}
export const ondeSeUsa = (h: Habilidade) => ONDE[nomeDaHabilidade(h)] ?? ondeAparece(nomeDaHabilidade(h)) ?? (rolaDeNovo(nomeDaHabilidade(h)) ? 'Perícias' : null)

