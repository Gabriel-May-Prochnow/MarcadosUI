<script lang="ts">
  import { posicaoDaFoto } from '../lib/foto'
  import { tema } from '../lib/tema.svelte'
  // Uma ficha no Escudo do Mestre: recursos ao vivo, defesas e resistências.
  // O mestre ajusta PV/SAN/PE/PD só quando a ficha permite ("Mestre pode editar").
  import type { Agente, ChaveRecurso } from '../lib/esquema'
  import { ajustarAtual, resumoEscudo } from '../lib/escudo'
  import { apiCampanhas } from '../lib/conta.svelte'
  import { avisar, enderecoDa } from '../lib/estado.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'

  let {
    agente,
    jogador,
    editavel,
  }: { agente: Agente; jogador: string; editavel: boolean } = $props()

  const r = $derived(resumoEscudo(agente))
  const CORES: Record<ChaveRecurso, string> = { pv: 'var(--pv)', san: 'var(--san)', pe: 'var(--pe)', pd: 'var(--pd)' }
  let gravando = $state(false)

  async function gravar(chave: ChaveRecurso, novo: (atual: number) => number) {
    gravando = true
    try {
      const { db, alterarFicha } = await apiCampanhas()
      await alterarFicha(db, agente.id, (bruto) => {
        bruto.resources ??= {}
        bruto.resources[chave] ??= { current: 0, maxOverride: null }
        bruto.resources[chave].current = novo(Number(bruto.resources[chave].current) || 0)
      })
    } catch (e) {
      console.error(e)
      avisar({ tipo: 'erro', titulo: `Não foi possível alterar ${r.nome}`, texto: mensagemAmigavel(e) })
    } finally {
      gravando = false
    }
  }

  function mudar(chave: ChaveRecurso, delta: number, max: number) {
    gravar(chave, (atual) => ajustarAtual(atual, delta, max))
  }

  function definir(chave: ChaveRecurso, valor: number) {
    if (Number.isFinite(valor)) gravar(chave, () => Math.trunc(valor))
  }
</script>

