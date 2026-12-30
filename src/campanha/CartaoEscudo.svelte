<script lang="ts">
  import { gastarPontos } from '../lib/pontosTemporarios'
  import { imagemDaFicha, posicaoDaFoto } from '../lib/foto'
  import { tema } from '../lib/tema.svelte'
  // Uma ficha no Escudo do Mestre: recursos ao vivo, defesas e resistências.
  // O mestre ajusta PV/SAN/PE/PD só quando a ficha permite ("Mestre pode editar").
  import type { Agente, ChaveRecurso } from '../lib/esquema'
  import { ajustarAtual, resumoEscudo } from '../lib/escudo'
  import { condicoesDaFicha } from '../lib/condicoes'
  import Condicoes from '../componentes/Condicoes.svelte'
  import { apiCampanhas } from '../lib/conta.svelte'
  import { avisar, enderecoDa } from '../lib/estado.svelte'
  import { gastarVida } from '../lib/vidaTemporaria'
  import { mensagemAmigavel } from '../lib/mensagens'

  let {
    agente,
    jogador,
    editavel,
    presenca = null,
  }: { agente: Agente; jogador: string; editavel: boolean; /** Último teste de Presença Perturbadora feito na mesa. */ presenca?: { passou: boolean; texto: string } | null } = $props()

  const r = $derived(resumoEscudo(agente))
  const CORES: Record<ChaveRecurso, string> = { pv: 'var(--pv)', san: 'var(--san)', pe: 'var(--pe)', pd: 'var(--pd)' }
  let gravando = $state(false)

  /** `dano`: gasta os temporários antes. */
  async function gravar(chave: ChaveRecurso, novo: (atual: number) => number, dano = 0) {
    gravando = true
    try {
      const { db, alterarFicha } = await apiCampanhas()
      await alterarFicha(db, agente.id, (bruto) => {
        bruto.resources ??= {}
        bruto.resources[chave] ??= { current: 0, maxOverride: null }
        const atual = Number(bruto.resources[chave].current) || 0
        if (dano && chave !== 'pv') {
          const g = gastarPontos(bruto.scene, atual, dano)
          if (g.daCena) bruto.scene.tempPe -= g.daCena
          if (g.dosQueFicam) bruto.scene.lastingPe -= g.dosQueFicam
          bruto.resources[chave].current = g.resta
          return
        }
        const lista = dano && Array.isArray(bruto.scene?.tempPv) ? bruto.scene.tempPv : []
        if (!lista.length) bruto.resources[chave].current = novo(atual)
        else {
          const gasto = gastarVida(lista, atual, dano)
          bruto.resources[chave].current = gasto.atual
          bruto.scene.tempPv = gasto.lista
        }
      })
    } catch (e) {
      console.error(e)
      avisar({ tipo: 'erro', titulo: `Não foi possível alterar ${r.nome}`, texto: mensagemAmigavel(e) })
    } finally {
      gravando = false
    }
  }

  function mudar(chave: ChaveRecurso, delta: number, max: number) {
    gravar(chave, (atual) => ajustarAtual(atual, delta, max), chave !== 'san' && delta < 0 ? -delta : 0)
  }

  function definir(chave: ChaveRecurso, valor: number) {
    if (Number.isFinite(valor)) gravar(chave, () => Math.trunc(valor))
  }
</script>

