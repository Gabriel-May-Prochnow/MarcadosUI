// Imagens próprias dos dados, abertas e prontas para a placa de vídeo.

import { imagensDaPele, type Pele } from './peles'

const MAX_ABERTAS = 40
const abertas = new Map<string, ImageBitmap>()

export const figura = (id: string) => abertas.get(id)

/** Abre as imagens desta aparência que já estão no aparelho; sem elas, o dado aparece só com as cores. */
export async function abrirFiguras(pele: Pele, arquivo: (id: string) => ArrayBuffer | undefined): Promise<void> {
  await Promise.all(
    imagensDaPele(pele).map(async (id) => {
      const bytes = arquivo(id)
      if (!bytes || abertas.has(id)) return
      try {
        abertas.set(id, await createImageBitmap(new Blob([bytes]), { premultiplyAlpha: 'premultiply' }))
      } catch (e) {
        console.warn('Imagem dos dados não abriu', e)
      }
    }),
  )
  // Uma jogada no ar pode estar usando as mais novas: só as antigas saem.
  for (const [id, bitmap] of abertas) {
    if (abertas.size <= MAX_ABERTAS) break
    bitmap.close()
    abertas.delete(id)
  }
}
