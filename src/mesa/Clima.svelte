<script lang="ts">
  // Chuva, neve, cinzas e neblina por cima do mapa. Só enfeite: desenhado na tela de cada um.
  import type { Clima } from '../lib/mesa/cena'

  let { tipo, largura, altura, lado }: { tipo: Clima; largura: number; altura: number; lado: number } = $props()

  let tela: HTMLCanvasElement | undefined = $state()
  const QUANTOS = { chuva: 260, neve: 200, cinzas: 150, neblina: 14 }
  const CORES = { chuva: 'rgb(170 200 230 / 55%)', neve: 'rgb(255 255 255 / 85%)', cinzas: 'rgb(150 140 135 / 80%)', neblina: '' }

  $effect(() => {
    const g = tela?.getContext('2d')
    if (!tela || !g) return
    // Desenha pequeno e estica: o mapa pode ter milhares de pixels. A neblina já é borrada, e em 1000 pontos
    // as nuvens grandes ocupavam o processador inteiro de um celular.
    const escala = Math.min(1, (tipo === 'neblina' ? 250 : 1000) / Math.max(largura, altura))
    const [l, a] = [Math.round(largura * escala), Math.round(altura * escala)]
    tela.width = l
    tela.height = a
    const quadrado = Math.max(tipo === 'neblina' ? 1 : 4, lado * escala)
    const gotas = Array.from({ length: QUANTOS[tipo] }, () => ({ x: Math.random() * l, y: Math.random() * a, v: 0.6 + Math.random() * 0.8 }))
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches
    let antes = performance.now()
    let quadro = 0
    const desenhar = (agora: number) => {
      const s = Math.min(0.1, (agora - antes) / 1000)
      antes = agora
      g.clearRect(0, 0, l, a)
      g.strokeStyle = g.fillStyle = CORES[tipo]
      g.lineWidth = Math.max(0.7, quadrado * 0.03)
      g.beginPath()
      for (const p of gotas) {
        if (tipo === 'neblina') {
          const r = quadrado * 7 * p.v
          p.x += quadrado * 0.35 * p.v * s
          if (p.x - r > l) p.x = -r
          const nuvem = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
          nuvem.addColorStop(0, 'rgb(200 210 215 / 24%)')
          nuvem.addColorStop(1, 'rgb(200 210 215 / 0%)')
          g.fillStyle = nuvem
          g.fillRect(p.x - r, p.y - r, r * 2, r * 2)
          continue
        }
        const chuva = tipo === 'chuva'
        p.y += quadrado * (chuva ? 16 : 1.2) * p.v * s
        p.x += quadrado * (chuva ? -2 : Math.sin(agora / 900 + p.v * 20) * 0.5) * s
        if (p.y > a) [p.x, p.y] = [Math.random() * l, 0]
        if (p.x < 0) p.x += l
        if (chuva) {
          g.moveTo(p.x, p.y)
          g.lineTo(p.x + quadrado * 0.07, p.y - quadrado * 0.55)
        } else {
          const r = quadrado * 0.07 * p.v
          g.moveTo(p.x + r, p.y)
          g.arc(p.x, p.y, r, 0, Math.PI * 2)
        }
      }
      if (tipo === 'chuva') g.stroke()
      else if (tipo !== 'neblina') g.fill()
      if (!parado) quadro = requestAnimationFrame(desenhar)
    }
    quadro = requestAnimationFrame(desenhar)
    return () => cancelAnimationFrame(quadro)
  })
</script>

<canvas bind:this={tela} aria-hidden="true"></canvas>

<style>
  canvas {
    position: absolute;
    z-index: 1;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
</style>
