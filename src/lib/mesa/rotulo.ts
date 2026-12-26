// Onde fica o rótulo com a distância enquanto alguém mede, marca uma área ou arrasta um token. Tudo em
// pontos da tela, com a origem no canto do mapa.

type Ponto = { x: number; y: number }
type Tamanho = { largura: number; altura: number }

/** Quanto a ponta do dedo cobre, para cima e para os lados do ponto tocado. */
const DEDO_ACIMA = 56
const DEDO_AO_LADO = 44
const MARGEM = 8

/**
 * Canto superior esquerdo do rótulo. Com o mouse, logo ao lado da ponta. No toque, acima do dedo; sem
 * espaço em cima, no lado mais livre (embaixo a mão taparia). Nunca sai da tela, a não ser que a ponta saia.
 */
export function lugarDoRotulo(ponta: Ponto, rotulo: Tamanho, tela: Tamanho, toque: boolean): Ponto {
  let x = ponta.x + 11
  let y = ponta.y - rotulo.altura * 1.3
  if (toque) {
    x = ponta.x - rotulo.largura / 2
    y = ponta.y - DEDO_ACIMA - rotulo.altura
    if (y < MARGEM) {
      x = ponta.x > tela.largura / 2 ? ponta.x - DEDO_AO_LADO - rotulo.largura : ponta.x + DEDO_AO_LADO
      y = ponta.y - rotulo.altura / 2
    }
  }
  if (ponta.x < 0 || ponta.y < 0 || ponta.x > tela.largura || ponta.y > tela.altura) return { x, y }
  const caber = (v: number, lado: number, total: number) => Math.max(MARGEM, Math.min(total - lado - MARGEM, v))
  return { x: caber(x, rotulo.largura, tela.largura), y: caber(y, rotulo.altura, tela.altura) }
}
