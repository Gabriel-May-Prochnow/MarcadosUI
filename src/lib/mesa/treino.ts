// Cena de treino de paredes e luz: duas salas prontas e quatro passos que dizem o que deve aparecer.

import { cenaVazia, tokenSchema, type Cena } from './cena'

export const NOME_TREINO = 'Treino de paredes e luz'
export const MAPA_TREINO = { largura: 1120, altura: 640 }
/** Lado do quadrado, em pixels do mapa. */
const CASA = 80
/** Parede entre as duas salas. */
const MEIO = 560
const AGENTE = 'treino-agente'

const SALAS = [80, 80, 1040, 560] as const
/** Coluna no meio da primeira sala: a sombra dela aparece logo ao abrir. */
const COLUNA = [330, 180, 390, 240] as const
const quadro = ([x1, y1, x2, y2]: readonly [number, number, number, number]) => [
  [x1, y1, x2, y1],
  [x2, y1, x2, y2],
  [x2, y2, x1, y2],
  [x1, y2, x1, y1],
]

/** As duas salas como no começo do treino; `imagem` = mapa já guardado neste aparelho. */
export function cenaDeTreino(imagem: string): Cena {
  const c = cenaVazia()
  c.mapa = { imagem, ...MAPA_TREINO, video: false }
  Object.assign(c.grade, { tamanho: CASA, x: 0, y: 0 })
  c.visaoLigada = true
  const token = (id: string, nome: string, cor: string, x: number, y: number, dono: string | null) => tokenSchema.parse({ id, nome, imagem: null, cor, x, y, tamanho: 1, jogadorMove: !!dono, dono })
  c.tokens = [token(AGENTE, 'Agente', '#3e63dd', 280, 320, 'Jogador de teste'), token('treino-monstro', 'Monstro', '#e5484d', 840, 320, null)]
  const riscos = [...quadro(SALAS), ...quadro(COLUNA), [MEIO, 80, MEIO, 280], [MEIO, 360, MEIO, 560]]
  c.paredes = riscos.map(([x1, y1, x2, y2], i) => ({ id: `treino-parede-${i}`, x1, y1, x2, y2, porta: null }))
  c.paredes.push({ id: 'treino-porta', x1: MEIO, y1: 280, x2: MEIO, y2: 360, porta: 'fechada' })
  c.luzes = [{ id: 'treino-luz', x: 840, y: 200, metros: 3 }]
  return c
}

export const ehTreino = (c: Cena) => c.tokens.some((t) => t.id === AGENTE)

export type PassoTreino = 'porta' | 'andar' | 'escuro' | 'tela'
export const PASSOS_TREINO: { id: PassoTreino; faca: string; deve: string }[] = [
  { id: 'porta', faca: 'Clique na porta, entre as duas salas.', deve: 'deve clarear uma faixa da outra sala, com o Monstro nela.' },
  { id: 'andar', faca: 'Arraste o Agente para a sala do Monstro.', deve: 'deve clarear essa sala. Da primeira, só fica o que se vê pela porta.' },
  { id: 'escuro', faca: 'Escolha "O mesmo, no escuro".', deve: 'deve ficar claro só em volta da luz amarela.' },
  { id: 'tela', faca: 'Toque em "Ver a tela dos jogadores".', deve: 'o que estava escurecido some de vez. É isso que chega para eles.' },
]

/** Passos que a própria cena mostra que foram feitos; o último é uma troca de tela, e não aparece aqui. */
export function passosFeitos(c: Cena): PassoTreino[] {
  const agente = c.tokens.find((t) => t.id === AGENTE)
  const feitos: PassoTreino[] = []
  if (c.paredes.some((p) => p.porta === 'aberta')) feitos.push('porta')
  if (agente && agente.x > MEIO) feitos.push('andar')
  if (c.visaoLigada && c.escuro) feitos.push('escuro')
  return feitos
}

/** Desenha o mapa do treino: chão de tábuas numa sala, de pedra na outra. */
export async function desenharMapaTreino(): Promise<Blob> {
  const tela = Object.assign(document.createElement('canvas'), { width: MAPA_TREINO.largura, height: MAPA_TREINO.altura })
  const g = tela.getContext('2d')!
  const cheio = (cor: string, x: number, y: number, l: number, a: number) => {
    g.fillStyle = cor
    g.fillRect(x, y, l, a)
  }
  const [x1, y1, x2, y2] = SALAS
  cheio('#5c6b52', 0, 0, tela.width, tela.height)
  for (let y = y1; y < y2; y += 20) cheio((y / 20) % 2 ? '#b98e5f' : '#ad8354', x1, y, MEIO - x1, 20)
  for (let y = y1; y < y2; y += 40) for (let x = MEIO; x < x2; x += 40) cheio(((x + y) / 40) % 2 ? '#a3a7ad' : '#969aa1', x, y, 40, 40)
  g.lineWidth = 10
  g.strokeStyle = '#33302e'
  g.strokeRect(x1, y1, x2 - x1, y2 - y1)
  cheio('#33302e', COLUNA[0], COLUNA[1], COLUNA[2] - COLUNA[0], COLUNA[3] - COLUNA[1])
  cheio('#33302e', MEIO - 5, y1, 10, 200)
  cheio('#33302e', MEIO - 5, 360, 10, 200)
  return new Promise((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error('Não foi possível desenhar o mapa.'))), 'image/png'))
}