{#snippet passo(rec: { chave: ChaveRecurso; rotulo: string; max: number }, delta: number)}
  {@const texto = `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`}
  <button class="passo" onclick={() => mudar(rec.chave, delta, rec.max)} disabled={gravando} aria-label="{rec.rotulo} {texto} em {r.nome}">{texto}</button>
{/snippet}

<article class="cartao" data-tema={agente.theme || tema.daPagina} class:morrendo={r.morrendo}>
  <header>
    {#if imagemDaFicha(agente.info.photoUrl)}
      <img src={imagemDaFicha(agente.info.photoUrl)} alt="" style:object-position={posicaoDaFoto(agente.info.photoFocus)} />
    {:else}
      <span class="sem-foto" aria-hidden="true">{r.nome.slice(0, 1)}</span>
    {/if}
    <div class="titulo">
      <a href={enderecoDa({ pagina: 'ficha', id: agente.id })} title="Abrir a ficha">{r.nome}</a>
      <small>{jogador} · {r.classe} · {r.rotuloNex}</small>
    </div>
  </header>

  <div class="recursos">
    {#each r.recursos as rec (rec.chave)}
      <div class="recurso" style:--cor={CORES[rec.chave]}>
        {#if editavel}{@render passo(rec, -5)}{@render passo(rec, -1)}{/if}
        <div class="barra">
          <div class="preenchido" style:width="{rec.max > 0 ? Math.min(100, Math.max(0, (rec.atual / rec.max) * 100)) : 0}%"></div>
          <div class="numeros">
            <small>{rec.rotulo}</small>
            {#if editavel}
              <input
                type="number"
                value={rec.atual}
                onchange={(e) => definir(rec.chave, e.currentTarget.valueAsNumber)}
                disabled={gravando}
                aria-label="{rec.rotulo} atual de {r.nome}"
              />
            {:else}
              <span>{rec.atual}</span>
            {/if}
            {#if rec.temporarios}<span class="temporarios" title="Temporários">+{rec.temporarios}</span>{/if}
            <span>/ {rec.max}</span>
          </div>
        </div>
        {#if editavel}{@render passo(rec, 1)}{@render passo(rec, 5)}{/if}
      </div>
    {/each}
  </div>

  {#if presenca}<p class="presenca">Presença Perturbadora: <strong class:falhou={!presenca.passou}>{presenca.texto}</strong></p>{/if}

  <dl class="defesas">
    <div><dt>Defesa</dt><dd>{r.defesa}</dd></div>
    <div><dt>Bloqueio</dt><dd>{r.bloqueio}</dd></div>
    <div><dt>Esquiva</dt><dd>{r.esquiva}</dd></div>
  </dl>

  {#if r.morrendo || r.enlouquecendo || r.condicoes.length}
    {#if r.morrendo || r.enlouquecendo}
      <p class="condicoes">
        {#if r.morrendo}<span class="perigo">Morrendo ({r.marcasMorte}/3)</span>{/if}
        {#if r.enlouquecendo}<span class="loucura">Enlouquecendo ({r.marcasLoucura}/3)</span>{/if}
      </p>
    {/if}
    <Condicoes ativas={condicoesDaFicha({ active: agente.conditions.active })} editavel={false} />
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
    display: flex;
    gap: var(--space-1);
  }
  .barra {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 40px;
    overflow: hidden;
    border: 1px solid var(--cor);
    border-radius: var(--raio-p);
    /* Fundo sempre escuro: o número é branco em todos os temas. */
    background: color-mix(in srgb, var(--cor) 30%, #0c0c10);
    color: #fff;
  }
  .preenchido {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--cor);
    transition: width 0.2s ease-out;
  }
  .numeros {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    height: 100%;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-shadow: 0 1px 2px rgb(0 0 0 / 70%);
    white-space: nowrap;
  }
  .numeros small {
    font-size: 12px;
  }
  .temporarios {
    color: #bfe6ff;
  }
  .numeros input {
    width: 2.3em;
    height: 100%;
    padding: 0;
    border: none;
    background: none;
    font-weight: 700;
    text-align: right;
    text-shadow: inherit;
  }
  .numeros input:focus-visible {
    outline: 2px solid #fff;
    outline-offset: -2px;
  }
  .passo {
    flex: none;
    width: 40px;
    height: 40px;
    padding: 0;
    color: var(--texto-suave);
    font-weight: 650;
  }
  .presenca {
    margin: 0;
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  .presenca strong {
    color: var(--sucesso);
  }
  .presenca .falhou {
    color: var(--perigo);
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
