<script lang="ts">
  // O que vale só até o fim da cena: habilidades em uso, Vida e PE temporários.
  import { totalDePontos } from '../lib/pontosTemporarios'
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto } from '../lib/gasto'
  import { emUsoNaCena, nomeBonito } from '../lib/habilidadesAutomaticas'
  import { armasDoRitual } from '../lib/efeitosDeRitual'
  import { acabarCena, passarVeneno, tirarPontosTemporarios, tirarUmaVez, tirarVidaTemporaria, trocarArmaDoRitual } from '../lib/rolagens'
  import { PERIGOS } from '../lib/perigos'
  import { efeitosEmUso } from '../lib/efeitosDeCena'
  import { ehMarcaDeUso } from '../lib/acoesDaVez'
  import { emprestadosDaCena } from '../lib/emprestados'
  import Sustentados from './Sustentados.svelte'
  import Icone from '../componentes/Icone.svelte'

  /** No computador, o painel de Status já mostra. */
  let { soNoCelular = false }: { soNoCelular?: boolean } = $props()
  const agente = $derived(ficha.agente!)
  const emUso = $derived(emUsoNaCena(agente))
  const efeitos = $derived(efeitosEmUso(agente))
  const venenos = $derived(agente.scene.poisons.filter((v) => PERIGOS[v.key]))
  const PONTOS = [{ chave: 'tempPe', ate: 'até o fim da cena' }, { chave: 'lastingPe', ate: 'até gastar' }] as const
  /** Habilidades de uma vez por cena já usadas. */
  const usadas = $derived(agente.scene.effects.filter(ehMarcaDeUso).length)
  /** Itens improvisados. */
  const naHora = $derived(agente.inventory.items.filter((i) => i.temporary).length)
  /** Habilidades e rituais de outra pessoa. */
  const emprestados = $derived(emprestadosDaCena(agente))
  /** Há algo que acaba com a cena. */
  const daCena = $derived(usadas > 0 || emUso.length > 0 || efeitos.length > 0 || agente.scene.tempPe > 0 || venenos.length > 0 || agente.scene.tempPv.length > 0 || naHora > 0 || emprestados > 0)
</script>

