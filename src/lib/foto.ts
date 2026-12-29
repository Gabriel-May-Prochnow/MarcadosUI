// Enquadramento da foto do agente (`info.photoFocus`): que parte aparece quando a foto é cortada.
// x e y são porcentagens, como no `object-position`: 0 encosta no começo da foto, 100 no fim.
// Assim o mesmo ponto serve para molduras de formatos diferentes (cartão largo, foto quadrada).

import type { Agente } from './esquema'

export type FocoFoto = NonNullable<Agente['info']['photoFocus']>

/** 0 = a foto inteira aparece; 1 = preenche a moldura, sem sobra; até 3 = mais perto. */
export const ZOOM_MINIMO = 0
export const ZOOM_MAXIMO = 3
/** Sem escolha do jogador, o cartão da lista mostra a parte de cima da foto. */
export const FOCO_PADRAO: FocoFoto = { x: 50, y: 25, zoom: 1 }

/** Só a posição, para as molduras pequenas; sem escolha, vale o padrão de cada uma. */
export function posicaoDaFoto(foco: FocoFoto | null): string | undefined {
  return foco ? `${foco.x}% ${foco.y}%` : undefined
}

interface Medida {
  largura: number
  altura: number
}

/** Quanto a foto cresce ou encolhe para o zoom pedido (a mesma conta do CSS em FotoEnquadrada.svelte). */
export function escalaDaFoto(zoom: number, foto: Medida, moldura: Medida): number {
  const lados = [moldura.largura / foto.largura, moldura.altura / foto.altura]
  const inteira = Math.min(...lados)
  const cheia = Math.max(...lados)
  return zoom < 1 ? inteira + (cheia - inteira) * zoom : cheia * zoom
}

/** Novo foco depois de arrastar a foto `dx`, `dy` pixels dentro da moldura. */
export function arrastarFoto(foco: FocoFoto, dx: number, dy: number, foto: Medida, moldura: Medida): FocoFoto {
  const escala = escalaDaFoto(foco.zoom, foto, moldura)
  const eixo = (atual: number, arrasto: number, tamanho: number, janela: number) => {
    const sobra = tamanho * escala - janela // negativa quando a foto é menor que a moldura
    if (Math.abs(sobra) < 0.5) return atual // cabe justa neste sentido: não há o que mover
    return Math.min(100, Math.max(0, atual - (arrasto / sobra) * 100))
  }
  return {
    ...foco,
    x: eixo(foco.x, dx, foto.largura, moldura.largura),
    y: eixo(foco.y, dy, foto.altura, moldura.altura),
  }
}

/** Só imagem guardada dentro da ficha: um endereço de fora contaria a outro site quem abriu a ficha, e quando. */
export const imagemDaFicha = (url: string): string => (/^data:image\//i.test(url) ? url : '')
