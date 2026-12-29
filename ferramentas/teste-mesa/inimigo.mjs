// Iniciativa pedida a todos, surpreendidos e o cartão da vez do inimigo. Uma jogadora com conta e ficha e um só pelo link.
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

const pedido = (p) => p.getByRole('region', { name: 'O combate vai começar' })
const inimigo = P.getByRole('region', { name: 'Vez do inimigo' })
const dano = P.locator('.dano')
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
Object.assign(t('Capanga'), { nome: 'Zumbi 2', ameaca: 'zumbi-de-sangue' })
    // Bônus certos: as garras sempre acertam, o arremesso sempre erra.
    t('Zumbi').acoes = [{ id: 'g', nome: 'Garras', teste: { dados: 2, bonus: 200 }, dano: '6', alcance: 'toque' }, { id: 'a', nome: 'Arremesso', teste: { dados: 1, bonus: -200 }, dano: '4', alcance: 'curto' }]
  })
})

const ordem = () => P.evaluate(() => window.mesaTeste.cena.iniciativa.ordem.map((o) => ({ nome: window.mesaTeste.cena.tokens.find((t) => t.id === o.id).nome, valor: o.valor })))
const botao = (nome) => P.getByRole('button', { name: nome, exact: true })

await parte('Pedir iniciativa', async () => {
  await P.keyboard.press('i')
  await foto(P, 'ini-1-painel')
  await botao('Pedir iniciativa a todos').click()
  await P.waitForTimeout(300)
  const valores = Object.fromEntries((await ordem()).map((o) => [o.nome, o.valor]))
  conferir(valores.Zumbi !== null && valores.Zumbi === valores['Zumbi 2'], 'os inimigos iguais rolam juntos, sozinhos')
  conferir(valores.Roberto === null && valores.Oliver === null, 'os personagens esperam os jogadores')
  await pedido(B).waitFor()
  await pedido(O).waitFor()
  await P.keyboard.press('Escape')
  await P.getByText(/Falta rolar: (Roberto, Oliver|Oliver, Roberto)/).waitFor()
  conferir(true, 'o mestre vê quem falta')
  await foto(B, 'ini-2-pedido')
  await pedido(B).getByRole('button', { name: 'Fechar o painel' }).click()
  await B.getByRole('button', { name: 'Rolar iniciativa' }).click()
  await pedido(B).getByRole('button', { name: 'Rolar iniciativa' }).dblclick()
  await esperar(P, 'o valor da Bia', () => window.mesaTeste.cena.iniciativa.ordem.find((o) => window.mesaTeste.cena.tokens.find((t) => t.id === o.id).fichaId).valor !== null)
  await pedido(B).waitFor({ state: 'detached' })
  conferir(await pedido(O).isVisible(), 'cada um rola o seu')
  await O.evaluate(() => window.mesaTeste.pedirMinhaIniciativa(window.mesaTeste.cena.tokens.find((t) => t.nome === 'Zumbi').id))
  await pedido(O).getByRole('button', { name: 'Rolar iniciativa' }).click()
  await esperar(P, 'todos com valor', () => window.mesaTeste.cena.iniciativa.ordem.every((o) => o.valor !== null))
  const o = await ordem()
  conferir(o.every((x, i) => !i || o[i - 1].valor >= x.valor), 'a ordem sai pronta')
  conferir(!(await B.evaluate(() => window.mesaTeste.cena.iniciativa.ordem.some((o) => o.valor !== null))), 'os jogadores não veem os valores')
})

await parte('Surpreendidos', async () => {
  // Ordem certa para o resto do teste.
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.iniciativa.ordem = ['Roberto', 'Zumbi', 'Oliver', 'Zumbi 2'].map((n, i) => ({ id: c.tokens.find((t) => t.nome === n).id, valor: 20 - i })))))
  await P.keyboard.press('i')
  await P.getByText('Surpreendidos: ninguém').click()
  await botao('Jogadores').click()
  await P.getByText('Surpreendidos: 2').waitFor()
  await foto(P, 'ini-3-surpresos')
  await P.keyboard.press('Escape')
  await botao('Começar').click()
  await inimigo.waitFor()
  conferir((await inimigo.textContent()).includes('Vez de Zumbi'), 'quem está surpreendido não age na primeira rodada')
  await B.locator('.figura .surpresa').nth(1).waitFor().catch(() => {})
  await esperar(B, 'surpresa chegar', () => document.querySelectorAll('.figura .surpresa').length === 2).catch(() => {})
  conferir((await B.locator('.figura .surpresa').count()) === 2, 'todos veem quem está surpreendido')
})

await parte('A vez do inimigo', async () => {
  // Os dois zumbis agiriam juntos (ver `grupo.mjs`); aqui é um de cada vez.
  await inimigo.getByLabel('Os 2 agem juntos').click()
  const alvo = inimigo.getByLabel('Alvo')
  conferir((await alvo.locator('option:checked').textContent()).startsWith('Roberto, 3 m'), 'o personagem mais perto já vem escolhido')
  conferir(await inimigo.getByRole('button', { name: /Garras/ }).isDisabled(), 'as garras não alcançam')
  await P.evaluate(() => window.mesaTeste.alterar((c) => { const t = (n) => c.tokens.find((t) => t.nome === n); t('Zumbi').y = t('Roberto').y - 70 }))
  await inimigo.getByText('ao lado').waitFor({ state: 'attached' })
  const antes = await pv('Roberto')
  await inimigo.getByRole('button', { name: /Garras/ }).click()
  await dano.getByText('Acertou').waitFor()
  conferir(/−5, surpreendido/.test(await dano.textContent()), 'a Defesa conta a surpresa')
  conferir((await B.getByText('Garras em Roberto').count()) > 0, 'a jogadora vê quem atacou quem')
  await foto(P, 'ini-4-inimigo')
  await dano.getByRole('button', { name: 'Tirar 6' }).click()
  await esperar(P, 'PV da ficha', (n) => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Roberto').pv.atual === n, antes - 6)
  conferir(true, 'o dano sai da ficha dela')
  await inimigo.getByRole('button', { name: /Arremesso/ }).click()
  await dano.getByText('Errou').waitFor()
  await dano.getByRole('button', { name: 'Dispensar este dano' }).click()
  await alvo.selectOption({ index: 1 })
  conferir((await alvo.locator('option:checked').textContent()).startsWith('Oliver'), 'dá para trocar o alvo')
  await inimigo.getByRole('button', { name: 'Fechar o painel' }).click()
  await P.getByRole('button', { name: 'Ver Zumbi', exact: true }).click()
  await inimigo.waitFor()
  conferir(true, 'tocar na figura da vez traz o cartão de volta')
  await inimigo.getByRole('button', { name: 'Terminar esta vez' }).click()
  await inimigo.getByText('Vez de Zumbi 2').waitFor()
  await inimigo.getByRole('button', { name: 'Terminar esta vez' }).click()
  await B.getByRole('region', { name: 'Sua vez' }).waitFor()
  conferir(!(await inimigo.count()) && !(await B.locator('.figura .surpresa').count()), 'na segunda rodada todos agem')
})

await parte('No celular do mestre', async () => {
  await P.evaluate(() => window.mesaTeste.passarVez(1))
  await inimigo.waitFor()
  await P.setViewportSize({ width: 360, height: 740 })
  await foto(P, 'ini-5-celular')
  const c = await inimigo.boundingBox()
  conferir(c.x >= 0 && c.x + c.width <= 360 && c.y > 370, 'o cartão cabe e deixa o mapa à vista')
})

conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
