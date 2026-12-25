// Enquadramento da foto do agente (`info.photoFocus`): que parte aparece quando a foto é cortada.
// x e y são porcentagens, como no `object-position`: 0 encosta no começo da foto, 100 no fim.
// Assim o mesmo ponto serve para molduras de formatos diferentes (cartão largo, foto quadrada).

import type { Agente } from './esquema'

export type FocoFoto = NonNullable<Agente['info']['photoFocus']>

export const ZOOM_MAXIMO = 3
/** Sem escolha do jogador, o cartão da lista mostra a parte de cima da foto. */
export const FOCO_PADRAO: FocoFoto = { x: 50, y: 25, zoom: 1 }

/** Só a posição, para as molduras pequenas; sem escolha, vale o padrão de cada uma. */
export function posicaoDaFoto(foco: FocoFoto | null): string | undefined {
  return foco ? `${foco.x}% ${foco.y}%` : undefined
}

/** Posição e aproximação, para o cartão da lista. O zoom parte do mesmo ponto, para nunca sobrar borda. */
export function estiloDaFoto(foco: FocoFoto | null): string {
  const { x, y, zoom } = foco ?? FOCO_PADRAO
  return `object-position: ${x}% ${y}%; transform: scale(${zoom}); transform-origin: ${x}% ${y}%`
}

interface Medida {
  largura: number
  altura: number
}

/** Novo foco depois de arrastar a foto `dx`, `dy` pixels dentro da moldura. */
export function arrastarFoto(foco: FocoFoto, dx: number, dy: number, foto: Medida, moldura: Medida): FocoFoto {
  const escala = Math.max(moldura.largura / foto.largura, moldura.altura / foto.altura) * foco.zoom
  const eixo = (atual: number, arrasto: number, tamanho: number, janela: number) => {
    const sobra = tamanho * escala - janela
    if (!(sobra > 0.5)) return atual // a foto cabe justa neste sentido: não há o que mover
    return Math.min(100, Math.max(0, atual - (arrasto / sobra) * 100))
  }
  return {
    ...foco,
    x: eixo(foco.x, dx, foto.largura, moldura.largura),
    y: eixo(foco.y, dy, foto.altura, moldura.altura),
  }
}
