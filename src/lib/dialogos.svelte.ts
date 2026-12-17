// Perguntas e avisos em janela do próprio site, no lugar de confirm()/alert()/prompt().
// Alguns navegadores (os que abrem dentro do WhatsApp, Discord ou Instagram, ou o Chrome com
// "impedir caixas de diálogo") bloqueiam as caixas nativas e respondem "Cancelar" sem mostrar
// nada; aí botões como "Apagar" pareciam não funcionar. A janela é desenhada por Dialogos.svelte.

export interface Dialogo {
  tipo: 'confirmar' | 'avisar' | 'perguntar'
  titulo: string
  texto: string
  botao: string
  perigo: boolean
  valor: string
  responder: (resposta: boolean | string | null) => void
}

export const dialogo = $state<{ atual: Dialogo | null }>({ atual: null })

function abrir(d: Omit<Dialogo, 'responder'>): Promise<boolean | string | null> {
  // Uma pergunta nova cancela a anterior (não deve acontecer, mas não deixa promessa pendurada).
  dialogo.atual?.responder(d.tipo === 'perguntar' ? null : false)
  return new Promise((resolve) => {
    dialogo.atual = {
      ...d,
      responder: (r) => {
        dialogo.atual = null
        resolve(r)
      },
    }
  })
}

/** Pergunta sim/não. `perigo` deixa o botão vermelho (apagar, remover). */
export async function confirmar(
  texto: string,
  { titulo = 'Você tem certeza?', botao = 'Confirmar', perigo = false } = {},
): Promise<boolean> {
  return (await abrir({ tipo: 'confirmar', titulo, texto, botao, perigo, valor: '' })) === true
}

/** Aviso com um botão só. */
export async function avisarJanela(texto: string, titulo = 'Atenção'): Promise<void> {
  await abrir({ tipo: 'avisar', titulo, texto, botao: 'Entendi', perigo: false, valor: '' })
}

/** Pede um texto. Devolve null se a pessoa cancelar. */
export async function perguntar(texto: string, valor = '', { titulo = texto, botao = 'Salvar' } = {}): Promise<string | null> {
  const r = await abrir({ tipo: 'perguntar', titulo, texto: titulo === texto ? '' : texto, botao, perigo: false, valor })
  return typeof r === 'string' ? r : null
}
