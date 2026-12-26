<script lang="ts">
  // Poderes que a pessoa escolhe: uma linha por vaga e a janela do catálogo. Usado na criação e em "Passar de nível".
  import type { PoderCatalogo } from '../lib/catalogo'
  import { CRIACAO_CLASSES } from '../lib/catalogo/criacao'
  import { poderPorId, type SituacaoRequisito, type VagaPoder } from '../lib/criacao'
  import type { ClasseCalculo } from '../lib/regras'
  import Catalogo, { type AbaCatalogo } from '../componentes/Catalogo.svelte'
  import Icone from '../componentes/Icone.svelte'
  import TextoPoder from './TextoPoder.svelte'

  interface Props {
    vagas: VagaPoder[]
    classe: ClasseCalculo | ''
    /** Chave da vaga → id do catálogo. */
    escolhidos: Record<string, string>
    opcoes: (v: VagaPoder) => PoderCatalogo[]
    requisito: (p: PoderCatalogo, v: VagaPoder) => SituacaoRequisito
    mudar: (escolhidos: Record<string, string>) => void
    /** Aviso curto sobre escolher o poder nesta vaga. */
    nota?: (p: PoderCatalogo, v: VagaPoder) => string
  }
  let { vagas, classe, escolhidos, opcoes, requisito, mudar, nota = () => '' }: Props = $props()

  const outraClasse = $derived(classe ? CRIACAO_CLASSES[classe].versatilidade : undefined)
  let vagaAberta = $state<VagaPoder | null>(null)
  const entradas = $derived(vagaAberta ? opcoes(vagaAberta) : [])
  const abas = $derived.by(() => {
    const todas: AbaCatalogo<PoderCatalogo>[] = [
      { nome: `Poderes de ${classe}`, filtro: (p) => p.tipo === 'classe' && p.classe === classe },
      { nome: `Poderes de ${outraClasse}`, filtro: (p) => p.tipo === 'classe' && p.classe !== classe },
      { nome: 'Outra trilha', filtro: (p) => p.tipo === 'trilha' },
      { nome: 'Poderes gerais', filtro: (p) => p.tipo === 'geral' },
      {
        nome: vagaAberta?.tipo === 'paranormal' ? 'Paranormais' : 'Paranormais (Transcender)',
        filtro: (p) => p.tipo === 'paranormal',
        chips: ['Conhecimento', 'Energia', 'Morte', 'Sangue'].map((el) => ({ nome: el, filtro: (p: PoderCatalogo) => !!p.elemento?.includes(el) })),
      },
    ]
    return todas.filter((a) => entradas.some(a.filtro))
  })
  const situacao = (p: PoderCatalogo) => requisito(p, vagaAberta!)
  function etiqueta(p: PoderCatalogo) {
    const partes = [p.tipo === 'trilha' ? p.trilha : p.tipo === 'paranormal' ? p.elemento : '']
    if (p.requisitos) partes.push({ ok: `Pede ${p.requisitos}`, falta: `Falta: ${p.requisitos}`, conferir: `Confira: ${p.requisitos}` }[situacao(p)])
    partes.push(nota(p, vagaAberta!))
    return partes.filter(Boolean).join(' · ')
  }
  function usar(p: PoderCatalogo) {
    if (!vagaAberta) return
    mudar({ ...escolhidos, [vagaAberta.chave]: p.id })
    vagaAberta = null
  }
  function tirar(chave: string) {
    const { [chave]: _, ...poderes } = escolhidos
    mudar(poderes)
  }
</script>

<ul>
  {#each vagas as v (v.chave)}
    {@const p = poderPorId(escolhidos[v.chave] ?? '')}
    <li>
      <span class="nex">{v.nex}%</span>
      <div class="corpo">
        {#if p}
          <TextoPoder poder={p} motivo={[v.titulo, nota(p, v)].filter(Boolean).join(' · ')} />
          {#if p.requisitos}
            {@const s = requisito(p, v)}
            {#if s !== 'ok'}<p class="requisito">{s === 'falta' ? 'Falta o pré-requisito' : 'Confira o pré-requisito'}: {p.requisitos}</p>{/if}
          {/if}
        {:else}
          <strong>{v.titulo}</strong>
          {#if v.tipo === 'versatilidade'}<small>Um poder da classe ou o primeiro poder de outra trilha</small>{/if}
        {/if}
      </div>
      <button type="button" class:botao-primario={!p} onclick={() => (vagaAberta = v)} aria-label="{p ? 'Trocar' : 'Escolher'}: {v.titulo}, NEX {v.nex}%">{p ? 'Trocar' : 'Escolher'}</button>
      {#if p}
        <button type="button" class="botao-icone" onclick={() => tirar(v.chave)} title="Tirar" aria-label="Tirar {p.nome}"><Icone nome="fechar" tamanho={16} /></button>
      {/if}
    </li>
  {/each}
</ul>

{#if vagaAberta}
  <Catalogo
    aberto
    titulo="{vagaAberta.titulo}, NEX {vagaAberta.nex}%"
    onfechar={() => (vagaAberta = null)}
    {entradas}
    {abas}
    {etiqueta}
    onadicionar={usar}
    comNaoOficiais={!!outraClasse}
  >
    {#snippet detalhes(p)}
      <dl>
        {#if p.requisitos}<dt>Pré-requisito</dt><dd>{p.requisitos}</dd>{/if}
        {#if p.custo}<dt>Custo</dt><dd>{p.custo}</dd>{/if}
        {#if p.tipo === 'paranormal' && vagaAberta?.tipo !== 'paranormal'}<dt>Preço</dt><dd>Não recebe a Sanidade deste aumento de NEX</dd>{/if}
      </dl>
    {/snippet}
  </Catalogo>
{/if}

<style>
  small {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) 0;
    border-top: 1px solid var(--borda);
  }
  .corpo {
    flex: 1;
    min-width: 0;
  }
  .corpo > strong {
    display: block;
  }
  .nex {
    min-width: 42px;
    font-weight: 700;
    color: var(--texto-suave);
  }
  .requisito {
    margin: var(--space-1) 0 0;
    color: var(--aviso);
  }
</style>
