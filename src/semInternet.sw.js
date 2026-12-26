// @ts-nocheck: roda fora da página, num lugar com outras funções (service worker) que o projeto não descreve.
// Deixa o site abrir sem internet: guarda neste aparelho os arquivos desta versão. Com internet, a página
// vem sempre do servidor, então uma versão publicada aparece na hora. O `vite.config.ts` troca as duas
// constantes na hora de montar o site.

const VERSAO = '__VERSAO__'
const ARQUIVOS = ['__ARQUIVOS__']
const PREFIXO = 'site-'
/** Com a internet ruim, quanto esperar pela página antes de usar a guardada. */
const ESPERA = 4000

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const guardados = await caches.open(PREFIXO + VERSAO)
      await guardados.add(new Request('/', { cache: 'reload' }))
      await guardados.addAll(ARQUIVOS)
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      // A versão anterior fica: uma aba aberta nela ainda pode precisar dos arquivos, no meio de um jogo.
      const velhas = (await caches.keys()).filter((c) => c.startsWith(PREFIXO)).slice(0, -2)
      await Promise.all(velhas.filter((c) => c !== PREFIXO + VERSAO).map((c) => caches.delete(c)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  // O resto (login, conta, pergunta se há internet) passa direto.
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) e.respondWith(pagina(e.request))
  else if (url.pathname.startsWith('/assets/') || url.pathname === '/favicon.svg') {
    e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((r) => r ?? baixar(e.request)))
  }
})

async function baixar(pedido) {
  const r = await fetch(pedido)
  // Os dados 3D não vêm com o resto: ficam guardados só depois de alguém os ligar.
  if (r.ok && /\/palco3d-/.test(pedido.url)) (await caches.open(PREFIXO + VERSAO)).put(pedido, r.clone()).catch(() => {})
  return r
}

async function pagina(pedido) {
  const guardada = async () => (await caches.open(PREFIXO + VERSAO)).match('/', { ignoreVary: true })
  const daqui = new Promise((ok) => setTimeout(() => guardada().then((r) => r && ok(r)), ESPERA))
  const doServidor = fetch(pedido).catch(async (erro) => {
    const r = await guardada()
    if (r) return r
    throw erro
  })
  return Promise.race([doServidor, daqui])
}
