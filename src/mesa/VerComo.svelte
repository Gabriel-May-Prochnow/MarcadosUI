<script lang="ts">
  // De quem é a vista que o mestre confere: todos os jogadores, um deles ou um token qualquer.
  import type { SalaMestre } from '../lib/mesa/sala.svelte'

  let { sala, jogadores }: { sala: SalaMestre; jogadores: string[] } = $props()

  const tokens = $derived(sala.cena.tokens.filter((t) => !t.objeto && !t.oculto && t.nome))
  const valor = $derived(sala.vendoToken ? `token:${sala.vendoToken}` : sala.vendoComo ? `nome:${sala.vendoComo}` : '')

  function escolher(v: string) {
    sala.vendoToken = v.startsWith('token:') ? v.slice(6) : null
    sala.vendoComo = v.startsWith('nome:') ? v.slice(5) : null
  }
</script>

<select onchange={(e) => escolher(e.currentTarget.value)}>
  <option value="" selected={!valor}>os jogadores juntos</option>
  {#if jogadores.length}
    <optgroup label="Um jogador">{#each jogadores as nome (nome)}<option value="nome:{nome}" selected={valor === `nome:${nome}`}>{nome}</option>{/each}</optgroup>
  {/if}
  {#if tokens.length && sala.cena.visaoLigada}
    <optgroup label="Um token">{#each tokens as t (t.id)}<option value="token:{t.id}" selected={valor === `token:${t.id}`}>{jogadores.includes(t.nome) ? `Token ${t.nome}` : t.nome}</option>{/each}</optgroup>
  {/if}
</select>
