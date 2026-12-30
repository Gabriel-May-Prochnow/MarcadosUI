<script lang="ts">
  // Janela "Perigo": venenos, doenças e o ambiente. Um toque abre o perigo, com o que ele faz e o botão do teste.
  import { ficha } from '../lib/estado.svelte'
  import { nomeCondicao } from '../lib/condicoes'
  import { GRUPOS_DE_PERIGO, PERIGOS, dadosDaQueda, dtDoPerigo, type Golpe, type GrupoDePerigo, type Perigo } from '../lib/perigos'
  import { nomePericia } from '../lib/regras'
  import { enfrentarPerigo } from '../lib/rolagens'
  import { contemTexto } from '../lib/agentes'
  import Modal from '../componentes/Modal.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'

  let { aberto, onfechar }: { aberto: boolean; onfechar: () => void } = $props()

  let grupo = $state<GrupoDePerigo>('veneno')
  let busca = $state('')
  let escolhido = $state('')
  let ajuda = $state(0)
  let metros = $state(3)
  let agua = $state(false)

  const lista = $derived(
    Object.entries(PERIGOS)
      .filter(([, p]) => (busca.trim() ? contemTexto(p.nome, busca) : p.grupo === grupo))
      .sort(([, a], [, b]) => a.nome.localeCompare(b.nome, 'pt-BR')),
  )
  const naFicha = $derived(new Set(ficha.agente!.hazards.map((h) => h.key)))

  function resumo(g: Golpe): string {
    return [
      g.derruba ? '0 de Vida e morrendo' : '',
      g.metadeDaVida ? 'perde metade da Vida' : '',
      g.dano ? `${g.dano} de ${g.tipo ? g.tipo.toLowerCase() : 'Vida'}` : '',
      (g.condicoes ?? []).map((c) => nomeCondicao(c).toLowerCase()).join(', ') + (g.dura ? ` por ${g.dura} rodadas` : ''),
      g.texto,
    ].filter(Boolean).join('; ')
  }
  const comPonto = (t: string) => t.replace(/\.?$/, '.')
  function linhas(p: Perigo): [string, string][] {
    if (p.altura) return []
    const nome = (i: number) => (p.grupo === 'doenca' ? `Estágio ${i + 1}` : p.falha.length > 1 ? `${i + 1}ª falha` : p.pericia ? 'Falhou' : 'Efeito')
    return [
      ...p.falha.map((g, i): [string, string] => [nome(i), comPonto([p.tiraDoMaximo ? `−${p.tiraDoMaximo} de Vida máxima` : '', resumo(g)].filter(Boolean).join('; '))]),
      ...(p.passa ? [['Passou', p.passa === 'metade' ? 'Metade.' : comPonto(resumo(p.passa))] as [string, string]] : []),
      ...(p.repete?.rodadas ? [['Dura', `${p.repete.rodadas} rodadas, com um teste em cada.`] as [string, string]] : []),
      ...(p.repete?.umaVez ? [['Dura', `Quem falha, até a cura; quem passa, ${p.repete.rodadasSePassar} rodadas.`] as [string, string]] : []),
      ...(p.grupo === 'doenca' ? [['Cura', 'Um teste no fim de cada cena: dois seguidos curam.'] as [string, string]] : []),
    ]
  }

  function usar(chave: string) {
    enfrentarPerigo(chave, { ajuda, metros, agua })
    ajuda = 0
    onfechar()
  }
</script>

<Modal {aberto} {onfechar} titulo="Perigo" largura="560px">
  <div class="abas" role="tablist" aria-label="Tipos de perigo">
    {#each GRUPOS_DE_PERIGO as g (g.chave)}<button role="tab" aria-selected={!busca.trim() && grupo === g.chave} onclick={() => ((grupo = g.chave), (busca = ''), (escolhido = ''))}>{g.nome}</button>{/each}
  </div>
  <input class="busca" type="search" bind:value={busca} placeholder="Buscar em todos" aria-label="Buscar perigo" />
  <ul>
    {#each lista as [chave, p] (chave)}
      {@const dt = dtDoPerigo(chave)}
      {@const aqui = escolhido === chave}
      <li class:aqui>
        <button class="nome" aria-expanded={aqui} onclick={() => (escolhido = aqui ? '' : chave)}>
          <span>{p.nome} <small>{p.como}</small></span>
          {#if dt !== null}<b>{nomePericia(p.pericia!)} DT {dt}</b>{/if}
        </button>
        {#if aqui}
          <div class="dentro">
            {#each linhas(p) as [titulo, texto], i (i)}<p><strong>{titulo}:</strong> {texto}</p>{/each}
            {#if p.lembrete}<p class="fraco">{p.lembrete}</p>{/if}
            {#if p.altura}
              <label>Altura <CampoNumero bind:valor={metros} min={0} max={999} inteiro={false} step="1.5" aria-label="Altura da queda em metros" /> m</label>
              <label><input type="checkbox" bind:checked={agua} /> Caiu na água (conta 6 m a menos)</label>
            {:else if dt !== null}
              <label title="Um aliado que tratou você com Medicina, por exemplo">Ajuda no teste <CampoNumero bind:valor={ajuda} min={-20} max={20} aria-label="Bônus de ajuda no teste" /></label>
            {/if}
            {#if naFicha.has(chave)}
              <p class="fraco">Já está valendo na ficha: continue por lá.</p>
            {:else}
              <button class="botao-primario" onclick={() => usar(chave)}>{p.altura ? `Rolar ${dadosDaQueda(metros, agua)}d6` : dt === null ? `Rolar ${p.falha[0].dano}` : `Testar ${nomePericia(p.pericia!)}`}</button>
            {/if}
          </div>
        {/if}
      </li>
    {:else}
      <li class="fraco">Nada com esse nome.</li>
    {/each}
  </ul>
</Modal>

<style>
  .abas {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 6px;
  }
  .abas button {
    min-height: 44px;
  }
  .abas [aria-selected='true'] {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 26%, var(--bg-campo));
  }
  .busca {
    width: 100%;
    min-height: 40px;
    margin-block: var(--space-3);
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .aqui {
    border: 1px solid var(--destaque);
    border-radius: var(--raio);
  }
  .nome {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    width: 100%;
    min-height: 44px;
    text-align: left;
  }
  .nome b {
    flex: none;
    font-size: var(--texto-p);
  }
  small {
    display: block;
    color: var(--texto-suave);
    font-weight: 400;
  }
  .dentro {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
  }
  .dentro label {
    flex-direction: row;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
  }
  .dentro :global(input[type='number']) {
    width: 5em;
    min-height: 40px;
  }
  .dentro .botao-primario {
    min-height: 44px;
  }
  p {
    margin: 0;
  }
  .fraco {
    color: var(--texto-suave);
  }
</style>
