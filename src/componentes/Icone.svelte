<script lang="ts">
  // Ícones próprios em SVG (24×24), de traço reto e ponta seca, no jeito dos símbolos dos elementos.
  type Nome =
    | 'd20'
    | 'lapis'
    | 'lixeira'
    | 'mais'
    | 'fechar'
    | 'log'
    | 'voltar'
    | 'engrenagem'
    | 'baixar'
    | 'subir'
    | 'copiar'
    | 'check'
    | 'escudo'
    | 'raio'
    | 'chevron'
    | 'reset'
    | 'lupa'
    | 'livro'
    | 'olho-fechado'
    | 'pessoas'
    | 'link'
    | 'mapa'
    | 'grade'
    | 'enquadrar'
    | 'token'
    | 'nevoa'
    | 'regua'
    | 'menu'
    | 'desfazer'
    | 'refazer'
    | 'selecao'
    | 'efeito'
    | 'iniciativa'
    | 'imagem'
    | 'olho'
    | 'pausa'
    | 'trazer'
    | 'parede'
    | 'porta'
    | 'porta-aberta'
    | 'achar'
    | 'pino'
    | 'som'
    | 'mudo'
    | 'tocar'
    | 'parar'
    | 'agente'
    | 'paleta'
    | 'combate'
    | 'habilidade'
    | 'ritual'
    | 'inventario'
    | 'dossie'
    | 'bilhete'
    | 'pericia'
    | 'vida'
    | 'descanso'
    | 'sanidade'
    | 'esforco'
    | 'determinacao'
    | 'reticencias'
    | 'alcance'
    | 'apontar'
    | 'virar-horizontal'
    | 'virar-vertical'
    | 'texto'
    | 'circulo'
    | 'frente'
    | 'tras'
    | 'cadeado'
    | 'condicao'

  let { nome, tamanho = 18 }: { nome: Nome; tamanho?: number } = $props()
</script>

<svg
  width={tamanho}
  height={tamanho}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.9"
  stroke-linecap="square"
  stroke-linejoin="miter"
  aria-hidden="true"
