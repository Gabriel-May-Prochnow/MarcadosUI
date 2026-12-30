<script lang="ts">
  // Catálogo de itens, usado no Inventário da ficha e na criação passo a passo.
  import { ITENS, type ItemCatalogo } from '../lib/catalogo'
  import { CATEGORIAS, TIPOS_ARMA } from '../lib/regras'
  import Catalogo, { type AbaCatalogo } from './Catalogo.svelte'

  let {
    aberto,
    onfechar,
    onadicionar,
    jaAdicionados,
    titulo = 'Adicionar item do catálogo',
    so = () => true,
  }: { aberto: boolean; onfechar: () => void; onadicionar: (i: ItemCatalogo) => void; jaAdicionados: Set<string>; titulo?: string; /** Quais aparecem. */ so?: (i: ItemCatalogo) => boolean } = $props()

  /** Chips a partir de um campo das entradas que passam no filtro da aba. */
  function chipsPor(filtro: (i: ItemCatalogo) => boolean, campo: (i: ItemCatalogo) => string | undefined) {
    const valores = [...new Set(ITENS.filter(filtro).map(campo).filter((v): v is string => !!v))]
    return valores.map((v) => ({ nome: v, filtro: (i: ItemCatalogo) => campo(i) === v }))
  }
  const ehArma = (i: ItemCatalogo) => i.tipo === 'arma'
  const ehGeral = (i: ItemCatalogo) => i.tipo === 'geral' && i.grupo !== 'Itens paranormais'
  const ehParanormal = (i: ItemCatalogo) => i.tipo === 'geral' && i.grupo === 'Itens paranormais'
  const ehAmaldicoado = (i: ItemCatalogo) => i.tipo === 'amaldicoado'
  const abasCatalogo: AbaCatalogo<ItemCatalogo>[] = [
    {
      nome: 'Armas',
      filtro: ehArma,
      chips: [
        ...['Armas simples', 'Armas táticas', 'Armas pesadas'].map((g) => ({ nome: g, filtro: (i: ItemCatalogo) => i.grupo === g })),
        ...TIPOS_ARMA.map((t) => ({ nome: t, filtro: (i: ItemCatalogo) => i.arma?.tipoArma === t })),
      ],
    },
    { nome: 'Munições', filtro: (i) => i.tipo === 'municao' },
    { nome: 'Proteções', filtro: (i) => i.tipo === 'protecao' },
    { nome: 'Equipamento geral', filtro: ehGeral, chips: chipsPor(ehGeral, (i) => i.grupo) },
    { nome: 'Itens paranormais', filtro: ehParanormal },
    { nome: 'Amaldiçoados', filtro: ehAmaldicoado, chips: chipsPor(ehAmaldicoado, (i) => i.elemento) },
  ]
  function etiquetaItem(i: ItemCatalogo) {
    const partes = [`Cat. ${CATEGORIAS[i.categoria]}`]
    if (i.arma) partes.unshift(i.arma.dano)
    if (i.defesa) partes.unshift(`Defesa +${i.defesa}`)
    if (i.elemento) partes.unshift(i.elemento)
    return partes.join(' · ')
  }
</script>

<Catalogo {aberto} {titulo} {onfechar} entradas={ITENS.filter(so)} abas={abasCatalogo.filter((a) => ITENS.some((i) => so(i) && a.filtro(i)))} etiqueta={etiquetaItem} {jaAdicionados} {onadicionar}>
  {#snippet detalhes(i)}
    <dl>
      <dt>Grupo</dt><dd>{i.grupo}</dd>
      <dt>Categoria</dt><dd>{CATEGORIAS[i.categoria]}</dd>
      <dt>Espaços</dt><dd>{i.espacos}</dd>
      {#if i.elemento}<dt>Elemento</dt><dd>{i.elemento}</dd>{/if}
      {#if i.defesa}<dt>Defesa</dt><dd>+{i.defesa}</dd>{/if}
      {#if i.arma}
        <dt>Arma</dt><dd>{i.arma.proficiencia} · {i.arma.tipoArma} · {i.arma.empunhadura}</dd>
        <dt>Dano</dt><dd>{i.arma.dano}{i.arma.danoSecundario ? ` / ${i.arma.danoSecundario}` : ''} {i.arma.tipoDano}</dd>
        <dt>Crítico</dt><dd>{i.arma.critico[0]} / x{i.arma.critico[1]}</dd>
        <dt>Alcance</dt><dd>{i.arma.alcance}</dd>
        {#if i.arma.municao}<dt>Munição</dt><dd>{i.arma.municao}</dd>{/if}
      {/if}
    </dl>
  {/snippet}
</Catalogo>
