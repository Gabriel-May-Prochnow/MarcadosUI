// Salvamento da ficha na conta: toques seguidos viram um envio só, a mudança não se perde quando a página
// fecha ou quando o mestre mexe ao mesmo tempo, e a lista de agentes volta na hora. Com os emuladores.
import { readFileSync } from 'node:fs'
import { entrarNaConta, esperar, gravar, ler, playwright, SITE, vigiar } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const erros = []
const conferir = (certo, oque) => {
  if (!certo) throw new Error(oque)
}
const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
await contexto.addInitScript(() => localStorage.setItem('ficha-op:dados3d', '{"ligado":false}'))
const p = await contexto.newPage()
vigiar(p, 'jogador', erros)
const uid = await entrarNaConta(p, `salvar-${Date.now()}@teste.com`, 'Bia')
const id = `salvar${Date.now()}`
const agente = { ...base, id, ownerId: uid, campaignId: null, info: { ...base.info, name: 'Roberto' } }
agente.resources = { ...agente.resources, pv: { ...agente.resources.pv, current: 15 } }
const naConta = (a, updatedAt = new Date().toISOString()) =>
  gravar(`agentes/${id}`, { json: JSON.stringify({ ...a, updatedAt }), name: a.info.name, ownerName: 'Bia', updatedAt, version: 1, ownerId: uid, campaignId: null, private: false, gmCanEdit: true, anyoneCanEdit: false })
await naConta(agente)
await gravar(`usuarios/${uid}`, { fichas: [id], alterada: id })
const lida = async () => JSON.parse((await ler(`agentes/${id}`)).json.stringValue)
const ate = async (oque, fn) => {
  for (let i = 0; i < 50; i++) {
    if (fn(await lida())) return
    await new Promise((ok) => setTimeout(ok, 100))
  }
  throw new Error(`Não chegou à conta: ${oque}`)
}
const abrir = async () => {
  await p.goto(`${SITE}/#/agente/${id}`)
  await p.locator('.salvamento').first().waitFor()
}
const menosVida = () => p.locator('button[aria-label="Vida: tirar 1"]').first()
const vidaNaTela = (n) => esperar(p, `Vida ${n} na tela`, (n) => document.querySelector('[role=meter][aria-label=Vida]')?.ariaValueNow === String(n), n)

await abrir()
let envios = 0
p.on('request', (r) => r.method() === 'POST' && (r.postDataBuffer()?.length ?? 0) > 5000 && envios++)
for (let i = 0; i < 6; i++) {
  await menosVida().tap()
  await p.waitForTimeout(300)
}
await ate('os seis toques', (a) => a.resources.pv.current === 9)
conferir(envios === 1, `Seis toques deviam ser um envio só, e foram ${envios}`)
await p.getByText('Salvo', { exact: false }).first().waitFor()
console.log('ok: toques seguidos, um envio')

// O mestre muda a Sanidade enquanto a mudança daqui ainda espera para ir.
const antes = await lida()
await menosVida().tap()
await naConta({ ...antes, resources: { ...antes.resources, san: { ...antes.resources.san, current: 4 } } })
await ate('as duas mudanças', (a) => a.resources.pv.current === 8 && a.resources.san.current === 4)
console.log('ok: a mudança do mestre no mesmo instante não se perde')

// Sem o banco responder, a página fecha com a mudança ainda aqui.
await p.waitForTimeout(500)
await contexto.route(/127\.0\.0\.1:8080/, (r) => r.abort())
await menosVida().tap()
await p.waitForTimeout(100)
await p.goto(`${SITE}/favicon.svg`)
await contexto.unroute(/127\.0\.0\.1:8080/)
await new Promise((ok) => setTimeout(ok, 500))
conferir((await lida()).resources.pv.current === 8, 'A mudança chegou à conta: o teste não testou nada')
await abrir()
await vidaNaTela(7)
await ate('a mudança da página fechada', (a) => a.resources.pv.current === 7)
await p.waitForTimeout(500)
conferir(!(await p.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('ficha-op:falta-salvar')))), 'A mudança já salva continuou guardada no aparelho')
console.log('ok: página fechada antes de salvar')

// Voltar para a lista, com a conta lenta: ela aparece na hora e já com o nome novo.
await p.goto(`${SITE}/#/`)
await p.getByText('Roberto').first().waitFor()
await p.evaluate((id) => (location.hash = `#/agente/${id}`), id)
await p.locator('.salvamento').first().waitFor()
await contexto.route(/127\.0\.0\.1:8080/, async (r) => (await new Promise((ok) => setTimeout(ok, 3000)), r.continue().catch(() => {})))
const t = Date.now()
await p.evaluate(() => (location.hash = '#/'))
await p.getByText('Roberto').first().waitFor()
conferir(Date.now() - t < 1000, `A lista demorou ${Date.now() - t} ms para voltar`)
console.log('ok: a lista volta na hora')

await navegador.close()
// O banco foi cortado de propósito no meio do teste.
const deVerdade = erros.filter((e) => !/WebChannel|Could not reach|Failed to fetch|ERR_FAILED|offline|unavailable/i.test(e))
if (deVerdade.length) throw new Error(deVerdade.join('\n'))
console.log('ok')
