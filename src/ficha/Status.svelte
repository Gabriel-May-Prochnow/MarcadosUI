<script lang="ts">
  import { ficha } from '../lib/estado.svelte'
  import { OPCOES_NEX } from '../lib/regras'
  import { ehSobrevivente, estagioDe } from '../lib/sobrevivente'
  import { mudarCondicaoNaFicha } from '../lib/condicoes'
  import { conta } from '../lib/conta.svelte'
  import { tema } from '../lib/tema.svelte'
  import { ELEMENTOS_AFINIDADE, NEX_AFINIDADE, nomeTema, temaDaAfinidade, type Afinidade } from '../lib/temas'
  import Condicoes from '../componentes/Condicoes.svelte'
  import BarraRecurso from './BarraRecurso.svelte'
  import NestaCena from './NestaCena.svelte'
  import BonusGuardados from './BonusGuardados.svelte'
  import Interludio from './Interludio.svelte'
  import Medo from './Medo.svelte'
  import Perigos from './Perigos.svelte'
  import PerigosNaFicha from './PerigosNaFicha.svelte'
  import Icone from '../componentes/Icone.svelte'

  const agente = $derived(ficha.agente!)
  const calc = $derived(ficha.calc!)
  let interludio = $state(false)
  let perigos = $state(false)

  function definirLimitePe(valor: number) {
    if (!Number.isFinite(valor)) return
    const v = Math.max(0, Math.trunc(valor))
    agente.peLimitOverride = v === calc.limitePeCalculado ? null : v
  }

  /** A afinidade muda o tema da ficha e o do site; o mestre mexendo na ficha de outra pessoa não muda o dele. */
  function definirAfinidade(nova: Afinidade) {
    const antes = agente.affinity
    const elemento = temaDaAfinidade(nova)
    agente.affinity = nova
    if (elemento) agente.theme = elemento
    else if (agente.theme && agente.theme === temaDaAfinidade(antes)) agente.theme = ''
    if (!conta.usuario || !agente.ownerId || agente.ownerId === conta.usuario.uid) tema.seguirAfinidade(antes, nova)
  }
</script>

