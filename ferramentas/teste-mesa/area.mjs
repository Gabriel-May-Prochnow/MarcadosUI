// Dano em área, atrasar, preparar, bloqueio, esquiva e contra-ataque. Uma jogadora com conta e ficha e um só pelo link.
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
  // Treinado no que as três defesas especiais pedem.
  skills: { ...base.skills, fortitude: { ...base.skills.fortitude, training: 10 }, reflexos: { ...base.skills.reflexos, training: 5 }, luta: { ...base.skills.luta, training: 5 } },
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

await P.evaluate(() => {
  const s = window.mesaTeste
  s.alterar((c) => {
    const t = (n) => c.tokens.find((t) => t.nome === n)
    t('Oliver').pv = { atual: 20, max: 20 }
    t('Oliver').pvVisivel = true
    // Ao lado do Roberto, para as garras alcançarem.
    t('Zumbi').y = t('Roberto').y - 70
    c.iniciativa = { rodada: 1, vez: null, ordem: ['Roberto', 'Zumbi', 'Oliver', 'Zumbi 2'].map((n, i) => ({ id: t(n).id, valor: 20 - i })) }
  })
  s.passarVez(1)
})
const nomes = () => P.evaluate(() => { const c = window.mesaTeste.cena; return c.iniciativa.ordem.map((o) => c.tokens.find((t) => t.id === o.id).nome).join(' > ') })
const suaVez = (p) => p.getByRole('region', { name: 'Sua vez' })

await parte('Atrasar', async () => {
  await suaVez(B).waitFor()
  await suaVez(B).getByRole('button', { name: 'Esperar…' }).click()
  await foto(B, 'def-1-esperar')
  const [fim, espera] = [await suaVez(B).getByRole('button', { name: 'Terminar a minha vez' }).boundingBox(), await suaVez(B).getByRole('button', { name: 'Esperar…' }).boundingBox()]
  conferir(fim.width > 120 && espera.width > 80, 'os botões cabem lado a lado, abaixo das opções')
  const c = await suaVez(B).boundingBox()
  conferir(c.y > 200, `o cartão deixa o mapa à vista (começa em ${Math.round(c.y)})`)
  await suaVez(B).getByRole('button', { name: /Atrasar/ }).click()
  await inimigo.waitFor()
  await P.getByText('Roberto atrasou a vez').waitFor()
  conferir(!(await O.getByText('Roberto atrasou a vez').count()), 'o botão de agir é só dela e do mestre')
  await B.getByRole('button', { name: 'Jogar em seguida' }).click()
  await B.getByRole('button', { name: 'Jogar em seguida' }).waitFor({ state: 'detached' })
  conferir((await nomes()) === 'Zumbi > Roberto > Oliver > Zumbi 2' && (await vez()) === 'Zumbi', 'joga logo depois de quem é a vez')
})

await parte('Esquiva e bloqueio', async () => {
  await B.evaluate(() => window.mesaTeste.escolherDefesa(window.mesaTeste.personagens[0].id, 'esquiva'))
  const defesa = inimigo.getByLabel('Defesa')
  await P.waitForFunction(() => document.querySelector('[aria-label="Vez do inimigo"]')?.textContent.includes('Esquiva'))
  await esperar(P, 'a escolha dela', () => window.mesaTeste.cena.iniciativa.defesas?.[0]?.como === 'esquiva')
  conferir((await defesa.inputValue()) === 'esquiva', 'a defesa que ela combinou já vem marcada')
  await foto(P, 'def-2-inimigo')
  await inimigo.getByRole('button', { name: /Garras/ }).click()
  await dano.getByText(/\+\d+, esquiva/).waitFor()
  conferir(true, 'a esquiva soma na Defesa')
  conferir(!(await defesa.count()), 'só uma defesa por rodada')
  await dano.getByRole('button', { name: 'Dispensar este dano' }).click()
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.iniciativa.defesas = [])))
  await defesa.selectOption('bloqueio')
  await inimigo.getByRole('button', { name: /Garras/ }).click()
  await dano.getByText(/, bloqueio/).waitFor()
  conferir(/6 vira 0/.test(await dano.textContent()), 'o bloqueio desconta do dano')
  await foto(P, 'def-3-bloqueio')
  await dano.getByRole('button', { name: 'Dispensar este dano' }).click()
  await P.evaluate(() => window.mesaTeste.alterar((c) => { c.iniciativa.defesas = []; c.tokens.find((t) => t.nome === 'Zumbi').acoes[0].teste.bonus = -200 }))
  await inimigo.getByRole('button', { name: /Garras/ }).click()
  await dano.getByRole('button', { name: 'Contra-atacou' }).click()
  await dano.getByRole('button', { name: 'Contra-atacou' }).waitFor({ state: 'detached' })
  conferir(true, 'errou de perto: pode contra-atacar, e isso gasta a defesa')
  await dano.getByRole('button', { name: 'Dispensar este dano' }).click()
})

