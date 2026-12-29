<script lang="ts">
  // Os personagens da campanha, para marcar quem entra. Começa com quem está nesta cena, ou todos.
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'

  let { mestre, escolhidos = $bindable() }: { mestre: SalaMestre; /** Null = ainda não mexeu. */ escolhidos: string[] | null } = $props()

  const sugeridos = $derived.by(() => {
    const aqui = mestre.fichas.filter((f) => mestre.cena.tokens.some((t) => t.fichaId === f.id && !t.oculto)).map((f) => f.id)
    return aqui.length ? aqui : mestre.fichas.map((f) => f.id)
  })
  const marcados = $derived((escolhidos ?? sugeridos).filter((id) => mestre.fichas.some((f) => f.id === id)))
  export const lista = () => marcados
  const mudar = (id: string, entra: boolean) => (escolhidos = entra ? [...marcados, id] : marcados.filter((x) => x !== id))
</script>

<fieldset>
  <legend>Quem participa</legend>
  {#each mestre.fichas as f (f.id)}
    <label><input type="checkbox" checked={marcados.includes(f.id)} onchange={(e) => mudar(f.id, e.currentTarget.checked)} /> <span>{f.nome || 'Sem nome'}</span></label>
  {:else}
    <p>Nenhuma ficha nesta campanha ainda. Cada jogador escolhe a dele na página da campanha.</p>
  {/each}
</fieldset>

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    color: var(--texto-suave);
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 36px;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
    color: var(--texto-suave);
  }
</style>
