// Manobras na mesa: a jogadora derruba pela barra "Sua vez", a mesa rola pelo inimigo e o mestre aplica; o
// inimigo empurra o personagem; ninguém além do mestre vê o teste de quem resiste. Com emuladores.
import { readFileSync } from 'node:fs'
import { abrirMestre, entrarNaConta, esperar, gravar, mapaDeTeste, playwright, SITE, vigiar } from './apoio.mjs'

const pasta = process.argv[2]
const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const P = (await abrirMestre(navegador, { erros }).then((m) => (Object.assign(globalThis, { m }), m))).pagina
const contexto = await navegador.newContext({ ...pw.devices['Pixel 7'] })
await contexto.addInitScript(() => localStorage.setItem('ficha-op:dados3d', '{"ligado":false}'))
const B = await contexto.newPage()
vigiar(B, 'Bia', erros)
const uid = await entrarNaConta(B, `bia-${m.campanha}@teste.com`, 'Bia')
const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
const ficha = `ficha-${m.campanha}`
// O bônus deixa o resultado certo: a faca sempre vence.
const agente = { ...base, id: ficha, info: { ...base.info, name: 'Roberto' }, attacks: [{ id: 'fc', name: 'Faca', range: '-', skill: 'luta', damage: '1d4+2', attackBonus: 60, damageType: 'Corte', itemId: null }] }
await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [uid], createdAt: new Date().toISOString() })
await gravar(`agentes/${ficha}`, { json: JSON.stringify(agente), name: 'Roberto', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
await B.goto(`${SITE}/#/mesa/${m.codigo}`)
await B.getByLabel('Seu nome na mesa').fill('Bia')
await B.getByRole('button', { name: 'Entrar na mesa' }).click()
await B.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })
for (const p of [P, B]) p.setDefaultTimeout(8000)
const token = (nome) => P.evaluate((nome) => { const t = window.mesaTeste.cena.tokens.find((t) => t.nome === nome); return { x: t.x, y: t.y, condicoes: [...t.condicoes] } }, nome)
const foto = async (p, nome) => pasta && (await p.waitForTimeout(300), await p.screenshot({ path: `${pasta}/${nome}.png` }))
const barra = B.getByRole('region', { name: 'Sua vez' })
const cartao = P.locator('.confronto')

try {
  await P.keyboard.press('m')
  await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
  await esperar(P, 'o mapa chegou', () => window.mesaTeste.cena.mapa)
  await P.keyboard.press('Escape')
  await esperar(P, 'a ficha chegou ao mestre', () => window.mesaTeste.fichas.length === 1)
  await P.evaluate(async () => {
    const s = window.mesaTeste
    const em = (c, l) => [35 + 70 * c, 35 + 70 * l]
    s.alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0 }))
    await s.adicionarFicha(s.fichas[0], ...em(6, 6))
    await s.adicionarToken({ nome: 'Capanga' }, ...em(7, 6))
    s.alterar((c) => {
      const ficha = c.tokens.find((t) => t.fichaId)
      const capanga = c.tokens.find((t) => t.nome === 'Capanga')
      Object.assign(capanga, { pv: { atual: 30, max: 30 }, acoes: [{ nome: 'Soco', teste: { dados: 1, bonus: 200 }, dano: '1d3', alcance: 'toque' }] })
      c.iniciativa = { rodada: 1, vez: ficha.id, ordem: [ficha, capanga].map((t, i) => ({ id: t.id, valor: 20 - i })) }
    })
  })
  // Capanga com Luta fraca só na primeira parte.
  await P.evaluate(() => window.mesaTeste.alterar((c) => { c.tokens.find((t) => t.nome === 'Capanga').acoes[0].teste.bonus = -50 }))
  await barra.waitFor()
  await esperar(B, 'os tokens chegaram', () => window.mesaTeste.cena.tokens.length === 2)
  const [x, y] = await B.evaluate(() => {
    const t = window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga')
    const m = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    return [t.x * m.a + m.e, t.y * m.d + m.f]
  })
  await B.touchscreen.tap(x, y)
  await barra.getByText('Alvo: Capanga').waitFor()
  await barra.getByRole('button', { name: 'Manobras' }).click()
  await foto(B, 'barra')
  await barra.getByRole('button', { name: 'Rolar Derrubar' }).click()
  await cartao.getByText('Venceu').waitFor()
  await foto(P, 'mestre')
  conferir(!(await B.locator('.confronto').count()), 'só o mestre vê o confronto')
  conferir(!(await barra.getByRole('button', { name: 'Rolar Derrubar' }).count()), 'a barra volta aos ataques')
  const antes = await token('Capanga')
  await cartao.getByRole('button', { name: 'Caído e empurrar 1,5 m' }).click()
  await cartao.waitFor({ state: 'detached' })
  const depois = await token('Capanga')
  conferir(depois.condicoes.includes('caido'), 'o alvo cai')
  conferir(depois.x === antes.x + 70 && depois.y === antes.y, 'e anda um quadrado para longe')

  // O inimigo empurra o personagem; a parede segura.
  await P.evaluate(() => {
    const s = window.mesaTeste
    s.alterar((c) => {
      const t = c.tokens.find((t) => t.nome === 'Capanga')
      t.x -= 70
      t.acoes[0].teste.bonus = 200
      c.paredes.push({ id: 'pa', x1: 70 * 4, y1: 0, x2: 70 * 4, y2: 700, porta: null })
    })
    s.passarVez(1)
  })
  await P.getByText('Manobras', { exact: true }).click()
  await foto(P, 'inimigo')
  await P.getByRole('button', { name: 'Empurrar', exact: true }).click()
  await cartao.getByText('Venceu').waitFor()
  const nome = await P.evaluate(() => window.mesaTeste.cena.tokens.find((t) => t.fichaId).nome)
  const roberto = await token(nome)
  await cartao.getByRole('button', { name: /^Empurrar/ }).click()
  await P.waitForTimeout(400)
  conferir((await token(nome)).x === roberto.x - 140, 'empurrado até a parede, sem passar')
} catch (e) {
  for (const [p, n] of [[P, 'mestre'], [B, 'bia']]) if (pasta) await p.screenshot({ path: `${pasta}/falha-${n}.png` })
  conferir(false, e.message.split('\n').slice(0, 5).join(' '))
}
conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
