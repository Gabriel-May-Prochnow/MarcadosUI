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

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
