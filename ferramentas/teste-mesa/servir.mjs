// Entrega o site montado com os mesmos cabeçalhos do Firebase Hosting (`firebase.json`), para testar o
// que o navegador barra. Os emuladores entram na lista porque só existem no teste.
//   npx vite build --mode emulador --outDir <pasta>; node ferramentas/teste-mesa/servir.mjs <pasta> [porta]
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'

const [pasta, porta = '4174'] = process.argv.slice(2)
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' }
const { headers } = JSON.parse(readFileSync(new URL('../../firebase.json', import.meta.url), 'utf8')).hosting

createServer((q, r) => {
  const caminho = normalize(new URL(q.url, 'http://x').pathname)
  const regra = headers.filter((h) => h.source === caminho || (h.source.endsWith('/**') && caminho.startsWith(h.source.slice(0, -2))))
  for (const { key, value } of regra.flatMap((h) => h.headers)) r.setHeader(key, value.replace('connect-src ', 'connect-src http://127.0.0.1:8080 http://127.0.0.1:9099 '))
  try {
    const arquivo = readFileSync(join(pasta, caminho === '/' ? 'index.html' : caminho))
    r.setHeader('Content-Type', TIPOS[extname(caminho === '/' ? '.html' : caminho)] ?? TIPOS[caminho === '/' ? '.html' : '.bin'])
    r.end(arquivo)
  } catch {
    r.statusCode = 404
    r.end()
  }
}).listen(Number(porta), () => console.log(`http://localhost:${porta}`))
