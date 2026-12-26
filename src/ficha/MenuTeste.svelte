<script lang="ts">
  // Modo teste, guardado nos três pontos: usar rituais e habilidades sem gastar.
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto } from '../lib/gasto'
  import MenuMais from '../componentes/MenuMais.svelte'

  const sigla = $derived(ficha.agente ? recursoDoGasto(ficha.agente).sigla : 'PE')
</script>

<MenuMais
  rotulo="Mais opções"
  opcoes={[
    ficha.modoTeste
      ? { nome: 'Sair do modo teste', icone: 'esforco', detalhe: `Volta a gastar ${sigla} ao usar.`, acao: () => (ficha.modoTeste = false) }
      : { nome: 'Modo teste', icone: 'esforco', detalhe: `Usar rituais, habilidades e itens sem gastar ${sigla}. Acaba ao fechar a ficha.`, acao: () => (ficha.modoTeste = true) },
  ]}
/>
