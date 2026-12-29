// A vez do jogador pelo celular: mirar com um toque, atacar pela barra, acertou ou errou para o mestre, com
// as resistências da ameaça, e "Terminar a minha vez". Uma jogadora com conta e ficha e um só pelo link.
import { readFileSync } from 'node:fs'
import { abrirJogador, abrirMestre, entrarNaConta, esperar, gravar, mapaDeTeste, playwright, SITE, vigiar } from './apoio.mjs'

const pasta = process.argv[2]
const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const celular = { ...pw.devices['Pixel 7'] }
const m = await abrirMestre(navegador, { erros, opcoes: pasta ? { deviceScaleFactor: 2 } : {} })
const P = m.pagina

const contexto = await navegador.newContext(celular)
await contexto.addInitScript(() => localStorage.setItem('ficha-op:dados3d', '{"ligado":false}'))
const B = await contexto.newPage()
vigiar(B, 'Bia', erros)
const uid = await entrarNaConta(B, `bia-${m.campanha}@teste.com`, 'Bia')
const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
const ficha = `ficha-${m.campanha}`
const ataque = (id, name, range, skill, damage, attackBonus, damageType) => ({ id, name, range, skill, damage, attackBonus, damageType, itemId: null })
// Os bônus deixam o resultado certo: o fuzil sempre acerta, a pistola sempre erra.
const agente = {
  ...base,
  id: ficha,
  info: { ...base.info, name: 'Roberto' },
  attacks: [ataque('fz', 'Fuzil', 'Longo', 'pontaria', '21', 60, 'Balístico'), ataque('ps', 'Pistola', 'Médio', 'pontaria', '10', -60, 'Balístico'), ataque('fc', 'Faca', '-', 'luta', '1d4+2', 0, 'Corte')],
}
await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [uid], createdAt: new Date().toISOString() })
await gravar(`agentes/${ficha}`, { json: JSON.stringify(agente), name: 'Roberto', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
await B.goto(`${SITE}/#/mesa/${m.codigo}`)
await B.getByLabel('Seu nome na mesa').fill('Bia')
await B.getByRole('button', { name: 'Entrar na mesa' }).click()
await B.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })
const O = (await abrirJogador(navegador, m.codigo, 'Oliver', { erros, opcoes: celular })).pagina
for (const p of [P, B, O]) p.setDefaultTimeout(6000)