await parte('Preparar', async () => {
  await inimigo.getByRole('button', { name: 'Terminar esta vez' }).click()
  await suaVez(B).waitFor()
  conferir((await suaVez(B).getByLabel('Se me atacarem').inputValue()) === '', 'ela escolhe a defesa na vez dela')
  await suaVez(B).getByRole('button', { name: 'Esperar…' }).click()
  await suaVez(B).getByRole('button', { name: /Preparar/ }).click()
  await suaVez(O).waitFor()
  await suaVez(O).getByRole('button', { name: 'Terminar a minha vez' }).click()
  await inimigo.getByText('Vez de Zumbi 2').waitFor()
  await B.getByRole('button', { name: 'Agir agora' }).click()
  await esperar(P, 'a ação preparada', () => !window.mesaTeste.cena.iniciativa.esperando.length)
  conferir((await nomes()) === 'Zumbi > Oliver > Roberto > Zumbi 2' && (await vez()) === 'Zumbi 2', 'a reação não tira a vez de ninguém')
  await P.getByText('Roberto usa a ação preparada').waitFor()
  // Pelo mestre, com um inimigo.
  await inimigo.getByRole('button', { name: 'Esperar…' }).click()
  await inimigo.getByRole('button', { name: /Atrasar/ }).click()
  await P.getByText('Zumbi 2 atrasou a vez').waitFor()
  await P.locator('.preparo', { hasText: 'Zumbi 2 atrasou a vez' }).getByRole('button').click()
  conferir((await nomes()) === 'Zumbi > Zumbi 2 > Oliver > Roberto', 'o mestre também atrasa os inimigos')
})

await parte('Dano em área', async () => {
  await P.keyboard.press('o')
  const painel = P.getByRole('region', { name: 'Área de efeito' })
  await P.evaluate(() => window.mesaTeste.alterar((c) => { const t = c.tokens.find((t) => t.nome === 'Roberto'); c.efeitos.push({ id: 'fogo', tipo: 'circulo', cor: '#e06050', x: t.x, y: t.y, x2: t.x + 150, y2: t.y }) }))
  await painel.getByRole('button', { name: 'Dano: Círculo' }).click()
  const quem = await painel.locator('.opcao').allTextContents()
  conferir(quem.map((x) => x.trim()).sort().join() === 'Oliver,Roberto,Zumbi', `acha quem está dentro: ${quem.map((x) => x.trim())}`)
  await painel.getByLabel('Dano').fill('11')
  await painel.getByLabel('Tipo').selectOption('Fogo')
  await painel.getByLabel('DT').fill('15')
  await foto(P, 'def-4-area')
  await painel.getByRole('button', { name: 'Rolar para os 3' }).click()
  await painel.getByText('Dano: 11 de Fogo').waitFor()
  const linha = (nome) => painel.locator('li', { hasText: nome })
  await O.getByText(/Oliver (passou|falhou)/).waitFor()
  conferir(!(await O.getByText(/Zumbi (passou|falhou)/).count()), 'os jogadores só veem os testes dos personagens')
  for (const [nome, quer] of [['Roberto', 'passou'], ['Oliver', 'falhou']]) if (!(await linha(nome).getByRole('button').textContent()).includes(quer)) await linha(nome).getByRole('button').click()
  conferir((await linha('Roberto').textContent()).includes('−5') && (await linha('Oliver').textContent()).includes('−11'), 'metade para quem passou, inteiro para quem falhou')
  await foto(P, 'def-5-resultado')
  const antes = await pv('Roberto')
  await painel.getByRole('button', { name: 'Tirar os PV de todos' }).click()
  await esperar(P, 'PV da ficha', (n) => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Roberto').pv.atual === n, antes - 5)
  conferir((await pv('Oliver')) === 9 && !(await P.evaluate(() => window.mesaTeste.cena.efeitos.length)), 'os PV saem de todos e a área some')
  await P.keyboard.press('Escape')
})

await parte('No celular do mestre', async () => {
  await P.setViewportSize({ width: 360, height: 740 })
  await P.keyboard.press('o')
  await P.evaluate(() => window.mesaTeste.alterar((c) => { const t = c.tokens.find((t) => t.nome === 'Roberto'); c.efeitos.push({ id: 'gelo', tipo: 'cone', cor: '#60a0e0', x: t.x, y: t.y, x2: t.x + 150, y2: t.y }) }))
  await P.getByRole('button', { name: 'Dano: Cone' }).click()
  await foto(P, 'def-6-celular')
  conferir(await P.evaluate(() => document.documentElement.scrollWidth <= 360), 'cabe na largura')
})

conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