{#if emprestados || naHora || usadas || emUso.length || efeitos.length || totalDePontos(agente.scene) || agente.scene.tempPv.length || venenos.length}
  <div class="cena" class:soNoCelular role="group" aria-label="Nesta cena">
    <strong>{daCena ? 'Nesta cena' : 'Guardado'}</strong>
    {#each PONTOS as { chave, ate } (chave)}
      {@const n = agente.scene[chave]}
      {#if n}
        <span class="item">
          <span>+{n} {recursoDoGasto(agente).sigla} {n > 1 ? 'temporários' : 'temporário'} <small>{ate}</small></span>
          {#if !ficha.somenteLeitura}<button class="botao-icone" onclick={() => tirarPontosTemporarios(chave)} aria-label="Tirar os {recursoDoGasto(agente).sigla} temporários, {ate}"><Icone nome="fechar" tamanho={14} /></button>{/if}
        </span>
      {/if}
    {/each}
    {#each agente.scene.tempPv as v (v.source)}
      <span class="item">
        <span>+{v.amount} de Vida temporária <small>{v.source}{v.physical ? ', só contra dano físico' : ''}</small></span>
        {#if !ficha.somenteLeitura}<button class="botao-icone" onclick={() => tirarVidaTemporaria(v.source)} aria-label="Tirar a Vida temporária: {v.source}"><Icone nome="fechar" tamanho={14} /></button>{/if}
      </span>
    {/each}
    {#each venenos as v (v.attack)}
      {@const p = PERIGOS[v.key]}
      <span class="item">
        <span>{p.nome} <small>em {agente.attacks.find((a) => a.id === v.attack)?.name || 'uma arma'}, até acertar: Fortitude DT {p.dt}</small></span>
        {#if !ficha.somenteLeitura}<button class="botao-icone" onclick={() => passarVeneno(v.attack, '')} aria-label="Tirar {p.nome}"><Icone nome="fechar" tamanho={14} /></button>{/if}
      </span>
    {/each}
    {#each emUso as x (x.nome)}
      <span class="item">
        <span>{nomeBonito(x.h)}{x.forca > 1 ? ` ×${x.forca}` : ''} <small>{x.a.resumo}</small></span>
        {#if !ficha.somenteLeitura}
          <button class="botao-icone" onclick={() => acabarCena(x.nome)} aria-label="Tirar {nomeBonito(x.h)}"><Icone nome="fechar" tamanho={14} /></button>
        {/if}
      </span>
    {/each}
    <Sustentados />
    {#if naHora}<span class="item"><span><small>{naHora === 1 ? 'Um item que some do inventário' : `${naHora} itens que somem do inventário`}</small></span></span>{/if}
    {#if emprestados}<span class="item"><span><small>{emprestados === 1 ? 'Uma habilidade ou ritual que sai da ficha' : `${emprestados} habilidades e rituais que saem da ficha`}</small></span></span>{/if}
    {#if usadas}<span class="item"><span><small>{usadas === 1 ? 'Uma habilidade de uma vez por cena já usada' : `${usadas} habilidades de uma vez por cena já usadas`}</small></span></span>{/if}
    {#each efeitos.filter((x) => ficha.somenteLeitura || !x.efeito.sustentada) as x (x.chave)}
      <span class="item">
        <span>{x.efeito.nome}{x.forca > 1 ? ` ×${x.forca}` : ''} <small>{x.efeito.resumo}</small>
          {#if x.efeito.naArma && !ficha.somenteLeitura}
            {@const { naArma } = x.efeito}
            <select value={naArma.escolhida} onchange={(e) => trocarArmaDoRitual(x.chave, e.currentTarget.value)} aria-label="Arma de {x.efeito.nome}">
              {#if !naArma.escolhida}<option value="">Todas: escolha a arma</option>{/if}
              {#each armasDoRitual(agente, naArma.soPerto) as a (a.id)}<option value={a.id}>{a.name || 'Ataque sem nome'}</option>{/each}
            </select>
          {/if}
          {#if x.efeito.umDado && !ficha.somenteLeitura}
            <button class="menor" aria-pressed={ficha.dadoArmado === x.chave} onclick={() => (ficha.dadoArmado = ficha.dadoArmado === x.chave ? '' : x.chave)}>{ficha.dadoArmado === x.chave ? 'Entra no próximo teste' : `Somar ${x.efeito.umDado.dados} no próximo teste`}</button>
          {:else if x.efeito.conta && !ficha.somenteLeitura}
            <button class="menor" onclick={() => tirarUmaVez(x.chave)}>{x.efeito.conta}</button>
          {/if}
        </span>
        {#if !ficha.somenteLeitura}
          <button class="botao-icone" onclick={() => acabarCena(x.chave)} aria-label="Tirar {x.efeito.nome}"><Icone nome="fechar" tamanho={14} /></button>
        {/if}
      </span>
    {/each}
    {#if daCena && !ficha.somenteLeitura}<button class="fim" onclick={() => acabarCena()}>Fim da cena</button>{/if}
  </div>
{/if}

<style>
  .cena {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: var(--space-3) 0;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--destaque);
    border-radius: var(--raio);
    background: var(--bg-campo);
  }
  .item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .item > span {
    min-width: 0;
  }
  select {
    max-width: 100%;
    min-height: 44px;
  }
  .menor[aria-pressed='true'] {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 18%, transparent);
  }
  .item button {
    flex: none;
    min-width: 44px;
    min-height: 44px;
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
  .fim {
    min-height: 44px;
  }
  @media (min-width: 761px) {
    .soNoCelular {
      display: none;
    }
  }
</style>
