<script lang="ts">
  // Catálogo de poderes e habilidades, usado em Habilidades e nas que emprestam um poder por um tempo.
  import { etiquetaPoder, PODERES, type PoderCatalogo } from '../lib/catalogo'
  import type { SituacaoRequisito } from '../lib/criacao'
  import { descreverAutomacao } from '../lib/descreverAutomacao'
  import Catalogo, { type AbaCatalogo } from './Catalogo.svelte'

  let {
    aberto,
    onfechar,
    onadicionar,
    jaAdicionados,
    titulo = 'Adicionar habilidade do catálogo',
    verbo,
    so = () => true,
    requisito,
  }: { aberto: boolean; onfechar: () => void; onadicionar: (p: PoderCatalogo) => void; jaAdicionados: Set<string>; titulo?: string; verbo?: string; /** Quais aparecem. */ so?: (p: PoderCatalogo) => boolean; /** Confere o pré-requisito, para mostrar ao lado do nome. */ requisito?: (p: PoderCatalogo) => SituacaoRequisito } = $props()

  function etiqueta(p: PoderCatalogo) {
    const situacao = requisito && p.requisitos ? { ok: 'Pede', falta: 'Falta', conferir: 'Confira' }[requisito(p)] : ''
    return [etiquetaPoder(p), situacao && `${situacao}: ${p.requisitos}`].filter(Boolean).join(' · ')
  }

  function abaDeClasse(classe: string, nomePoderes: string): AbaCatalogo<PoderCatalogo> {
    const daClasse = PODERES.filter((p) => p.classe === classe)
    const trilhas = [...new Set(daClasse.filter((p) => p.trilha).map((p) => p.trilha!))]
    const chips = [
      { nome: nomePoderes, filtro: (p: PoderCatalogo) => p.tipo === 'classe' },
      { nome: 'Habilidades de classe', filtro: (p: PoderCatalogo) => p.tipo === 'habilidade' },
      ...trilhas.map((t) => ({ nome: t, filtro: (p: PoderCatalogo) => p.trilha === t })),
    ].filter((c) => daClasse.some(c.filtro))
    return { nome: classe, filtro: (p) => p.classe === classe, chips }
  }

  const ELEMENTOS_PODER = ['Conhecimento', 'Energia', 'Morte', 'Sangue', 'Varia']
  const abasCatalogo: AbaCatalogo<PoderCatalogo>[] = [
    abaDeClasse('Combatente', 'Poderes de Combatente'),
    abaDeClasse('Especialista', 'Poderes de Especialista'),
    abaDeClasse('Ocultista', 'Poderes de Ocultista'),
    abaDeClasse('Sobrevivente', 'Poderes de Sobrevivente'),
    // Classes do Homebrews 1.1 (não oficial): só aparecem com esse livro ligado.
    abaDeClasse('Arcano', 'Poderes de Arcano'),
    abaDeClasse('Holista', 'Poderes de Holista'),
    { nome: 'Origens', filtro: (p) => p.tipo === 'origem' },
    {
      nome: 'Poderes Paranormais',
      filtro: (p) => p.tipo === 'paranormal',
      chips: ELEMENTOS_PODER.map((el) => ({ nome: el, filtro: (p: PoderCatalogo) => !!p.elemento?.includes(el) })),
    },
    { nome: 'Poderes Gerais', filtro: (p) => p.tipo === 'geral' },
  ]

  /** Poderes primeiro (por nome); depois as trilhas, cada uma em ordem de NEX/estágio. */
  const ordemPoder = (p: PoderCatalogo) =>
    p.trilha ? `1 ${p.trilha} ${String(p.nex ?? p.estagio ?? 0).padStart(2, '0')}` : `0 ${p.nome}`
</script>

<Catalogo {aberto} {titulo} {verbo} {onfechar} entradas={PODERES.filter(so)} abas={abasCatalogo.filter((a) => PODERES.some((p) => so(p) && a.filtro(p)))} {etiqueta} {jaAdicionados} {onadicionar} ordem={ordemPoder}>
  {#snippet detalhes(p)}
    <dl>
      <dt>Tipo</dt><dd>{etiquetaPoder(p)}</dd>
      {#if p.requisitos}<dt>Pré-requisito</dt><dd>{p.requisitos}</dd>{/if}
      {#if p.custo}<dt>Custo</dt><dd>{p.custo}</dd>{/if}
      {#if p.automacao?.length}<dt>Automação</dt><dd>{p.automacao.map((a) => descreverAutomacao({ perNex: 0, flat: 0, ...a })).join(', ')}</dd>{/if}
    </dl>
  {/snippet}
</Catalogo>
