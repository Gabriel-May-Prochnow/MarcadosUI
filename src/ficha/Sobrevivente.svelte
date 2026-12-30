<script lang="ts">
  // Subir de estágio como sobrevivente ou, com treinamento, virar outra classe no NEX 5%.
  import { carregarDescricoes, descricaoDe } from '../lib/descricoes.svelte'
  import { avisar, ficha } from '../lib/estado.svelte'
  import type { Agente } from '../lib/esquema'
  import { ATRIBUTOS, NOMES_ATRIBUTOS, NOMES_CLASSES_OFICIAIS, PERICIAS, nomePericia } from '../lib/regras'
  import { estagioDe } from '../lib/sobrevivente'
  import {
    TRILHAS_SOBREVIVENTE,
    faltaNoEstagio,
    periciasDaNovaClasse,
    periciasDoEstagio,
    poderDoEstagio,
    podeSubirAtributo,
    subirEstagio,
    trilhaDoSobrevivente,
    virarClasse,
    type NovaClasse,
    type SubidaDeEstagio,
  } from '../lib/sobreviventeSubir'
  import Modal from '../componentes/Modal.svelte'

  let { onfechar }: { onfechar: () => void } = $props()
  const agente = $derived(ficha.agente!)
  const de = $derived(estagioDe(agente))
  const para = $derived(de + 1)
  // svelte-ignore state_referenced_locally
  let modo = $state<'estagio' | 'classe'>(estagioDe(ficha.agente!) < 5 ? 'estagio' : 'classe')
  let s = $state<SubidaDeEstagio>({ trilha: trilhaDoSobrevivente(ficha.agente!), atributo: '', pericias: [] })
  let classe = $state<NovaClasse>('Combatente')
  let escolhidas = $state<string[]>([])
  carregarDescricoes()

  const poder = $derived(poderDoEstagio(agente, s.trilha))
  const quantas = $derived(periciasDoEstagio(agente, s))
  const falta = $derived(faltaNoEstagio(agente, s))
  const daClasse = $derived(periciasDaNovaClasse(classe))
  /** Uma lista de opções por perícia a escolher: os pares da classe e as livres. */
  const vagas = $derived([...daClasse.opcoes.map((par) => ({ nome: par.map(nomePericia).join(' ou '), lista: par as string[] })), ...Array.from({ length: daClasse.livres }, (_, i) => ({ nome: `Perícia ${i + 1}`, lista: [] as string[] }))])
  const livres = (outras: string[]) => PERICIAS.filter((p) => !agente.skills[p.chave].training && !daClasse.fixas.includes(p.chave) && !outras.includes(p.chave)).map((p) => p.chave)
  const faltam = $derived(vagas.filter((_, i) => !escolhidas[i]).length)

  function trocar(novo: Agente, titulo: string) {
    const antes = $state.snapshot(ficha.agente!) as Agente
    Object.assign(ficha.agente!, novo)
    onfechar()
    avisar({ tipo: 'info', titulo, acao: { nome: 'Desfazer', fazer: () => ficha.agente?.id === antes.id && Object.assign(ficha.agente, antes) } }, 15_000)
  }
  const atual = () => $state.snapshot(ficha.agente!) as Agente
  const subir = () => trocar(subirEstagio(atual(), $state.snapshot(s), descricaoDe), `${agente.info.name || 'O agente'} chegou ao estágio ${para}`)
  const virar = () => trocar(virarClasse(atual(), classe, escolhidas.filter(Boolean), descricaoDe), `${agente.info.name || 'O agente'} agora é ${classe.toLowerCase()}, no NEX 5%`)
</script>