>
  {#if nome === 'mapa'}
    <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z M9 4v13.5 M15 6.5V20" />
  {:else if nome === 'som'}
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z M15.5 9a4.2 4.2 0 0 1 0 6 M18 6.5a7.8 7.8 0 0 1 0 11" />
  {:else if nome === 'mudo'}
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z M16 9.5l5 5 M21 9.5l-5 5" />
  {:else if nome === 'tocar'}
    <path d="M7 4.5v15l12-7.5z" />
  {:else if nome === 'parar'}
    <path d="M6 6h12v12H6z" />
  {:else if nome === 'grade'}
    <path d="M4 4h16v16H4z M4 9.3h16 M4 14.7h16 M9.3 4v16 M14.7 4v16" />
  {:else if nome === 'enquadrar'}
    <path d="M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5" />
  {:else if nome === 'token'}
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 8v8 M8 12h8" />
  {:else if nome === 'nevoa'}
    <path d="M7 14a4 4 0 0 1 .6-8A5 5 0 0 1 17 7.2 3.5 3.5 0 0 1 17 14z M5 17.5h11 M9 20.5h10" />
  {:else if nome === 'regua'}
    <path d="M3 16 16 3l5 5L8 21z M7 12l2 2 M10 9l2.5 2.5 M13 6l2 2" />
  {:else if nome === 'desfazer'}
    <path d="M8.5 5 4 9.5 8.5 14 M4 9.5h10a5 5 0 0 1 0 10h-4" />
  {:else if nome === 'refazer'}
    <path d="M15.5 5 20 9.5 15.5 14 M20 9.5H10a5 5 0 0 0 0 10h4" />
  {:else if nome === 'selecao'}
    <path d="M4 8V4h4 M12 4h4 M20 4v4 M20 12v1 M4 12v4 M4 20h4 M12 12l8 3.2-3.4 1.4L15.2 20z" />
  {:else if nome === 'efeito'}
    <path d="M4 12 19 4.5a17 17 0 0 1 0 15z" />
  {:else if nome === 'iniciativa'}
    <path d="M10 6h10 M10 12h10 M10 18h10 M3.5 6h3 M3.5 12h3 M3.5 18h3" />
  {:else if nome === 'menu'}
    <path d="M4 7h16 M4 12h16 M4 17h16" />
  {:else if nome === 'reticencias'}
    <path d="M12 4 13.5 5.5 12 7 10.5 5.5z M12 10.5 13.5 12 12 13.5 10.5 12z M12 17 13.5 18.5 12 20 10.5 18.5z" fill="currentColor" stroke-width="1" />
  {:else if nome === 'd20'}
    <path d="M12 2.5 20.5 7.5v9L12 21.5 3.5 16.5v-9z" />
    <path d="M12 2.5 7.5 15h9z M3.5 7.5 7.5 15 M20.5 7.5 16.5 15 M7.5 15 12 21.5 16.5 15" />
  {:else if nome === 'lapis'}
    <path d="M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4" />
  {:else if nome === 'lixeira'}
    <path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6" />
  {:else if nome === 'mais'}
    <path d="M12 5v14 M5 12h14" />
  {:else if nome === 'fechar'}
    <path d="M6 6l12 12 M18 6 6 18" />
  {:else if nome === 'log'}
    <path d="M5 4h14v16H5z M8.5 8.5h7 M8.5 12h7 M8.5 15.5h4" />
  {:else if nome === 'voltar'}
    <path d="M15 5l-7 7 7 7" />
  {:else if nome === 'engrenagem'}
    <circle cx="12" cy="12" r="3" />
    <path
      d="M12 2.5v3 M12 18.5v3 M2.5 12h3 M18.5 12h3 M5.3 5.3l2.1 2.1 M16.6 16.6l2.1 2.1 M5.3 18.7l2.1-2.1 M16.6 7.4l2.1-2.1"
    />
  {:else if nome === 'baixar'}
    <path d="M12 4v11 M7 10l5 5 5-5 M5 20h14" />
  {:else if nome === 'subir'}
    <path d="M12 15V4 M7 9l5-5 5 5 M5 20h14" />
  {:else if nome === 'texto'}
    <path d="M5 8V5h14v3 M12 5v14 M9 19h6" />
  {:else if nome === 'circulo'}
    <circle cx="12" cy="12" r="8" />
  {:else if nome === 'frente'}
    <path d="M4 20h16 M12 16V4 M7 9l5-5 5 5" />
  {:else if nome === 'tras'}
    <path d="M4 4h16 M12 8v12 M7 15l5 5 5-5" />
  {:else if nome === 'condicao'}
    <path d="M12 5v14 M6 8.5l12 7 M18 8.5l-12 7" />
    <circle cx="12" cy="12" r="9.5" />
  {:else if nome === 'cadeado'}
    <path d="M5 11h14v9H5z M8 11V8a4 4 0 0 1 8 0v3" />
  {:else if nome === 'copiar'}
    <path d="M9 9h11v11H9z M5 15H4V4h11v1" />
  {:else if nome === 'check'}
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  {:else if nome === 'escudo'}
    <path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z" />
  {:else if nome === 'raio'}
    <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />
  {:else if nome === 'chevron'}
    <path d="M6 9l6 6 6-6" />
  {:else if nome === 'reset'}
    <path d="M4 12a8 8 0 1 0 2.4-5.7 M4 4v4.5h4.5" />
  {:else if nome === 'lupa'}
    <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M15.2 15.2 20 20" />
  {:else if nome === 'livro'}
    <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3 M9 7h6" />
  {:else if nome === 'imagem'}
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="M4 18l5.5-5 3.5 3 3-2.5 4.5 4" />
  {:else if nome === 'pino'}
    <path d="M12 21s6.5-6.3 6.5-11.5a6.5 6.5 0 0 0-13 0C5.5 14.7 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.2" />
  {:else if nome === 'achar'}
    <circle cx="12" cy="12" r="6.5" />
    <circle cx="12" cy="12" r="1.5" />
    <path d="M12 2v3.5 M12 18.5V22 M2 12h3.5 M18.5 12H22" />
  {:else if nome === 'apontar'}
    <path d="M9 9l11 4.3-4.8 1.9L13.3 20z M8 2.5V5 M2.5 8H5 M4 4l1.8 1.8 M12 4l-1.8 1.8 M4 12l1.8-1.8" />
  {:else if nome === 'virar-horizontal'}
    <path d="M12 3v18 M9 7v10H3z M15 7v10h6z" />
  {:else if nome === 'virar-vertical'}
    <path d="M3 12h18 M7 9h10V3z M7 15h10v6z" />
  {:else if nome === 'parede'}
    <path d="M3 5h18v14H3z M3 9.7h18 M3 14.3h18 M9 5v4.7 M15 9.7v4.6 M9 14.3V19" />
  {:else if nome === 'alcance'}
    <circle cx="12" cy="12" r="9" stroke-dasharray="3.6 3.5" />
    <path d="M12 12h5.5 M15 9.5l2.5 2.5-2.5 2.5" />
    <circle cx="12" cy="12" r="1.3" />
  {:else if nome === 'porta'}
    <path d="M6 21V3h12v18 M3 21h18 M14.5 12v1" />
  {:else if nome === 'porta-aberta'}
    <path d="M6 21V3h12v18 M3 21h3 M18 21h3 M6 3l7 3v18l-7-3" />
  {:else if nome === 'trazer'}
    <circle cx="12" cy="12" r="2.5" />
    <path d="M12 2v5 M9.8 5 12 7.2 14.2 5 M12 22v-5 M9.8 19 12 16.8 14.2 19 M2 12h5 M5 9.8 7.2 12 5 14.2 M22 12h-5 M19 9.8 16.8 12 19 14.2" />
  {:else if nome === 'pausa'}
    <path d="M8 5v14 M16 5v14" />
  {:else if nome === 'olho'}
    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  {:else if nome === 'olho-fechado'}
    <path d="M3 12c2.2-3.8 5.3-5.7 9-5.7s6.8 1.9 9 5.7c-2.2 3.8-5.3 5.7-9 5.7S5.2 15.8 3 12z M4 4l16 16" />
  {:else if nome === 'pessoas'}
    <circle cx="9" cy="8.5" r="3" />
    <path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8 M15.5 5.8a3 3 0 0 1 0 5.4 M17 14.4c1.9.5 3.1 2.1 3.5 4.6" />
  {:else if nome === 'link'}
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  {:else if nome === 'agente'}
    <path d="M12 3 7 6v5.5L12 16l5-4.5V6z M7 8.5h10 M3.5 21l2-5L9 14.5 M20.5 21l-2-5-3.5-1.5" />
  {:else if nome === 'paleta'}
    <path d="M12 2.5 21 9l-3.4 11H6.4L3 9z" /><path d="M12 2.5V12L3 9 M12 12l9-3 M12 12l5.6 8 M12 12l-5.6 8" stroke-width="1.3" />
  {:else if nome === 'combate'}
    <path d="M4 3.5 5 8l10.5 10.5 M4 3.5 8.5 4.5 19 15 M20 3.5 19 8 M20 3.5l-4.5 1L12 8 M5 15l3.5-3.5 M12 15.5 8.5 19 M3.5 14.5l6 6 M20.5 14.5l-6 6 M6 17.5 3.5 20.5 M18 17.5l2.5 3" />
  {:else if nome === 'habilidade'}
    <path d="M12 2.5 14.3 9 21 12l-6.7 3L12 21.5 9.7 15 3 12l6.7-3z" /><path d="M12 10v4" />
  {:else if nome === 'ritual'}
    <circle cx="12" cy="12" r="9.5" /><path d="M12 2.5 20.2 16.8H3.8z M12 21.5 3.8 7.2h16.4z" stroke-width="1.3" /><circle cx="12" cy="12" r="1.6" fill="currentColor" />
  {:else if nome === 'inventario'}
    <path d="M3 8h18v12H3z M8.5 8V4h7v4 M3 13h6.5 M14.5 13H21 M9.5 11.5h5v3.5h-5z" />
  {:else if nome === 'bilhete'}
    <path d="M3.5 4.5h17v11.5H11L6 20.5V16H3.5z M7.5 8.7h9 M7.5 12h6" />
  {:else if nome === 'dossie'}
    <path d="M3 5.5h6.5l2 2.5H21v12H3z M7 12.5h10 M7 16h6" />
  {:else if nome === 'pericia'}
    <path d="M2 12 7 7.2 12 5.5l5 1.7L22 12l-5 4.8-5 1.7-5-1.7z M12 8.5l2.2 3.5-2.2 3.5L9.8 12z" />
  {:else if nome === 'descanso'}
    <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />
  {:else if nome === 'vida'}
    <path d="M12 21 3 11.5V7l3.5-3H9l3 3 3-3h2.5L21 7v4.5z M13 7.5 10.5 11.5 13.5 13 11.5 17" />
  {:else if nome === 'sanidade'}
    <path d="M8 21v-4H5v-4l-1.5-1.5L5 9V6.5L9 3h6l4 3.5V13l-3 3.5V21z M12.5 3 11 7l3 2.5-3 3 1.5 2.5" />
  {:else if nome === 'esforco'}
    <path d="M12.5 2.5 6 11l-1 4 2.5 4.5 4.5 2 4.5-2L19 15l-1.5-5-2.5 2z M12 21.5 9.8 18l2.2-4 2.2 4z" />
  {:else if nome === 'determinacao'}
    <path d="M12 2.5 20 7v7l-8 7.5L4 14V7z M8 11.5l3 3 5-5.5" />
  {/if}
</svg>
