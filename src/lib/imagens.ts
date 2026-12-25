// Imagens guardadas dentro da ficha (data URL), para o JSON exportado ser autossuficiente.

/** Reduz uma imagem (arquivo, Blob ou URL) para no máximo `lado` px e devolve um data URL. */
export async function reduzirImagem(origem: Blob | string, lado = 320, qualidade = 0.85): Promise<string> {
  const blob = typeof origem === 'string' ? await (await fetch(origem)).blob() : origem
  const bitmap = await createImageBitmap(blob)
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * escala))
  canvas.height = Math.max(1, Math.round(bitmap.height * escala))
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  // WebP preserva transparência (ícones de habilidade); JPEG é o reserva.
  const webp = canvas.toDataURL('image/webp', qualidade)
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', qualidade)
}

/** Reduz até o data URL caber em `limite` caracteres, começando pelo maior tamanho. */
export async function reduzirAteCaber(origem: Blob, limite: number, lados = [900, 700, 500, 320]): Promise<string> {
  let url = ''
  for (const lado of lados) {
    url = await reduzirImagem(origem, lado, 0.8)
    if (url.length <= limite) break
  }
  return url
}

/** Data URLs muito grandes (vindos de importação) são reduzidos; os pequenos ficam como estão. */
const LIMITE_DATA_URL = 120_000

export async function reduzirSeGrande(url: string, lado = 320): Promise<string> {
  if (!url.startsWith('data:image/') || url.length <= LIMITE_DATA_URL) return url
  try {
    return await reduzirImagem(url, lado)
  } catch {
    return url
  }
}
