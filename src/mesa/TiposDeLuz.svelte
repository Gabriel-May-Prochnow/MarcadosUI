<script lang="ts">
  // Lista dos tipos de luz da campanha: mudar, adicionar e apagar.
  import Modal from '../componentes/Modal.svelte'
  import Icone from '../componentes/Icone.svelte'
  import { gerarCodigo } from '../lib/campanhaMapeamento'
  import { confirmar } from '../lib/dialogos.svelte'
  import { avisar } from '../lib/estado.svelte'
  import type { TipoLuz } from '../lib/mesa/cena'
  import { LIMITE_TIPOS_LUZ, temLado } from '../lib/mesa/luzes'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import CamposLuz from './CamposLuz.svelte'

  let { sala, aberto, fechar }: { sala: SalaMestre; aberto: boolean; fechar: () => void } = $props()
  /** Tipo aberto para mudar. */
  let qual = $state<string | null>(null)

  const gravar = (lista: TipoLuz[] | null, mudado?: { antes: TipoLuz; agora: TipoLuz }) =>
    sala.mudarTiposDeLuz(lista, mudado).catch((e) => avisar({ tipo: 'erro', titulo: 'Não foi possível guardar os tipos de luz', texto: e instanceof Error ? e.message : '' }))

  function mudar(antes: TipoLuz, novo: Partial<TipoLuz>) {
    const agora = { ...antes, ...novo }
    gravar(sala.tiposDeLuz.map((t) => (t.id === antes.id ? agora : t)), { antes, agora })
  }

  function adicionar() {
    const novo: TipoLuz = { id: gerarCodigo(12), nome: 'Luz nova', metros: 6, abertura: 360, cor: '#ffd08a' }
    gravar([...sala.tiposDeLuz, novo])
    qual = novo.id
  }
  async function voltar() {
    if (await confirmar('Voltar aos tipos prontos? O que você mudou ou criou nesta lista se perde. Os tokens continuam com a luz que têm.', { botao: 'Voltar aos prontos' })) gravar(null)
  }
  const resumo = (t: TipoLuz) => `${t.metros.toLocaleString('pt-BR')} m, ${temLado(t) ? 'para um lado só' : 'em volta'}`
</script>

<Modal {aberto} titulo="Tipos de luz" onfechar={fechar} largura="460px">
  <p class="fraco">Valem em todas as cenas desta campanha. Ao mudar um tipo, quem já o usa nesta cena muda junto.</p>
  <ul>
    {#each sala.tiposDeLuz as t (t.id)}
      <li>
        <button class="linha" aria-expanded={qual === t.id} onclick={() => (qual = qual === t.id ? null : t.id)}>
          <span class="bola" style:background={t.cor}></span><strong>{t.nome || 'Sem nome'}</strong><span class="fraco">{resumo(t)}</span>
        </button>
        {#if qual === t.id}
          <div class="campos">
            <label>Nome <input value={t.nome} maxlength="40" oninput={(e) => mudar(t, { nome: e.currentTarget.value })} /></label>
            <CamposLuz luz={{ metros: t.metros, abertura: t.abertura, cor: t.cor }} mudar={({ rumo: _, ...novo }) => mudar(t, novo)} />
            <button class="botao-perigo" onclick={() => gravar(sala.tiposDeLuz.filter((x) => x.id !== t.id))}><Icone nome="lixeira" tamanho={14} /> Apagar este tipo</button>
          </div>
        {/if}
      </li>
    {/each}
  </ul>
  <div class="fim">
    <button class="botao-primario" onclick={adicionar} disabled={sala.tiposDeLuz.length >= LIMITE_TIPOS_LUZ}>Adicionar tipo</button>
    <button onclick={voltar}>Voltar aos tipos prontos</button>
  </div>
</Modal>

<style>
  ul {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: var(--space-3) 0;
    padding: 0;
    list-style: none;
  }
  .linha {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    text-align: left;
  }
  .linha .fraco {
    margin-left: auto;
  }
  .bola {
    flex: none;
    width: 16px;
    height: 16px;
    border: 1px solid var(--borda-forte);
    border-radius: 50%;
  }
  .campos {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-3);
  }
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    color: var(--texto-suave);
  }
  .fraco {
    color: var(--texto-suave);
  }
  .fim {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
