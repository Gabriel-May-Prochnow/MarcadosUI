<script lang="ts">
  // A névoa do mapa. Ao revelar mais um pedaço, só ele é pintado.
  import type { Area } from '../lib/mesa/cena'
  import { Camada, pintarArea, SOBRA } from './telas'

  let { areas, largura, altura }: { areas: Area[]; largura: number; altura: number } = $props()

  let lugar: HTMLDivElement
  let camada: Camada
  let feitas: string[] = []
  let medida = ''

  $effect(() => {
    const lista = $state.snapshot(areas) as Area[]
    const chaves = lista.map((a) => JSON.stringify(a))
    const nova = `${largura} ${altura}`
    const continua = medida === nova && feitas.length <= chaves.length && feitas.every((c, i) => c === chaves[i])
    // A cena chega inteira a cada mudança do mestre: quase sempre a névoa é a mesma.
    if (continua && feitas.length === chaves.length) return
    camada ??= new Camada(lugar)
    if (medida !== nova) camada.recomecar(largura, altura)
    else if (!continua) camada.cobrir()
    for (const a of lista.slice(continua ? feitas.length : 0)) pintarArea(camada.g, a)
    camada.mostrar()
    feitas = chaves
    medida = nova
  })
</script>

<div class="camada" bind:this={lugar} data-camada="nevoa" aria-hidden="true" style:inset="{-SOBRA}px"></div>
