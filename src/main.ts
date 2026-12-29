import { mount } from 'svelte'
// Letras servidas pelo próprio site. O navegador só baixa a do tema em uso.
import '@fontsource-variable/archivo/wght.css'
import '@fontsource-variable/grenze/wght.css'
import '@fontsource-variable/cinzel/wght.css'
import '@fontsource-variable/oxanium/wght.css'
import '@fontsource-variable/cormorant/wght.css'
import '@fontsource/special-elite'
import './temas.css'
import './app.css'
import App from './App.svelte'
import { iniciarConta } from './lib/conta.svelte'
import { lerRota } from './lib/estado.svelte'
import { abrirPagina } from './paginas/abrir'

iniciarConta()
// Junto com a conta, e não depois dela: quem abre direto numa ficha ou na mesa não espera duas vezes.
const { pagina } = lerRota()
if (pagina !== 'lista') abrirPagina(pagina).catch(() => {})

// Guarda o site neste aparelho, para a mesa abrir sem internet. Só no site montado: `npm run dev` não tem o arquivo.
if (import.meta.env.PROD) navigator.serviceWorker?.register('/sw.js').catch((e) => console.error('O site não vai abrir sem internet', e))

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
