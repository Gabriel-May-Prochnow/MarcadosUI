// A mesa abre numa aba só dela, ao lado da página da campanha (pedido do usuário, 25/12/2026).
// A aba tem nome: clicar de novo volta para ela, em vez de abrir a mesa duas vezes.

const PREFIXO = 'mesa-'

export interface AbaDaMesa {
  /** Mostra o endereço (#/...) na aba; se ela já estiver nele, só vem para a frente. */
  ir(endereco: string): void
  /** Não deu para abrir a mesa: fecha a aba, se ela ainda estiver vazia. */
  desistir(): void
}

/** Chamar direto no clique, antes de esperar qualquer coisa: depois, o navegador bloqueia a aba. */
export function abrirAbaDaMesa(campanhaId: string): AbaDaMesa {
  const aba = window.open('', PREFIXO + campanhaId)
  let foi = false
  return {
    ir(endereco) {
      foi = true
      // Abas bloqueadas no navegador: abre aqui mesmo.
      if (!aba) return void (location.hash = endereco)
      const destino = new URL(endereco, location.href).href
      if (enderecoAtual(aba) !== destino) aba.location.href = destino
      aba.focus()
    },
    desistir() {
      if (!foi && aba && enderecoAtual(aba) === 'about:blank') aba.close()
    },
  }
}

/** null se a pessoa foi para outro site naquela aba (o navegador não deixa ler). */
function enderecoAtual(aba: Window): string | null {
  try {
    return aba.location.href
  } catch {
    return null
  }
}

/** Página que abriu esta aba, se ainda existir: ao sair da mesa, basta fechar a aba e voltar para ela. */
export function paginaDeOrigem(): Window | null {
  const origem = window.opener as Window | null
  if (!window.name.startsWith(PREFIXO) || !origem || origem.closed) return null
  return enderecoAtual(origem)?.startsWith(location.origin) ? origem : null
}
