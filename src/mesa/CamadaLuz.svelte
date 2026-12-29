<script lang="ts">
  // A cor de cada luz no chão, mais forte perto dela, parando nas paredes. Só enfeita: quem decide o que se vê é a visão.
  import { contornoDoAlcance, type Vista } from '../lib/mesa/visao'
  import { Camada, mesmasVistas, SOBRA } from './telas'

  interface Props {
    luzes: { vista: Vista; cor: string }[]
    /** O que os olhos do jogador enxergam: a cor não passa disso. null = o mestre, que vê tudo. */
    olhos: Vista[] | null
    mapa: string
    largura: number
    altura: number
  }
  let { luzes, olhos, mapa, largura, altura }: Props = $props()

  let lugar: HTMLDivElement
  let camada: Camada
  let feita: { mapa: string; luzes: Props['luzes']; olhos: Vista[] | null } | undefined

  const contorno = (v: Vista) => {
    const p = new Path2D()
    for (const q of v.area) p.lineTo(q.x, q.y)
    p.closePath()
    return p
  }

  $effect(() => {
    const iguais = feita?.mapa === mapa && mesmasVistas(feita.luzes.map((l) => l.vista), luzes.map((l) => l.vista)) && luzes.every((l, i) => l.cor === feita!.luzes[i].cor)
    if (iguais && (olhos ? !!feita!.olhos && mesmasVistas(feita!.olhos, olhos) : !feita!.olhos)) return
    camada ??= new Camada(lugar)
    if (feita?.mapa !== mapa) camada.recomecar(largura, altura)
    else camada.cobrir()
    feita = { mapa, luzes, olhos }
    const { g } = camada
    for (const { vista: v, cor } of luzes) {
      const raio = v.raio!
      g.save()
      g.globalCompositeOperation = 'source-over'
      g.clip(contorno(v))
      g.clip(new Path2D(contornoDoAlcance(v, raio)))
      g.translate(v.de.x, v.de.y)
      g.scale(1, 1 / v.achatado)
      const tinta = g.createRadialGradient(0, 0, 0, 0, 0, raio)
      tinta.addColorStop(0, `${cor}66`)
      tinta.addColorStop(0.5, `${cor}30`)
      tinta.addColorStop(1, `${cor}0c`)
      g.fillStyle = tinta
      g.fillRect(-raio, -raio, raio * 2, raio * 2)
      g.restore()
    }
    if (olhos) {
      // Um caminho só: a soma do que todos os olhos veem.
      const juntos = new Path2D()
      for (const v of olhos) if (!v.luz) juntos.addPath(contorno(v))
      g.globalCompositeOperation = 'destination-in'
      g.fillStyle = '#000'
      g.fill(juntos)
    }
    camada.mostrar()
  })
</script>

<!-- Transparente: `cobrir` pinta com esta cor, e aqui ela limpa a tela. -->
<div class="camada" bind:this={lugar} data-camada="luz" aria-hidden="true" style:color="transparent" style:inset="{-SOBRA}px"></div>
