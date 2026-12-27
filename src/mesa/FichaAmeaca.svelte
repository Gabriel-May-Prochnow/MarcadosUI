<script lang="ts">
  // Os números de uma ameaça do catálogo ou de uma criatura do mestre, para consulta. Com `rolar`, os testes viram botões.
  import { textoFonte } from '../lib/catalogo'
  import { lerTesteAmeaca, SEM_TESTE_DE_ATAQUE, type NumerosAmeaca } from '../lib/mesa/ameacas'
  import type { TesteMesa } from '../lib/mesa/cena'

  let { ameaca: a, rolar }: { ameaca: NumerosAmeaca; rolar?: (nome: string, teste: TesteMesa) => void } = $props()

  const testes = $derived(
    ([['Fortitude', a.fortitude], ['Reflexos', a.reflexos], ['Vontade', a.vontade], ['Percepção', a.percepcao]] as const).flatMap(([nome, teste]) => (teste ? [{ nome, teste }] : [])),
  )
  const linhas = $derived(
    [
      ['Atributos', Object.values(a.atributos).some((v) => v !== null) && Object.entries(a.atributos).map(([k, v]) => `${k} ${v ?? '–'}`).join(', ')],
      ['Deslocamento', a.deslocamento],
      ['Presença', a.presenca && `DT ${a.presenca.dt}, ${a.presenca.dano} mental; imune com NEX ${a.presenca.nexImune}%`],
      ['Resistências', a.resistencias.join(', ')],
      ['Imunidades', a.imunidades.join(', ')],
      ['Vulnerável a', a.vulnerabilidades.join(', ')],
    ].filter((l): l is [string, string] => !!l[1]),
  )
  const semAtaques = $derived(
    a.ataques.length
      ? ''
      : SEM_TESTE_DE_ATAQUE.includes(a.id)
        ? 'Não faz teste de ataque: o dano dela está no livro. '
        : 'Os ataques desta não estão no catálogo: veja no livro e acrescente em "Ações" do token. ',
  )
</script>

<div class="ficha-ameaca">
  {#if testes.length}
    <div class="testes">
      {#each testes as { nome, teste } (nome)}
        {#if rolar}<button onclick={() => rolar(nome, lerTesteAmeaca(teste))} title="Rolar {nome}">{nome} <small>{teste}</small></button>
        {:else}<span>{nome} <strong>{teste}</strong></span>{/if}
      {/each}
    </div>
  {/if}
  <dl>
    {#each linhas as [nome, valor] (nome)}<div><dt>{nome}</dt><dd>{valor}</dd></div>{/each}
    {#each a.ataques as x, i (i)}
      <div><dt>{x.nome}{x.quantidade > 1 ? ` ×${x.quantidade}` : ''}</dt><dd>{x.teste}, {x.dano} ({x.alcance.toLowerCase()})</dd></div>
    {/each}
  </dl>
  {#if a.fonte}<p>{semAtaques}{textoFonte(a.fonte)}.</p>{/if}
</div>

<style>
  .ficha-ameaca {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    overflow-wrap: anywhere;
  }
  .testes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    gap: var(--space-2);
  }
  dl {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
  }
  dt,
  dd {
    display: inline;
    margin: 0;
  }
  dt {
    margin-right: var(--space-1);
    color: var(--texto-suave);
  }
  small,
  p {
    margin: 0;
    color: var(--texto-suave);
  }
</style>