<article class="cartao" data-tema={agente.theme || tema.daPagina} class:morrendo={r.morrendo}>
  <header>
    {#if agente.info.photoUrl}
      <img src={agente.info.photoUrl} alt="" style:object-position={posicaoDaFoto(agente.info.photoFocus)} />
    {:else}
      <span class="sem-foto" aria-hidden="true">{r.nome.slice(0, 1)}</span>
    {/if}
    <div class="titulo">
      <a href={enderecoDa({ pagina: 'ficha', id: agente.id })} title="Abrir a ficha">{r.nome}</a>
      <small>{jogador} · {r.classe} · NEX {r.nex}%</small>
    </div>
  </header>

  <div class="recursos">
    {#each r.recursos as rec (rec.chave)}
      <div class="recurso" style:--cor={CORES[rec.chave]}>
        <span class="rotulo">{rec.rotulo}</span>
        <div class="barra">
          <div class="preenchido" style:width="{rec.max > 0 ? Math.min(100, Math.max(0, (rec.atual / rec.max) * 100)) : 0}%"></div>
        </div>
        {#if editavel}
          <div class="controles">
            <button class="passo" onclick={() => mudar(rec.chave, -1, rec.max)} disabled={gravando} title="−1" aria-label="{rec.rotulo} −1">‹</button>
            <input
              type="number"
              value={rec.atual}
              onchange={(e) => definir(rec.chave, e.currentTarget.valueAsNumber)}
              disabled={gravando}
              aria-label="{rec.rotulo} atual de {r.nome}"
            />
            <span class="max">/ {rec.max}</span>
            <button class="passo" onclick={() => mudar(rec.chave, 1, rec.max)} disabled={gravando} title="+1" aria-label="{rec.rotulo} +1">›</button>
          </div>
        {:else}
          <span class="valor">{rec.atual} <span class="max">/ {rec.max}</span></span>
        {/if}
      </div>
    {/each}
  </div>

  <dl class="defesas">
    <div><dt>Defesa</dt><dd>{r.defesa}</dd></div>
    <div><dt>Bloqueio</dt><dd>{r.bloqueio}</dd></div>
    <div><dt>Esquiva</dt><dd>{r.esquiva}</dd></div>
  </dl>

  {#if r.morrendo || r.enlouquecendo || r.condicoes.length}
    <p class="condicoes">
      {#if r.morrendo}<span class="perigo">Morrendo ({r.marcasMorte}/3)</span>{/if}
      {#if r.enlouquecendo}<span class="loucura">Enlouquecendo ({r.marcasLoucura}/3)</span>{/if}
      {#each r.condicoes as c (c)}<span>{c}</span>{/each}
    </p>
  {/if}

  {#if r.resistencias.length || r.protecao}
    <div class="resistencias">
      {#if r.protecao}<p><span class="rotulo">Proteção</span> {r.protecao}</p>{/if}
      {#if r.resistencias.length}<p><span class="rotulo">Resistências</span> {r.resistencias.join(' · ')}</p>{/if}
    </div>
  {/if}

  {#if !editavel}
    <p class="aviso-leitura">O dono não liberou edição pelo mestre nesta ficha.</p>
  {/if}
</article>

<style>
  .cartao {
    background: var(--bg-elevado);
    border: 1px solid var(--borda);
    border-top: 3px solid var(--destaque);
    border-radius: var(--raio-p);
    padding: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }
  .cartao.morrendo {
    border-color: color-mix(in srgb, var(--perigo) 60%, transparent);
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  img,
  .sem-foto {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    object-fit: cover;
    flex: none;
  }
  .sem-foto {
    display: grid;
    place-items: center;
    background: var(--bg-hover);
    color: var(--texto-suave);
    font-weight: 700;
  }
  .titulo {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }
  .titulo a {
    color: var(--texto);
    font-family: var(--fonte-titulo);
    font-size: calc(19px * var(--escala-titulo));
    font-weight: var(--peso-titulo);
    line-height: 1.2;
    text-decoration: none;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .titulo a:hover {
    color: var(--destaque-forte);
  }
  .titulo small {
    color: var(--texto-fraco);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .recursos {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .recurso {
    display: grid;
    grid-template-columns: 36px 1fr auto;
    align-items: center;
    gap: var(--space-2);
  }
  .barra {
    height: 10px;
    background: var(--bg-campo);
    border-radius: 999px;
    overflow: hidden;
  }
  .preenchido {
    height: 100%;
    background: var(--cor);
    transition: width 0.2s ease-out;
  }
  .controles {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .controles input {
    width: 44px;
    text-align: right;
    padding: 2px var(--space-1);
  }
  .passo {
    padding: 0 var(--space-2);
    line-height: 1.6;
  }
  .valor {
    font-weight: 700;
  }
  .max {
    color: var(--texto-fraco);
    font-weight: 400;
    font-size: var(--texto-p);
  }
  .defesas {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-2);
    margin: 0;
  }
  .defesas div {
    background: var(--bg-campo);
    border-radius: var(--raio);
    padding: var(--space-1) var(--space-2);
    text-align: center;
  }
  dt {
    font-size: var(--texto-p);
    color: var(--texto-fraco);
  }
  dd {
    margin: 0;
    font-size: var(--texto-g);
    font-weight: 700;
  }
  .condicoes {
    display: flex;
    gap: var(--space-2);
    margin: 0;
    font-size: var(--texto-p);
    font-weight: 600;
  }
  .perigo {
    color: var(--perigo);
  }
  .loucura {
    color: var(--el-energia);
  }
  .resistencias p {
    margin: 0 0 var(--space-1);
    font-size: var(--texto-p);
    color: var(--texto-suave);
    overflow-wrap: anywhere;
  }
  .resistencias .rotulo {
    display: inline;
    margin-right: var(--space-1);
  }
  .aviso-leitura {
    margin: 0;
    font-size: var(--texto-p);
    color: var(--texto-fraco);
  }
</style>
