<script lang="ts">
  // A lista de atalhos, aberta com "?".
  import Modal from '../componentes/Modal.svelte'

  let { aberto, ferramentas, mestre, fechar }: { aberto: boolean; ferramentas: readonly { nome: string; tecla: string }[]; mestre: boolean; fechar: () => void } = $props()

  const grupos = $derived([
    { nome: 'Ferramentas', itens: ferramentas.map((f) => [f.tecla, f.nome]) },
    {
      nome: 'Mapa',
      itens: [
        ['Roda do mouse', 'Aproximar e afastar'],
        ['Botão do meio', 'Mover o mapa, com qualquer ferramenta'],
        ['Segurar o clique', 'Marcar um lugar para todos, sem trocar de ferramenta'],
        ['Espaço ou botão direito', 'Fazer uma curva ao medir ou arrastar'],
        ['Esc ou clicar fora', 'Fechar o que está aberto'],
      ],
    },
    {
      nome: 'Tokens',
      itens: [
        ['Setas', 'Andar um quadrado'],
        ['Shift+F, Shift+V', 'Virar a imagem de lado ou de cima para baixo'],
        ...(mestre
          ? [
              ['Shift', 'Ao arrastar, inverte o encaixe na grade'],
              ['Shift e arrastar', 'Selecionar vários'],
              ['Enter', 'Ir para o campo de dano'],
              ['Enter, Shift+Enter', 'No campo: tirar ou curar'],
              ['Ctrl+D', 'Duplicar'],
              ['Ctrl+C, Ctrl+V', 'Copiar e colar, até em outra cena'],
              ['Shift+H', 'Esconder ou mostrar aos jogadores'],
              ['Delete', 'Remover'],
              ['Ctrl+Z, Ctrl+Y', 'Desfazer e refazer'],
            ]
          : []),
      ],
    },
  ])
</script>

<Modal {aberto} titulo="Atalhos do teclado" onfechar={fechar} largura="820px">
  <div class="grupos">
    {#each grupos as g (g.nome)}
      <section>
        <h3>{g.nome}</h3>
        <dl>
          {#each g.itens as [tecla, nome] (tecla + nome)}<div><dt><kbd>{tecla}</kbd></dt><dd>{nome}</dd></div>{/each}
        </dl>
      </section>
    {/each}
  </div>
</Modal>

<style>
  .grupos {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
    gap: var(--space-4);
  }
  h3,
  dl {
    margin: 0;
  }
  dl {
    margin-top: var(--space-2);
  }
  dl div {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    padding: var(--space-1) 0;
  }
  dt {
    flex: none;
  }
  dd {
    margin: 0;
    color: var(--texto-suave);
  }
  kbd {
    padding: 2px var(--space-2);
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio-p);
    background: var(--bg-campo);
    font: inherit;
    font-size: var(--texto-p);
  }
</style>
