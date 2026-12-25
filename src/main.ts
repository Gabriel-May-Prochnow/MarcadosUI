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

iniciarConta()

// Guarda o site neste aparelho, para a mesa abrir sem internet. Só no site montado: `npm run dev` não tem o arquivo.
if (import.meta.env.PROD) navigator.serviceWorker?.register('/sw.js').catch((e) => console.error('O site não vai abrir sem internet', e))

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