const barra = (p = B) => p.getByRole('region', { name: 'Sua vez' })
const dano = P.locator('.dano')
const tocar = async (p, nome) => {
  const ponto = await p.evaluate((nome) => {
    const t = window.mesaTeste.cena.tokens.find((t) => t.nome === nome)
    const m = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    return [t.x * m.a + m.e, t.y * m.d + m.f]
  }, nome)
  if (p === P) await p.mouse.click(...ponto)
  else await p.touchscreen.tap(...ponto)
}
const pv = (nome) => P.evaluate((nome) => window.mesaTeste.cena.tokens.find((t) => t.nome === nome).pv.atual, nome)
const vez = () => P.evaluate(() => { const c = window.mesaTeste.cena; return c.tokens.find((t) => t.id === c.iniciativa.vez).nome })
const foto = async (p, nome) => pasta && (await p.waitForTimeout(300), await p.screenshot({ path: `${pasta}/${nome}.png` }))
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    for (const [p, n] of [[P, 'mestre'], [B, 'bia'], [O, 'oliver']]) if (pasta) await p.screenshot({ path: `${pasta}/falha-${n}.png` })
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 4).join(' ')}`)
  }
}

await P.keyboard.press('m')
await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
await esperar(P, 'o mapa chegou', () => window.mesaTeste.cena.mapa)
await P.keyboard.press('Escape')
await esperar(P, 'a ficha chegou ao mestre', () => window.mesaTeste.fichas.length === 1)
await P.evaluate(async () => {
  const s = window.mesaTeste
  const em = (c, l) => [35 + 70 * c, 35 + 70 * l]
  s.alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0 }))
  await s.adicionarFicha(s.fichas[0], ...em(9, 8))
  for (const [nome, c, l] of [['Oliver', 11, 8], ['Zumbi', 9, 5], ['Capanga', 11, 5]]) await s.adicionarToken({ nome }, ...em(c, l))
  s.alterar((c) => {
    const t = (nome) => c.tokens.find((t) => t.nome === nome)
    t('Oliver').dono = 'Oliver'
    Object.assign(t('Zumbi'), { pv: { atual: 45, max: 45 }, defesa: 17, ameaca: 'zumbi-de-sangue' })
    Object.assign(t('Capanga'), { pv: { atual: 30, max: 30 }, defesa: 500 })
    c.iniciativa = { rodada: 1, vez: c.tokens.find((t) => t.fichaId).id, ordem: [c.tokens.find((t) => t.fichaId), t('Oliver'), t('Zumbi')].map((t, i) => ({ id: t.id, valor: 20 - i })) }
  })
})

await parte('A barra na minha vez', async () => {
  await barra().getByRole('button', { name: /Fuzil/ }).waitFor()
  conferir((await barra().locator('.ataque strong').allTextContents()).join() === 'Faca,Fuzil,Pistola', 'os ataques da ficha, em ordem alfabética')
  conferir(!(await barra(O).count()), 'quem não é da vez não vê a barra')
  await foto(B, 'vez-1-sem-alvo')
  await tocar(B, 'Zumbi')
  await barra().getByText('Alvo: Zumbi').waitFor()
  conferir(!(await B.getByLabel('Token selecionado').count()), 'um toque mira, sem abrir o cartão')
  conferir(await barra().getByRole('button', { name: /Faca/ }).isDisabled(), 'a faca não alcança e fica desligada')
  await foto(B, 'vez-2-com-alvo')
  await tocar(B, 'Zumbi')
  await B.getByRole('button', { name: 'Deixar de mirar' }).waitFor()
  conferir(!(await barra().count()), 'tocar de novo no alvo abre o cartão dele, no lugar da barra')
  await B.getByRole('button', { name: 'Fechar o painel' }).click()
})

await parte('Acertou', async () => {
  await barra().getByRole('button', { name: /Fuzil/ }).click()
  await dano.getByText('Acertou').waitFor()
  await dano.getByRole('button', { name: 'Tirar 16' }).waitFor()
  conferir((await dano.textContent()).includes('contra Defesa 17') && (await dano.textContent()).includes('21 vira 16 (−5 de balístico)'), 'mostra a Defesa e o desconto da resistência')
  conferir(!/Defesa|Acertou/.test(await B.locator('body').innerText()), 'a jogadora não fica sabendo da Defesa')
  await foto(P, 'vez-3-acertou')
  await dano.getByRole('button', { name: 'Tirar 16' }).click()
  conferir((await pv('Zumbi')) === 29, 'tira o dano já com o desconto')
})

await parte('Errou', async () => {
  await tocar(B, 'Capanga')
  await barra().getByText('Alvo: Capanga').waitFor()
  await barra().getByRole('button', { name: /Pistola/ }).click()
  await dano.getByText('Errou').waitFor()
  conferir(!(await dano.getByRole('button', { name: /^Tirar/ }).count()), 'errou não oferece tirar PV')
  await foto(P, 'vez-4-errou')
  await dano.waitFor({ state: 'detached', timeout: 11_000 })
  conferir((await pv('Capanga')) === 30, 'o "Errou" some sozinho, sem mexer nos PV')
  await B.waitForTimeout(1300)
  await barra().getByRole('button', { name: /Pistola/ }).click()
  await dano.getByRole('button', { name: 'Vale o dano mesmo assim: 10' }).click()
  conferir((await pv('Capanga')) === 20, 'o mestre pode fazer valer')
})

await parte('Vários de uma vez', async () => {
  await B.waitForTimeout(1300)
  await barra().getByRole('button', { name: /Fuzil/ }).click()
  await dano.waitFor()
  await tocar(P, 'Zumbi')
  await P.keyboard.down('Shift')
  await tocar(P, 'Capanga')
  await P.keyboard.up('Shift')
  await dano.getByText('errou Capanga').waitFor()
  await dano.getByRole('button', { name: 'Tirar 16' }).click()
  conferir((await pv('Zumbi')) === 13 && (await pv('Capanga')) === 20, 'só leva quem foi acertado')
  await P.keyboard.press('Escape')
})

await parte('Ficha e fechar', async () => {
  await barra().getByRole('button', { name: 'Poderes' }).click()
  conferir((await B.getByRole('tab', { name: 'Poderes' }).getAttribute('aria-selected')) === 'true', 'Poderes abre a ficha já nas habilidades')
  await B.getByRole('button', { name: 'Fechar a ficha' }).click()
  await barra().getByRole('button', { name: 'Fechar o painel' }).click()
  const aviso = B.getByRole('button', { name: 'É a sua vez!' })
  await aviso.click()
  await barra().waitFor()
  conferir(!(await aviso.count()), 'fechada, vira o aviso; tocar nele abre de novo')
})

await parte('Terminar a vez', async () => {
  // Um pedido fora da vez não vale.
  await O.evaluate(() => window.mesaTeste.terminarVez(window.mesaTeste.cena.tokens.find((t) => t.nome === 'Oliver').id))
  await O.evaluate(() => window.mesaTeste.terminarVez(window.mesaTeste.cena.iniciativa.vez))
  await P.waitForTimeout(400)
  conferir((await vez()) === 'Roberto', 'quem não é da vez não consegue passar')
  await barra().getByRole('button', { name: 'Terminar a minha vez' }).dblclick()
  await P.getByText('Bia terminou a vez').waitFor()
  await barra(O).waitFor()
  await P.waitForTimeout(500)
  conferir((await vez()) === 'Oliver', 'dois toques passam uma vez só')
  conferir(!(await barra().count()), 'a barra sai da tela de quem terminou')
  conferir((await barra(O).getByRole('button').allTextContents()).filter((t) => t.trim()).join() === 'Esperar…,Terminar a minha vez', 'sem conta: só o alvo, esperar e terminar')
  await foto(O, 'vez-5-sem-conta')
  await barra(O).getByRole('button', { name: 'Terminar a minha vez' }).click()
  await esperar(P, 'a vez do inimigo', () => { const c = window.mesaTeste.cena; return c.tokens.find((t) => t.id === c.iniciativa.vez).nome === 'Zumbi' })
  await P.evaluate(() => window.mesaTeste.passarVez(1))
  await barra().waitFor()
  conferir(true, 'na rodada seguinte a barra volta')
})

await parte('No computador', async () => {
  await B.setViewportSize({ width: 1280, height: 800 })
  await foto(B, 'vez-6-computador')
  const c = await barra().boundingBox()
  conferir(c.y + c.height <= 800 && c.x > 300 && c.x + c.width < 980, 'embaixo, no meio')
})

conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
