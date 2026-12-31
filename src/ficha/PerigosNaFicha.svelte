<script lang="ts">
  // Venenos, doenças e outros perigos que ainda valem: o próximo teste num toque, e como sair deles.
  import { ficha } from '../lib/estado.svelte'
  import { dtDoPerigo, periciaDoPerigo, perigoDe, resumoDoPerigo } from '../lib/perigos'
  import { nomePericia } from '../lib/regras'
  import { enfrentarPerigo, sairDoPerigo } from '../lib/rolagens'

  const lista = $derived(ficha.agente!.hazards.flatMap((e) => {
      const p = perigoDe(e.key)
      // O eco e o vínculo dependem de quem conjurou: quem rola é a mesa.
      return p ? [{ e, p, dt: dtDoPerigo(e.key, e), rola: !p.ataque && !p.eco && !p.vinculo }] : []
    }))
</script>

{#if lista.length}
  <div class="perigos" role="group" aria-label="Perigos">
    {#each lista as { e, p, dt, rola } (e.key)}
      <div>
        <p><b>{p.nome}</b> <small>{resumoDoPerigo(e)}</small></p>
        {#if !ficha.somenteLeitura}
          <div class="botoes">
            {#if rola}<button class="botao-primario" onclick={() => enfrentarPerigo(e.key)}>{p.repete?.quando ?? 'Fim da cena'}: {dt === null ? 'rolar o dano' : `${nomePericia(periciaDoPerigo(p, e)!)} DT ${dt}`}</button>{/if}
            <button onclick={() => sairDoPerigo(e.key)}>{p.grupo === 'ambiente' ? 'Saí' : p.grupo === 'ritual' ? 'Acabou' : 'Curado'}</button>
          </div>
        {/if}
      </div>
    {/each}
  </div>
{/if}

<style>
  .perigos {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin-block: var(--space-3);
    padding: var(--space-3);
    border: 1px solid var(--aviso);
    border-radius: var(--raio);
  }
  p {
    margin: 0 0 var(--space-2);
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .botoes button {
    min-height: 40px;
  }
  .botoes .botao-primario {
    flex: 1 1 auto;
  }
</style>
