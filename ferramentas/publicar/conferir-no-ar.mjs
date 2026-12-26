// Compara cada arquivo de `dist` com o que o site entrega depois de publicar.
import { readdirSync, readFileSync } from 'node:fs'

const SITE = process.env.SITE ?? 'https://marcadosui.web.app'
const arquivos = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((a) => a.isFile() && !a.name.startsWith('.'))
  .map((a) => `${a.parentPath}/${a.name}`.replaceAll('\\', '/').replace(/^dist\//, ''))

async function igual(arquivo) {
  // index.html pelo endereço da página, que é o que as pessoas abrem.
  const r = await fetch(`${SITE}/${arquivo === 'index.html' ? '' : arquivo}`, { cache: 'no-store' })
  return r.ok && Buffer.from(await r.arrayBuffer()).equals(readFileSync(`dist/${arquivo}`))
}

let faltam = arquivos
for (let vez = 0; vez < 6 && faltam.length; vez++) {
  if (vez) await new Promise((ok) => setTimeout(ok, 10_000))
  const certos = await Promise.all(faltam.map((a) => igual(a).catch(() => false)))
  faltam = faltam.filter((_, i) => !certos[i])
}
if (!arquivos.length || faltam.length) {
  console.error(`::error::No ar, ${faltam.length} de ${arquivos.length} arquivos diferentes: ${faltam.join(', ')}`)
  process.exit(1)
}
console.log(`${arquivos.length} arquivos no ar iguais aos montados.`)
