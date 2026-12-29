// Dados a mais ou a menos no ataque pela situação (flanco, tiro em quem luta de perto, condições) e o que Sangrando e
// Em chamas fazem no começo da vez. Uma jogadora com conta e ficha e um só pelo link.
import { readFileSync } from 'node:fs'
import { abrirJogador, abrirMestre, entrarNaConta, esperar, gravar, ler, mapaDeTeste, playwright, SITE, vigiar } from './apoio.mjs'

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
await contexto.addInitScript(() => ((window.vibrou = []), (navigator.vibrate = (v) => window.vibrou.push(v))))
const B = await contexto.newPage()
vigiar(B, 'Bia', erros)
const uid = await entrarNaConta(B, `bia-${m.campanha}@teste.com`, 'Bia')
const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
const ficha = `ficha-${m.campanha}`
const ataque = (id, name, range, skill, damage, attackBonus, damageType) => ({ id, name, range, skill, damage, attackBonus, damageType, itemId: null })
const ritual = (name, element, range, resistance, normal, cost = null) => ({ id: name, name, element, range, resistance, cost, circle: 1, target: '1 ser', forms: { normal, ...(cost ? { discente: '15', verdadeiro: '20' } : {}) }, extraCost: cost ? { discente: 2, verdadeiro: 5 } : {} })
// Os bônus deixam o resultado certo: o fuzil sempre acerta, a pistola sempre erra.
const agente = {
  ...base,
  id: ficha,
  info: { ...base.info, name: 'Roberto', class: 'Combatente' },
  resources: { ...base.resources, pe: { current: 12 } },
  rituals: { dt: 20, list: [ritual('Eletrocussão', 'Energia', 'Curto', 'Fortitude parcial', '20'), ritual('Sem dano', 'Conhecimento', 'Curto', 'Vontade anula', ''), ritual('Escudo mental', 'Conhecimento', 'Toque', 'Vontade anula', '10', 5)] },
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
  for (const [nome, c, l] of [['Oliver', 11, 8], ['Zumbi', 10, 8], ['Zumbi 2', 8, 8]]) await s.adicionarToken({ nome }, ...em(c, l))
  s.alterar((c) => {
    const t = (nome) => c.tokens.find((t) => t.nome === nome)
    Object.assign(t('Oliver'), { dono: 'Oliver', pv: { atual: 30, max: 30 }, defesa: 10 })
    for (const n of ['Zumbi', 'Zumbi 2'])
      Object.assign(t(n), { pv: { atual: 45, max: 45 }, defesa: 17, acoes: [{ id: 'g', nome: 'Garras', teste: { dados: 3, bonus: 200 }, dano: '6', alcance: 'toque', tipoDano: 'corte' }] })
    c.iniciativa = { rodada: 1, vez: t('Oliver').id, ordem: [c.tokens.find((t) => t.fichaId), t('Zumbi'), t('Zumbi 2'), t('Oliver')].map((t, i) => ({ id: t.id, valor: 20 - i })) }
  })
})

const inimigo = P.getByRole('region', { name: 'Vez do inimigo' })
const comeco = P.getByRole('status', { name: 'Começo da vez' })
const mudar = (nome, o) => P.evaluate(([nome, o]) => window.mesaTeste.alterar((c) => Object.assign(c.tokens.find((t) => t.nome === nome), o)), [nome, o])
const token = (nome) => P.evaluate((nome) => window.mesaTeste.cena.tokens.find((t) => t.nome === nome), nome)
const passar = () => P.evaluate(() => window.mesaTeste.passarVez(1))
/** Quantos d20 caíram no último ataque com este nome, na tela do mestre. */
async function d20(nome, fazer) {
  await P.evaluate(() => (window.mesaTeste.rolagens = []))
  await fazer()
  await esperar(P, `a rolagem de ${nome}`, () => window.mesaTeste.rolagens.some((r) => r.dados?.some((d) => d.sides === 20)))
  return P.evaluate(() => window.mesaTeste.rolagens.find((r) => r.dados?.some((d) => d.sides === 20)).dados.filter((d) => d.sides === 20).length)
}

