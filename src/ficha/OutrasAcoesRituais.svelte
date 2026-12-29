<script lang="ts">
  // O que se usa pouco com rituais, recolhido no fim da aba: tentar um que o personagem não conhece.
  import { ficha } from '../lib/estado.svelte'
  import { novoRitual, type Ritual } from '../lib/esquema'
  import { comecarConjuracao } from '../lib/conjuracao.svelte'
  import { expressaoValida } from '../lib/dados'
  import { ritualDoCatalogo } from '../lib/catalogo'
  import { CUSTO_CIRCULO, ELEMENTOS, LIMITE_NOME } from '../lib/regras'
  import CatalogoRituais from '../componentes/CatalogoRituais.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'

  const agente = $derived(ficha.agente!)
  const conhecidos = $derived(new Set(agente.rituals.list.map((r) => r.catalogId).filter(Boolean)))
  let aberta = $state(false)
  let catalogo = $state(false)
  let rascunho = $state<Ritual | null>(null)
  const certo = $derived(!rascunho?.forms.normal.trim() || expressaoValida(rascunho.forms.normal))

  function tentar(r: Ritual) {
    catalogo = false
    rascunho = null
    comecarConjuracao(r, true)
  }
</script>

<section>
  <button class="abrir" aria-expanded={aberta} onclick={() => (aberta = !aberta)}><span>Outras ações com rituais</span> <span class="seta"><Icone nome="chevron" tamanho={14} /></span></button>
  {#if aberta}
    <div class="dentro">
      <strong>Tentar um ritual desconhecido</strong>
      <p>Para quem tem treinamento em Ocultismo e alguma informação sobre o ritual, se o mestre aceitar. São as três etapas da conjuração complexa, com +5 na DT. Se falhar, vem um desastre paranormal: pode custar um atributo para sempre ou a vida.</p>
      {#if !agente.skills.ocultismo.training}<p class="aviso">Este personagem não tem treinamento em Ocultismo.</p>{/if}
      <div class="botoes">
        <button disabled={ficha.somenteLeitura} onclick={() => (catalogo = true)}><Icone nome="livro" tamanho={14} /> Escolher no catálogo</button>
        <button disabled={ficha.somenteLeitura} onclick={() => (rascunho = novoRitual())}><Icone nome="lapis" tamanho={14} /> Um que não está lá</button>
      </div>
    </div>
  {/if}
</section>

<CatalogoRituais aberto={catalogo} titulo="Tentar um ritual desconhecido" verbo="Tentar" onfechar={() => (catalogo = false)} jaAdicionados={conhecidos} onadicionar={(r) => tentar(ritualDoCatalogo(r))} />

<Modal aberto={rascunho !== null} titulo="Ritual desconhecido" onfechar={() => (rascunho = null)}>
  {#if rascunho}
    <form id="form-desconhecido" class="grade-form" onsubmit={(e) => (e.preventDefault(), certo && tentar(rascunho!))}>
      <label class="largo"><span class="rotulo">Nome</span><input bind:value={rascunho.name} required maxlength={LIMITE_NOME} /></label>
      <label><span class="rotulo">Elemento</span><select bind:value={rascunho.element}>{#each ELEMENTOS as el (el)}<option>{el}</option>{/each}</select></label>
      <label><span class="rotulo">Círculo</span><select bind:value={rascunho.circle}>{#each [1, 2, 3, 4] as n (n)}<option value={n}>{n}º ({CUSTO_CIRCULO[n]} PE)</option>{/each}</select></label>
      <label><span class="rotulo">Dados</span><input bind:value={rascunho.forms.normal} placeholder="ex.: 3d8+3" class:invalido={!certo} /></label>
      <label><span class="rotulo">Resistência</span><input bind:value={rascunho.resistance} /></label>
    </form>
  {/if}
  {#snippet rodape()}
    <button onclick={() => (rascunho = null)}>Cancelar</button>
    <button class="botao-primario" type="submit" form="form-desconhecido" disabled={!certo}>Começar</button>
  {/snippet}
</Modal>

<style>
  section {
    margin-top: var(--space-4);
  }
  .abrir {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: 44px;
    border: none;
    background: none;
    color: var(--texto-suave);
  }
  .seta {
    display: inline-grid;
    transform: rotate(-90deg);
    transition: transform 0.15s;
  }
  [aria-expanded='true'] .seta {
    transform: none;
  }
  .dentro {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
  }
  p {
    margin: 0;
    color: var(--texto-suave);
  }
  .aviso {
    color: var(--aviso);
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .botoes button {
    flex: 1 1 160px;
    min-height: 44px;
  }
  .invalido {
    border-color: var(--perigo);
  }
</style>
