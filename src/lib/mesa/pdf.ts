// Páginas de um PDF viram imagens, no aparelho de quem abriu o arquivo. Só é baixado por quem usa: importar
// sempre com `import()`.

import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import Leitor from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker'

/** Páginas trazidas de cada arquivo. */
export const LIMITE_PAGINAS = 12
/** Dá para ler o texto sem pesar no envio. */
const LADO_PAGINA = 1600

export async function paginasDoPdf(arquivo: Blob): Promise<{ paginas: Blob[]; total: number }> {
  GlobalWorkerOptions.workerPort ??= new Leitor()
  const tarefa = getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) })
  try {
    const pdf = await tarefa.promise
    const paginas: Blob[] = []
    for (let n = 1; n <= Math.min(LIMITE_PAGINAS, pdf.numPages); n++) {
      const pagina = await pdf.getPage(n)
      const { width, height } = pagina.getViewport({ scale: 1 })
      const viewport = pagina.getViewport({ scale: LADO_PAGINA / Math.max(width, height) })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      await pagina.render({ canvas, viewport }).promise
      const imagem = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.85))
      if (!imagem) throw new Error('Não foi possível ler uma página do PDF.')
      paginas.push(imagem)
      // Libera a memória na hora: no celular, doze páginas abertas juntas pesam.
      canvas.width = canvas.height = 0
    }
    return { paginas, total: pdf.numPages }
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new Error('Este PDF tem senha. Tire a senha dele e tente de novo.')
    if ((e as Error).name === 'InvalidPDFException') throw new Error('Este arquivo não é um PDF que dê para abrir.')
    throw e
  } finally {
    tarefa.destroy().catch(() => {})
  }
}
