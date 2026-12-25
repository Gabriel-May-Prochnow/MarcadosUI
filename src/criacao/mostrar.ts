/**
 * Mantém à vista o começo da opção escolhida: ela abre no próprio lugar, e a que estava aberta
 * acima dela fecha, o que empurra a página. Só rola se o começo saiu da tela ou ficou baixo demais.
 */
export function mostrarEscolhida(lista: HTMLElement | undefined) {
  requestAnimationFrame(() => {
    const escolhida = lista?.querySelector('.escolhida')
    if (!escolhida) return
    const topo = escolhida.getBoundingClientRect().top
    if (topo < 80 || topo > innerHeight * 0.4) escolhida.scrollIntoView({ block: 'start' })
  })
}
