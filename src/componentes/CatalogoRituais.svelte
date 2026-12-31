<script lang="ts">
  // Catálogo de rituais, usado na aba Rituais da ficha e na criação passo a passo.
  import { RITUAIS, type RitualCatalogo } from '../lib/catalogo'
  import { CUSTO_CIRCULO } from '../lib/regras'
  import Catalogo, { type AbaCatalogo } from './Catalogo.svelte'

  let {
    aberto,
    onfechar,
    onadicionar,
    jaAdicionados,
    circuloMaximo = 4,
    titulo = 'Adicionar ritual do catálogo',
    verbo,
    so = () => true,
  }: {
    aberto: boolean
    onfechar: () => void
    onadicionar: (r: RitualCatalogo) => void
    jaAdicionados: Set<string>
    /** Mostra só até este círculo. */
    circuloMaximo?: number
    titulo?: string
    /** O que o botão de cada ritual faz, no lugar de adicionar. */
    verbo?: string
    /** Quais aparecem. */
    so?: (r: RitualCatalogo) => boolean
  } = $props()

  const entradas = $derived(RITUAIS.filter((r) => r.circulo <= circuloMaximo && so(r)))
  const CIRCULOS = [1, 2, 3, 4].map((c) => ({ nome: `${c}º círculo`, filtro: (r: RitualCatalogo) => r.circulo === c }))
  // "Varia" (ex.: Amaldiçoar Arma) aparece em todos os elementos exceto Medo.
  const doElemento = (el: string) => (r: RitualCatalogo) =>
    r.elemento === el || (r.elemento === 'Varia' && el !== 'Medo')
  const abasCatalogo: AbaCatalogo<RitualCatalogo>[] = [
    { nome: 'Todos', filtro: () => true, chips: CIRCULOS },
    ...['Conhecimento', 'Energia', 'Morte', 'Sangue', 'Medo'].map((el) => ({
      nome: el,
      filtro: doElemento(el),
      chips: CIRCULOS,
    })),
  ]
  const etiquetaRitual = (r: RitualCatalogo) => `${r.elemento} ${r.circulo}`
</script>

<Catalogo {aberto} {titulo} {verbo} {onfechar} {entradas} abas={abasCatalogo} etiqueta={etiquetaRitual} {jaAdicionados} {onadicionar}>
  {#snippet detalhes(r)}
    {@const formas = r.formas ?? ['', '', '']}
    {@const extra = r.custoExtra ?? [0, 0]}
    <dl>
      <dt>Custo</dt><dd>{CUSTO_CIRCULO[r.circulo]} PE</dd>
      <dt>Execução</dt><dd>{r.execucao}</dd>
      <dt>Alcance</dt><dd>{r.alcance}</dd>
      {#if r.alvo}<dt>Alvo</dt><dd>{r.alvo}</dd>{/if}
      {#if r.area}<dt>Área</dt><dd>{r.area}</dd>{/if}
      {#if r.efeito}<dt>Efeito</dt><dd>{r.efeito}</dd>{/if}
      {#if r.duracao}<dt>Duração</dt><dd>{r.duracao}</dd>{/if}
      {#if r.resistencia}<dt>Resistência</dt><dd>{r.resistencia}</dd>{/if}
      {#if formas[0]}<dt>Dados</dt><dd>{formas[0]}</dd>{/if}
      {#if extra[0]}<dt>Discente</dt><dd>+{extra[0]} PE{formas[1] ? ` · ${formas[1]}` : ''}</dd>{/if}
      {#if extra[1]}<dt>Verdadeiro</dt><dd>+{extra[1]} PE{formas[2] ? ` · ${formas[2]}` : ''}</dd>{/if}
    </dl>
  {/snippet}
</Catalogo>