<Modal aberto titulo="Sobrevivente" {onfechar}>
  <div class="corpo">
    {#if de < 5}
      <div class="modos" role="group" aria-label="O que aconteceu">
        <button aria-pressed={modo === 'estagio'} class:botao-primario={modo === 'estagio'} onclick={() => (modo = 'estagio')}>Subir de estágio</button>
        <button aria-pressed={modo === 'classe'} class:botao-primario={modo === 'classe'} onclick={() => (modo = 'classe')}>Virar outra classe</button>
      </div>
    {/if}
    {#if modo === 'estagio'}
      <p>Do estágio {de} para o {para}, no fim de uma missão: +2 de Vida, +1 PE e +2 de Sanidade.</p>
      {#if para === 2 || (para === 4 && !trilhaDoSobrevivente(agente))}
        <label><span class="rotulo">Trilha</span>
          <select bind:value={s.trilha}><option value="">Escolha</option>{#each TRILHAS_SOBREVIVENTE as t (t)}<option>{t}</option>{/each}</select>
        </label>
      {/if}
      {#if para === 3}
        <label><span class="rotulo">Atributo que sobe 1</span>
          <select bind:value={s.atributo}>
            <option value="">Escolha</option>
            {#each ATRIBUTOS as a (a)}<option value={a} disabled={!podeSubirAtributo(agente, a)}>{NOMES_ATRIBUTOS[a]} ({agente.attributes[a]})</option>{/each}
          </select>
        </label>
      {/if}
      {#each { length: quantas } as _, i (i)}
        <label><span class="rotulo">Perícia nova</span>
          <select bind:value={() => s.pericias[i] ?? '', (v) => (s.pericias[i] = v)}><option value="">Escolha</option>{#each livres(s.pericias.filter((_, k) => k !== i)) as p (p)}<option value={p}>{nomePericia(p)}</option>{/each}</select>
        </label>
      {/each}
      {#if poder}<p>Habilidade nova: <strong>{poder.nome}</strong>.{#if poder.nome === 'Iniciado'} Depois, adicione um ritual de 1º círculo na aba Rituais.{/if}</p>{/if}
      {#if falta.length}<p class="falta">Falta: {falta.join(', ').toLowerCase()}.</p>{/if}
    {:else}
      <p>Só quando a história der o treinamento, no lugar de um estágio. O que você já tem continua.</p>
      <label><span class="rotulo">Classe nova</span>
        <select bind:value={classe} onchange={() => (escolhidas = [])}>{#each NOMES_CLASSES_OFICIAIS as c (c)}<option>{c}</option>{/each}</select>
      </label>
      {#if daClasse.fixas.length}<p>Treina {daClasse.fixas.map(nomePericia).join(' e ')}.</p>{/if}
      <div class="grade">
        {#each vagas as v, i (`${classe}-${i}`)}
          <label><span class="rotulo">{v.nome}</span>
            <select bind:value={() => escolhidas[i] ?? '', (x) => (escolhidas[i] = x)}>
              <option value="">Escolha</option>
              {#each v.lista.length ? v.lista : livres(escolhidas.filter((_, k) => k !== i)) as p (p)}<option value={p}>{nomePericia(p)}</option>{/each}
            </select>
          </label>
        {/each}
      </div>
      {#if classe === 'Ocultista'}<p>Depois, adicione três rituais de 1º círculo na aba Rituais.</p>{/if}
      {#if classe === 'Especialista'}<p>Depois, escolha em Perícias as duas de Perito.</p>{/if}
      {#if faltam}<p class="falta">{faltam === 1 ? 'Falta 1 perícia' : `Faltam ${faltam} perícias`}.</p>{/if}
    {/if}
  </div>
  {#snippet rodape()}
    <button onclick={onfechar}>Cancelar</button>
    {#if modo === 'estagio'}<button class="botao-primario" onclick={subir}>Ir para o estágio {para}</button>
    {:else}<button class="botao-primario" onclick={virar}>Virar {classe.toLowerCase()}</button>{/if}
  {/snippet}
</Modal>

<style>
  .corpo {
    display: grid;
    gap: var(--space-3);
  }
  p {
    margin: 0;
  }
  label {
    display: grid;
    gap: var(--space-1);
  }
  .modos {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .modos button {
    flex: 1 1 140px;
  }
  .grade {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: var(--space-3);
  }
  .falta {
    color: var(--aviso);
  }
</style>
