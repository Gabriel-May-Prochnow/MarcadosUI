// Cena de hacking (Arquivos Secretos 4, p. 72 e 73), regra opcional: rodadas de até duas ações contra os pontos de
// segurança do sistema, gastando dados virtuais (d6). Puro, testado no Vitest. Quem rola Tecnologia é a ficha.

/** Segurança pronta: a mesma DT da ação Hackear do livro. */
export const SISTEMAS = [
  { nome: 'Computador pessoal', ps: 15 },
  { nome: 'Rede de empresa', ps: 20 },
  { nome: 'Governo ou militar', ps: 25 },
] as const

export const ACOES_POR_RODADA = 2
export type AcaoDeHacking = 'brechas' | 'codigos' | 'rastros' | 'backdoor' | 'virus'
export const ACOES_DE_HACKING: { chave: AcaoDeHacking; nome: string; treino: number; explica: string }[] = [
  { chave: 'codigos', nome: 'Quebrar códigos', treino: 5, explica: 'Gasta dados: a soma tira da segurança do sistema.' },
  { chave: 'brechas', nome: 'Procurar brechas', treino: 5, explica: 'Se passar, ganha 1 dado. A DT sobe 5 a cada tentativa.' },
  { chave: 'rastros', nome: 'Cobrir rastros', treino: 10, explica: 'Se passar, os dados que saírem 1 na próxima rolagem são rolados de novo.' },
  { chave: 'backdoor', nome: 'Programar backdoor', treino: 10, explica: 'Cada dado gasto deixa entrar mais uma vez no sistema, sem hackear.' },
  { chave: 'virus', nome: 'Plantar vírus', treino: 15, explica: 'Gasta 1 dado: o vírus conta tudo o que fizerem no sistema. A cada notícia, 1d4: no 1, ele é achado.' },
]

export interface Hacking {
  nome: string
  max: number
  ps: number
  dados: number
  rodada: number
  /** Ações que ainda restam nesta rodada. */
  acoes: number
  /** Vezes em que já procurou brechas: a DT sobe. */
  buscas: number
  rastros: boolean
  /** Uns que saíram nos dados virtuais desta rodada. */
  uns: number
  /** −2 em Tecnologia nesta rodada. */
  dor: boolean
  backdoor: number
  virus: boolean
  /** O que aconteceu, do mais novo ao mais antigo. */
  feitos: string[]
}

export const novoHacking = (nome: string, ps: number, intelecto: number): Hacking => ({ nome: nome.trim() || 'Sistema', max: ps, ps, dados: Math.max(0, intelecto), rodada: 1, acoes: ACOES_POR_RODADA, buscas: 0, rastros: false, uns: 0, dor: false, backdoor: 0, virus: false, feitos: [] })

export const invadido = (h: Pick<Hacking, 'ps'>) => h.ps <= 0
const anotar = (h: Hacking, texto: string) => (h.feitos = [texto, ...h.feitos].slice(0, 20))
const s = (n: number, um: string, varios = `${um}s`) => `${n} ${n === 1 ? um : varios}`

/** A DT da ação que pede teste; null = não pede. */
export const dtDaAcao = (h: Hacking, a: AcaoDeHacking): number | null => (a === 'brechas' ? 15 + 5 * h.buscas : a === 'rastros' ? h.max : null)

/** Por que a ação não pode ser feita agora; '' = pode. */
export function impedimento(h: Hacking, a: AcaoDeHacking, treino: number): string {
  const { treino: precisa } = ACOES_DE_HACKING.find((x) => x.chave === a)!
  if (treino < precisa) return precisa === 10 ? 'Só veterano' : precisa === 15 ? 'Só expert' : 'Só treinado'
  if (invadido(h) && (a === 'codigos' || a === 'brechas' || a === 'rastros')) return 'O sistema já caiu'
  if (h.acoes <= 0) return 'Sem ações nesta rodada'
  if (dtDaAcao(h, a) === null && h.dados < 1) return 'Sem dados virtuais'
  if (a === 'rastros' && h.rastros) return 'Já cobertos'
  if (a === 'virus' && h.virus) return 'Já plantado'
  return ''
}

/** O resultado de uma ação com teste de Tecnologia. */
export function testar(h: Hacking, a: 'brechas' | 'rastros', passou: boolean, total: number | null = null) {
  h.acoes--
  const saiu = total === null ? '' : `${total}: `
  if (a === 'brechas') {
    h.buscas++
    if (passou) h.dados++
    anotar(h, saiu + (passou ? 'achou uma brecha: +1 dado.' : 'nenhuma brecha.'))
  } else {
    h.rastros = passou
    anotar(h, saiu + (passou ? 'rastros cobertos.' : 'não cobriu os rastros.'))
  }
}

/** Gasta dados que não se rolam: backdoor ou vírus. */
export function programar(h: Hacking, a: 'backdoor' | 'virus', quantos = 1) {
  const n = a === 'virus' ? 1 : Math.min(Math.max(1, quantos), h.dados)
  h.acoes--
  h.dados -= n
  if (a === 'virus') h.virus = true
  else h.backdoor += n
  anotar(h, a === 'virus' ? 'Vírus plantado.' : `Backdoor: mais ${s(n, 'entrada')}.`)
}

/** Os d6 que valem: com os rastros cobertos, cada 1 já veio rolado de novo por `de novo`. */
export function quebrar(h: Hacking, faces: number[], deNovo: () => number): number[] {
  const valem = faces.map((f) => (f === 1 && h.rastros ? deNovo() : f))
  const soma = valem.reduce((t, f) => t + f, 0)
  h.acoes--
  h.dados = Math.max(0, h.dados - faces.length)
  h.rastros = false
  h.uns += valem.filter((f) => f === 1).length
  h.ps = Math.max(0, h.ps - soma)
  anotar(h, `${valem.join(' + ')} = ${soma}${invadido(h) ? ': o sistema caiu!' : `, faltam ${h.ps}.`}`)
  return valem
}

export const IMPREVISTOS = ['', 'Dor nos pulsos', 'Código mal escrito', 'Rastro detectado', 'Invasão detectada'] as const

/** Fecha a rodada: os uns trazem o imprevisto. `volta`: os 2d6 que o sistema recupera no terceiro. */
export function fecharRodada(h: Hacking, volta: () => number): string {
  const n = Math.min(4, h.uns)
  h.dor = n === 1
  let texto = 'Sem imprevisto.'
  if (n === 1) texto = `${IMPREVISTOS[1]}: −2 em Tecnologia na próxima rodada.`
  if (n === 2) {
    texto = `${IMPREVISTOS[2]}: perde 1 dado virtual.`
    h.dados = Math.max(0, h.dados - 1)
  }
  if (n === 3) {
    const cura = Math.min(volta(), h.max - h.ps)
    h.ps += cura
    texto = `${IMPREVISTOS[3]}: o sistema recupera ${cura}.`
  }
  if (n === 4) {
    h.ps = h.max
    texto = `${IMPREVISTOS[4]}: o sistema recupera tudo.`
  }
  h.rodada++
  h.acoes = ACOES_POR_RODADA
  h.uns = 0
  anotar(h, `Fim da rodada ${h.rodada - 1}. ${texto}`)
  return texto
}

/** Sem dado nenhum e sem chance de achar outro nesta conta, só o mestre decide. */
export const semDados = (h: Hacking) => h.dados === 0 && !invadido(h)
