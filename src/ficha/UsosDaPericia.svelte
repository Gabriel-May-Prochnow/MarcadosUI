<script module lang="ts">
  /** Quantas vezes cada pessoa já foi socorrida ou acalmada: fica até recarregar a página ou a pessoa mudar. */
  const feitos = $state<Record<string, number>>({})
</script>

<script lang="ts">
  // O que dá para fazer com a perícia: uma lista de nomes, e as opções só do que a pessoa tocar.
  import { getContext } from 'svelte'
  import { AJUDAS, type Ajuda } from '../lib/ajudas'
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto } from '../lib/gasto'
  import { MESA_DA_FICHA, type MesaDaFicha } from '../lib/mesa/alcance'
  import { usarPericia } from '../lib/rolagens'
  import { ANDAR, contaDoUsoDePericia, usosDaPericia, type Dificuldade, type UsoDePericia } from '../lib/usosDePericia'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { pericia }: { pericia: string } = $props()

  const mesa = getContext<MesaDaFicha | undefined>(MESA_DA_FICHA)
  const agente = $derived(ficha.agente!)
  const usos = $derived(usosDaPericia(agente, pericia))
  let aberto = $state('')
  let marcados = $state<number[]>([])
  let semKit = $state(false)
  let bonus = $state(0)
  let soma = $state(0)
  /** `mim`, `outro` ou o token do aliado. */
  let quem = $state('')

  const uso = $derived(usos.find((u) => u.chave === aberto))
  const aliados = $derived(mesa && uso?.aliado ? mesa.aliados((AJUDAS[uso.aliado] as Ajuda).alcance) : [])
  const alvos = $derived([...(uso?.efeito && uso.aliado ? [{ id: 'mim', nome: 'Em mim' }] : []), ...aliados, ...(uso?.aliado && !mesa && uso.efeito ? [{ id: 'outro', nome: 'Em outra pessoa' }] : [])])
  const alvo = $derived(alvos.find((a) => a.id === quem) ?? alvos[0])
  const contagem = $derived(`${agente.id}:${aberto}:${alvo?.id ?? ''}`)
  const vezes = $derived(feitos[contagem] ?? 0)
  const conta = $derived(uso ? contaDoUsoDePericia(uso, { marcados, semKit, vezes, soma }) : null)

  function abrir(u: UsoDePericia) {
    aberto = aberto === u.chave ? '' : u.chave
    marcados = []
    semKit = false
    bonus = 0
    soma = 0
    quem = ''
  }

  const resumo = (u: UsoDePericia) => (u.contra === ANDAR ? 'sem DT' : !u.dts ? `contra ${u.contra}` : `DT ${u.dts.map((d) => d.dt || 'pelo dano').join(', ')}${u.vezes || u.soma ? ' ou mais' : ''}`)

  function rolar(u: UsoDePericia, d: Dificuldade | null) {
    const { aliado, vezes: conta } = u
    const id = alvo?.id
    const qual = contagem
    const emOutro = !!id && id !== 'mim'
    // O bônus à mão entra como mais um ajuste.
    const com = { ...u, ajustes: [...(u.ajustes ?? []), { rotulo: 'Outro', bonus: bonus || 0 }] }
    void usarPericia(pericia, com, d, { marcados: [...marcados, com.ajustes.length - 1], semKit, vezes, soma }, {
      emOutro,
      aoPassar: () => {
        if (conta) feitos[qual] = (feitos[qual] ?? 0) + 1
        if (aliado && emOutro && id !== 'outro') mesa?.ajudar(aliado, 1, [id])
      },
    })
  }
</script>

{#if usos.length}
  <ul class="usos" aria-label="Usos da perícia">
    {#each usos as u (u.chave)}
      <li>
        <button class="nome" aria-expanded={aberto === u.chave} onclick={() => abrir(u)}>
          <span>{u.nome}</span> <small>{resumo(u)}</small>
        </button>
        {#if uso && conta && aberto === u.chave}
          <div class="opcoes" role="group" aria-label={u.nome}>
            <p>{u.explica}</p>
            {#if alvos.length || (mesa && u.aliado)}
              <fieldset>
                <legend>Em quem</legend>
                {#each alvos as a (a.id)}<label><input type="radio" name="alvo-{u.chave}" checked={alvo?.id === a.id} onchange={() => (quem = a.id)} /> {a.nome}</label>{/each}
                {#if mesa && u.aliado && !aliados.length}<small>Nenhum aliado no alcance.</small>{/if}
              </fieldset>
            {/if}
            {#if u.kit || u.ajustes?.length}
              <div class="marcar">
                {#each u.ajustes ?? [] as a, i (a.rotulo)}<label><input type="checkbox" value={i} bind:group={marcados} /> {a.rotulo}</label>{/each}
                {#if u.kit}<label><input type="checkbox" bind:checked={semKit} /> Sem kit, −5</label>{/if}
              </div>
            {/if}
            {#if u.vezes}<label class="numero">{u.vezes} <CampoNumero bind:valor={() => vezes, (n) => (feitos[contagem] = n ?? 0)} min={0} max={20} aria-label={u.vezes} /></label>{/if}
            {#if u.soma}<label class="numero">{u.soma} <CampoNumero bind:valor={soma} min={0} max={200} aria-label={u.soma} /></label>{/if}
            <label class="numero">Outro bônus <CampoNumero bind:valor={bonus} min={-50} max={50} aria-label="Outro bônus" /></label>
            <div class="botoes">
              {#each u.dts ?? [] as d (d.rotulo)}
                <button onclick={() => rolar(u, d)} aria-label="{u.nome}: {d.rotulo}, DT {d.dt + conta.dt}"><Icone nome="d20" tamanho={14} /> {d.rotulo} <b>DT {d.dt + conta.dt}{u.custo ? `, ${u.custo} ${recursoDoGasto(agente).sigla}` : ''}</b></button>
              {/each}
              {#if u.contra}<button onclick={() => rolar(u, null)} aria-label="{u.nome}: rolar{u.contra === ANDAR ? '' : `, contra ${u.contra}`}"><Icone nome="d20" tamanho={14} /> {u.dts ? u.contra : 'Rolar'}</button>{/if}
            </div>
          </div>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  ul {
    margin: 0 0 var(--space-3);
    padding: 0;
    list-style: none;
    color: var(--texto);
  }
  li {
    border-bottom: 1px solid var(--borda);
  }
  .nome {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    width: 100%;
    min-height: 44px;
    padding: 4px 0;
    border: 0;
    background: none;
    text-align: left;
  }
  .nome:hover {
    background: var(--bg-hover);
  }
  .nome[aria-expanded='true'] span {
    color: var(--destaque-forte);
    font-weight: 600;
  }
  .nome small {
    text-align: right;
  }
  small,
  p {
    color: var(--texto-suave);
  }
  p {
    margin: 0 0 var(--space-2);
  }
  .opcoes {
    padding-bottom: var(--space-3);
  }
  fieldset,
  .marcar {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    font-weight: 600;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
  }
  label input {
    width: auto;
    min-height: 0;
  }
  .numero {
    margin-right: var(--space-3);
  }
  .numero :global(input) {
    width: 4em;
    min-height: 40px;
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .botoes button {
    flex: 1 1 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
  }
</style>