<section class="painel">
  <div class="numeros">
    {#if ehSobrevivente(agente)}
      <label title="Sobrevivente está no NEX 0% e sobe por estágio">
        <span class="rotulo">Estágio</span>
        <select value={estagioDe(agente)} onchange={(e) => (agente.info.stage = Number(e.currentTarget.value))}>
          {#each [1, 2, 3, 4, 5] as n (n)}<option value={n}>{n}</option>{/each}
        </select>
      </label>
    {:else}
    <label>
      <span class="rotulo">NEX</span>
      <select bind:value={agente.nex}>
        {#each OPCOES_NEX as nex (nex)}<option value={nex}>{nex}%</option>{/each}
      </select>
    </label>
    {/if}
    <label>
      <span class="rotulo">PE / turno</span>
      <input
        type="number"
        value={calc.limitePe}
        onchange={(e) => definirLimitePe(e.currentTarget.valueAsNumber)}
        title="Pela regra: {calc.limitePeCalculado}"
        class:manual={agente.peLimitOverride !== null}
      />
    </label>
    <div class="deslocamento">
      <span class="rotulo">Deslocamento</span>
      <div>
        <input
          type="number"
          step="1.5"
          min="0"
          value={agente.movement.meters}
          oninput={(e) => {
            const v = e.currentTarget.valueAsNumber
            if (Number.isFinite(v)) agente.movement.meters = Math.max(0, v)
          }}
          aria-label="Deslocamento em metros"
        />
        <span>m</span>
        <span class="quadrados">{calc.deslocamentoQuadrados} q</span>
      </div>
    </div>
  </div>

  {#if agente.nex >= NEX_AFINIDADE}
    <label class="afinidade" class:falta={!agente.affinity}>
      <span class="rotulo">Afinidade</span>
      <select value={agente.affinity} onchange={(e) => definirAfinidade(e.currentTarget.value as Afinidade)}>
        {#if !agente.affinity}<option value="">Escolher elemento ou ficar sem</option>{/if}
        {#each ELEMENTOS_AFINIDADE as el (el)}<option value={el}>{nomeTema(el)}</option>{/each}
        <option value="nenhuma">Sem afinidade</option>
      </select>
    </label>
  {/if}

  <div class="barras">
    <BarraRecurso chave="pv" icone="vida" rotulo="Vida" cor="var(--pv)" />
    {#if agente.optionalRules.determination}
      <BarraRecurso chave="pd" icone="determinacao" rotulo="Determinação" cor="var(--pd)" />
    {:else}
      <BarraRecurso chave="san" icone="sanidade" rotulo="Sanidade" cor="var(--san)" />
      <BarraRecurso chave="pe" icone="esforco" rotulo="Esforço" cor="var(--pe)" />
    {/if}
  </div>

  <NestaCena />
  <Medo />
  <PerigosNaFicha />

  <div class="descanso">
    {#if !ficha.somenteLeitura}
      <button class="interludio" onclick={() => (interludio = true)}><Icone nome="descanso" tamanho={18} /> Interlúdio</button>
    {/if}
    <BonusGuardados status />
  </div>
  <Interludio aberto={interludio} onfechar={() => (interludio = false)} />

  <div class="condicoes">
    {#each [{ modo: 'dying', marcas: 'deathMarks', nome: 'Morrendo', cor: 'var(--pv)' }, { modo: 'maddening', marcas: 'madnessMarks', nome: 'Enlouquecendo', cor: 'var(--san)' }] as const as c (c.modo)}
      <div class="condicao" class:ativa={agente.conditions[c.modo]} style:--cor={c.cor}>
        <label class="interruptor">
          <input type="checkbox" bind:checked={agente.conditions[c.modo]} />
          {c.nome}
        </label>
        <div class="marcas" role="group" aria-label="Marcas de {c.nome}">
          {#each agente.conditions[c.marcas] as _, i (i)}
            <input
              type="checkbox"
              bind:checked={agente.conditions[c.marcas][i]}
              aria-label="{c.nome}: marca {i + 1}"
            />
          {/each}
        </div>
      </div>
    {/each}
  </div>

  <div class="outras">
    <Condicoes
      ativas={agente.conditions.active}
      sem={['morrendo', 'enlouquecendo']}
      mudar={(chave, ligar) => mudarCondicaoNaFicha(agente.conditions, chave, ligar)}
    >
      {#snippet extra()}
        {#if !ficha.somenteLeitura}<button class="perigo" onclick={() => (perigos = true)} title="Venenos, doenças, quedas, fome, frio e armadilhas"><Icone nome="alerta" tamanho={14} /> Perigo</button>{/if}
      {/snippet}
    </Condicoes>
    <Perigos aberto={perigos} onfechar={() => (perigos = false)} />
  </div>

  <label class="opcional" title="Regra opcional de Sobrevivendo ao Horror: troca Sanidade e Esforço por Determinação">
    <input type="checkbox" bind:checked={agente.optionalRules.determination} />
    Usar Determinação (PD)
  </label>
  {#if !agente.optionalRules.determination}
    <label class="opcional" title="Regra opcional de Sobrevivendo ao Horror: com 0 de Sanidade, um efeito de medo no lugar da insanidade">
      <input type="checkbox" bind:checked={agente.optionalRules.fear} />
      Usar Medo em jogo
    </label>
  {/if}
</section>

<style>
  .numeros {
    display: grid;
    grid-template-columns: 1fr 1fr 1.4fr;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }
  label,
  .deslocamento {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .numeros input,
  .numeros select {
    width: 100%;
    font-size: var(--texto-g);
    font-weight: 600;
  }
  .afinidade {
    margin-bottom: var(--space-4);
  }
  .afinidade.falta select {
    border-color: var(--aviso);
  }
  .deslocamento div {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .deslocamento input {
    width: 4em;
  }
  .quadrados {
    margin-left: auto;
    color: var(--texto-suave);
    font-weight: 600;
  }
  .manual {
    border-color: var(--aviso);
  }
  .barras {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .descanso {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .interludio {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 44px;
  }
  .condicoes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .condicao {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-2);
    border: 1px solid var(--borda);
    border-radius: var(--raio-p);
  }
  .condicao.ativa {
    border-color: var(--cor);
    background: color-mix(in srgb, var(--cor) 12%, transparent);
  }
  .interruptor,
  .opcional {
    flex-direction: row;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--texto-p);
    font-weight: 600;
  }
  .marcas {
    display: flex;
    gap: var(--space-1);
  }
  .marcas input {
    accent-color: var(--cor);
    width: 18px;
    height: 18px;
  }
  .perigo {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 32px;
    font-size: var(--texto-p);
  }
  @media (max-width: 760px) {
    .perigo {
      min-height: 40px;
    }
  }
  .outras {
    margin-top: var(--space-2);
  }
  .opcional {
    margin-top: var(--space-3);
    color: var(--texto-fraco);
    font-weight: 400;
  }
</style>
