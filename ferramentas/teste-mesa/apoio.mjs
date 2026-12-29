// Apoio dos testes da mesa no navegador, com os emuladores ligados (`npm run emuladores` e
// `npm run dev:emulador`). Cria uma campanha nova a cada vez: um teste não atrapalha o outro.
import { createRequire } from 'node:module'

const PROJETO = 'demo-marcadosui'
const BANCO = `http://127.0.0.1:8080/v1/projects/${PROJETO}/databases/(default)/documents`
export const SITE = process.env.SITE ?? 'http://localhost:5173'

export function playwright() {
  // Instalado fora do projeto (o site não depende dele).
  return createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright')
}

const campo = (v) =>
  v === null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(campo) } } : { mapValue: { fields: campos(v) } }
const campos = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, campo(v)]))

/** Grava um documento no emulador, por cima das regras. */
export async function gravar(caminho, dados) {
  const r = await fetch(`${BANCO}/${caminho}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: campos(dados) }) })
  if (!r.ok) throw new Error(`${caminho}: ${await r.text()}`)
}

/** Os campos do documento, como o REST do emulador devolve. */
export async function ler(caminho) {
  const r = await fetch(`${BANCO}/${caminho}`, { headers: { Authorization: 'Bearer owner' } })
  if (!r.ok) throw new Error(`${caminho}: ${await r.text()}`)
  return (await r.json()).fields
}

/** Anota erros da página; `erros` deve terminar vazio. */
export function vigiar(pagina, nome, erros) {
  pagina.on('pageerror', (e) => erros.push(`${nome}: ${e.message}`))
  pagina.on('console', (m) => m.type() === 'error' && !/Failed to load resource|favicon/.test(m.text()) && erros.push(`${nome}: ${m.text()}`))
}

/** Login de teste no emulador; devolve o uid. */
export async function entrarNaConta(pagina, email, nome) {
  await gravar(`permitidos/${email}`, { nome })
  await pagina.goto(SITE)
  await pagina.waitForFunction(() => window.entrarTeste)
  const uid = await pagina.evaluate(([email, nome]) => window.entrarTeste(email, nome), [email, nome])
  await pagina.reload()
  return uid
}

/** Troca entre "Na conta" e "Neste aparelho". No celular, os botões ficam no menu do topo. */
export async function trocarModo(pagina, nome) {
  const menu = pagina.getByRole('button', { name: 'Conta e tema' })
  const botao = pagina.getByRole('button', { name: nome, exact: true })
  await botao.or(menu).first().waitFor()
  if (await menu.count()) await menu.click()
  await botao.click()
}

/** Abre o cartão da ficha (ataque, ritual, habilidade ou item) com esse nome, se ainda não estiver aberto. */
export async function abrirCartao(onde, nome) {
  const cartao = onde.locator('.card .alternar').filter({ hasText: nome }).first()
  await cartao.waitFor()
  if ((await cartao.getAttribute('aria-expanded')) !== 'true') await cartao.click()
}

/** Os testes começam sem os dados 3D: o resultado aparece na hora. */
const semDados3d = (contexto) => contexto.addInitScript(() => localStorage.getItem('ficha-op:dados3d') ?? localStorage.setItem('ficha-op:dados3d', '{"ligado":false}'))

/** Campanha e mesa prontas, com o mestre dentro dela. `opcoes` = opções do contexto (celular etc.). */
export async function abrirMestre(navegador, { erros = [], opcoes = {} } = {}) {
  const n = Math.random().toString(36).slice(2, 10)
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 }, ...opcoes })
  await semDados3d(contexto)
  const pagina = await contexto.newPage()
  vigiar(pagina, 'mestre', erros)
  const uid = await entrarNaConta(pagina, `mestre-${n}@teste.com`, 'Mestre Teste')
  const campanha = `campanha${n}`
  const codigo = `mesa${n}`.padEnd(24, 'x')
  await gravar(`campanhas/${campanha}`, { name: 'Teste', gmUid: uid, gmName: 'Mestre', members: [], createdAt: new Date().toISOString() })
  await gravar(`mestres/${uid}`, { campanhas: [campanha], alterada: campanha })
  await gravar(`mesas/${codigo}`, { name: 'Teste', gmUid: uid, campaignId: campanha, aberta: null })
  await pagina.goto(`${SITE}/#/mesa/${codigo}`)
  await pagina.waitForFunction(() => window.mesaTeste?.mestre && document.querySelector('.barra.direita'))
  return { contexto, pagina, uid, campanha, codigo }
}

/** Jogador pelo link, sem conta, já conectado. */
export async function abrirJogador(navegador, codigo, nome, { erros = [], opcoes = {}, esperar = true } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 }, ...opcoes })
  await semDados3d(contexto)
  const pagina = await contexto.newPage()
  vigiar(pagina, nome, erros)
  await pagina.goto(`${SITE}/#/mesa/${codigo}`)
  await pagina.getByLabel('Seu nome na mesa').fill(nome)
  await pagina.getByRole('button', { name: 'Entrar na mesa' }).click()
  if (esperar) await pagina.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })
  return { contexto, pagina }
}

/** Imagem PNG feita no navegador: quadriculado com números, para reconhecer cada pedaço. */
export async function mapaDeTeste(pagina, largura = 1400, altura = 1050, quadrado = 70) {
  const b64 = await pagina.evaluate(
    async ([l, a, q]) => {
      const c = document.createElement('canvas')
      ;[c.width, c.height] = [l, a]
      const g = c.getContext('2d')
      for (let y = 0; y < a; y += q)
        for (let x = 0; x < l; x += q) {
          g.fillStyle = `rgb(${80 + ((x / q) * 37) % 170} ${80 + ((y / q) * 53) % 170} 120)`
          g.fillRect(x, y, q, q)
        }
      return c.toDataURL('image/png').split(',')[1]
    },
    [largura, altura, quadrado],
  )
  return { name: 'mapa.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }
}

/** Espera uma condição na página, com o motivo se não vier. */
export async function esperar(pagina, oque, fn, arg, timeout = 10_000) {
  try {
    await pagina.waitForFunction(fn, arg, { timeout })
  } catch {
    throw new Error(`Não aconteceu: ${oque}`)
  }
}

/** Na página: há algum lugar já visto e agora só apagado? */
export function temApagado() {
  const img = document.querySelector('[data-camada=visao] > *')
  const c = Object.assign(document.createElement('canvas'), { width: 600, height: 450 })
  const g = c.getContext('2d')
  g.drawImage(img, 0, 0, c.width, c.height)
  const { data } = g.getImageData(0, 0, c.width, c.height)
  for (let i = 3; i < data.length; i += 4) if (data[i] > 140 && data[i] < 180) return true
  return false
}
