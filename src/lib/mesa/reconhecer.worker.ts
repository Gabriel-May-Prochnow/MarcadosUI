// Faz a conta do reconhecedor fora da página, para a mesa não travar enquanto ele trabalha.
import { reconhecerMapa } from './reconhecer'

self.onmessage = async (e: MessageEvent<{ rgba: Uint8ClampedArray; largura: number; altura: number; quadrado: number; numeros: string }>) => {
  const { rgba, largura, altura, quadrado, numeros } = e.data
  try {
    const r = await fetch(numeros)
    if (!r.ok) throw new Error('Não foi possível abrir o reconhecedor de paredes.')
    const achado = reconhecerMapa(rgba, largura, altura, quadrado, await r.arrayBuffer(), (andamento) => self.postMessage({ andamento }))
    self.postMessage({ achado })
  } catch (erro) {
    self.postMessage({ erro: erro instanceof Error ? erro.message : String(erro) })
  }
}