await parte('Dados do ataque do jogador', async () => {
  await passar()
  await barra().waitFor()
  await tocar(B, 'Zumbi')
  await barra().getByText('Alvo: Zumbi').waitFor()
  const flanco = barra().getByRole('button', { name: 'Flanqueando +1 dado' })
  await flanco.waitFor()
  conferir((await flanco.getAttribute('aria-pressed')) === 'true', 'com o Oliver do outro lado, já conta o flanco')
  conferir((await barra().getByRole('button', { name: /^Faca/ }).textContent()).includes('+1 dado') && (await barra().getByRole('button', { name: /^Fuzil/ }).textContent()).includes('−1 dado'), 'de perto ganha um dado; de longe perde um')
  await foto(B, 'situacao-1-jogador')
  const com = await d20('Faca', () => barra().getByRole('button', { name: /^Faca/ }).click())
  await flanco.click()
  conferir(!(await barra().getByRole('button', { name: /^Faca/ }).textContent()).includes('dado'), 'tocar no motivo desliga')
  await B.waitForTimeout(1200)
  const sem = await d20('Faca', () => barra().getByRole('button', { name: /^Faca/ }).click())
  conferir(com === sem + 1, `rola um dado a mais (${com} e ${sem})`)
  await mudar('Oliver', { condicoes: ['inconsciente'] })
  await flanco.waitFor({ state: 'detached' })
  conferir(true, 'aliado inconsciente não flanqueia')
  await mudar('Oliver', { condicoes: [] })
})

await parte('Dados do ataque do inimigo', async () => {
  await P.evaluate(() => window.mesaTeste.juntarInimigos(false))
  await mudar('Zumbi', { condicoes: ['ofuscado'] })
  await passar()
  await inimigo.getByRole('button', { name: 'Flanqueando +1 dado' }).waitFor()
  const cego = inimigo.getByRole('button', { name: 'Ofuscado −1 dado' })
  await cego.waitFor()
  await inimigo.getByRole('combobox').first().selectOption({ label: await inimigo.getByRole('combobox').first().locator('option', { hasText: 'Roberto' }).textContent() })
  await cego.click()
  await foto(P, 'situacao-2-mestre')
  conferir((await d20('Garras', () => inimigo.getByRole('button', { name: /^Garras/ }).click())) === 4, 'sem o ofuscado, 3 dados viram 4 com o flanco')
})

await parte('Começo da vez', async () => {
  await mudar('Zumbi 2', { condicoes: ['em-chamas'], pv: { atual: 45, max: 45 } })
  await mudar('Oliver', { condicoes: ['sangrando', 'em-chamas'], pv: { atual: 30, max: 30 } })
  await passar()
  await comeco.getByText('Zumbi 2: em chamas').waitFor()
  await passar()
  await comeco.getByText('Oliver: sangrando').waitFor()
  conferir((await comeco.locator('label').count()) === 3, 'o que não foi confirmado continua na lista')
  const comecos = await P.evaluate(() => window.mesaTeste.comecos)
  await foto(P, 'situacao-3-comeco')
  await O.getByText('Dano de fogo').first().waitFor()
  conferir(!(await O.getByText('Zumbi 2: em chamas').count()), 'os jogadores só veem o dos personagens')
  await comeco.getByRole('button', { name: 'Aplicar' }).click()
  const perde = (id) => comecos.filter((l) => l.token === id).reduce((s, l) => s + l.dano, 0)
  const [z, o] = [await token('Zumbi 2'), await token('Oliver')]
  await esperar(P, 'os PV mudaram', ([z, o]) => { const pv = (id) => window.mesaTeste.cena.tokens.find((t) => t.id === id).pv.atual; return pv(z[0]) === z[1] && pv(o[0]) === o[1] }, [[z.id, 45 - perde(z.id)], [o.id, 30 - perde(o.id)]])
  await P.waitForTimeout(300)
  const passou = comecos.find((l) => l.condicao === 'sangrando').teste.passou
  conferir((await token('Oliver')).condicoes.includes('sangrando') === !passou, `quem ${passou ? 'passou para' : 'falhou continua'} de sangrar`)
  await P.evaluate(() => { window.mesaTeste.passarVez(-1); window.mesaTeste.passarVez(1) })
  await P.waitForTimeout(400)
  conferir(!(await comeco.count()), 'voltar e passar de novo não repete')
})

conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
