// Processa o backup do C.R.I.S.
//
// Uso:  node ferramentas/processar-backup.mjs
// Lê cada JSON em backup-cris/raw/ (fichas baixadas do C.R.I.S.) e:
//   - baixa as imagens do Firebase Storage referenciadas (fotos enviadas pelos usuários)
//     para backup-cris/imagens/ (as imagens somem quando o site fechar);
//   - grava backup-cris/com-imagens/<arquivo>.json, cópia com as imagens embutidas (data URL),
//     pronta para importar no site.
// Imagens já baixadas não são baixadas de novo. Os arquivos de raw/ nunca são alterados.

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', 'backup-cris')
const PREFIXO_STORAGE = 'https://firebasestorage.googleapis.com/'

const nomeSeguro = (texto) => String(texto).replace(/[^a-zA-Z0-9_.-]+/g, '_').slice(0, 100) || 'sem-nome'

function coletarUrls(valor, saida = new Set()) {
  if (typeof valor === 'string') {
    if (valor.startsWith(PREFIXO_STORAGE)) saida.add(valor)
  } else if (Array.isArray(valor)) valor.forEach((v) => coletarUrls(v, saida))
  else if (valor && typeof valor === 'object') Object.values(valor).forEach((v) => coletarUrls(v, saida))
  return saida
}

function trocarUrls(valor, mapa) {
  if (typeof valor === 'string') return mapa.get(valor) ?? valor
  if (Array.isArray(valor)) return valor.map((v) => trocarUrls(v, mapa))
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, trocarUrls(v, mapa)]))
  }
  return valor
}

async function baixarImagem(url) {
  const caminho = decodeURIComponent(new URL(url).pathname.split('/o/')[1] ?? 'imagem')
  const arquivo = join(RAIZ, 'imagens', nomeSeguro(caminho))
  let tipo = 'image/webp'
  let bytes
  if (existsSync(arquivo)) {
    bytes = await readFile(arquivo)
    if (existsSync(arquivo + '.tipo')) tipo = (await readFile(arquivo + '.tipo', 'utf8')).trim()
  } else {
    const resposta = await fetch(url)
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`)
    tipo = resposta.headers.get('content-type') || tipo
    bytes = Buffer.from(await resposta.arrayBuffer())
    await writeFile(arquivo, bytes)
    await writeFile(arquivo + '.tipo', tipo)
  }
  return `data:${tipo};base64,${bytes.toString('base64')}`
}

await mkdir(join(RAIZ, 'imagens'), { recursive: true })
await mkdir(join(RAIZ, 'com-imagens'), { recursive: true })

const arquivos = (await readdir(join(RAIZ, 'raw'))).filter((a) => a.endsWith('.json'))
if (!arquivos.length) console.log('Nenhum JSON em backup-cris/raw/.')

for (const arquivo of arquivos) {
  const ficha = JSON.parse(await readFile(join(RAIZ, 'raw', arquivo), 'utf8'))
  const mapa = new Map()
  const falhas = []
  for (const url of coletarUrls(ficha)) {
    try {
      mapa.set(url, await baixarImagem(url))
    } catch (e) {
      falhas.push(e.message)
    }
  }
  await writeFile(join(RAIZ, 'com-imagens', arquivo), JSON.stringify(trocarUrls(ficha, mapa)))
  console.log(`${ficha.name ?? arquivo}: ${mapa.size} imagem(ns)` + (falhas.length ? `, ${falhas.length} falha(s): ${falhas.join('; ')}` : ''))
}
