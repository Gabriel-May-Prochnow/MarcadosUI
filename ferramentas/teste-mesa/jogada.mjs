// Na vez, sem abrir a ficha: Ataque Especial e rituais pela barra, com o PE gasto na conta; o teste de
// resistência do ritual no cartão do mestre; "Você é o próximo", com vibração. Uma jogadora com conta e um só pelo link.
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
  for (const [nome, c, l] of [['Oliver', 11, 8], ['Zumbi', 9, 5], ['Capanga', 11, 5], ['Oculto', 13, 5]]) await s.adicionarToken({ nome }, ...em(c, l))
  s.alterar((c) => {
    const t = (nome) => c.tokens.find((t) => t.nome === nome)
    t('Oliver').dono = 'Oliver'
    Object.assign(t('Zumbi'), { pv: { atual: 45, max: 45 }, defesa: 17, ameaca: 'zumbi-de-sangue', tamanho: 1 })
    t('Oculto').oculto = true
    Object.assign(t('Capanga'), { pv: { atual: 30, max: 30 }, defesa: 500 })
    c.iniciativa = { rodada: 1, vez: t('Zumbi').id, ordem: [t('Zumbi'), t('Oculto'), c.tokens.find((t) => t.fichaId), t('Oliver')].map((t, i) => ({ id: t.id, valor: 20 - i })) }
  })
})

const pe = async () => JSON.parse((await ler(`agentes/${ficha}`)).json.stringValue ?? '{}').resources.pe.current
const gastou = (quanto) => esperarPe(quanto)
async function esperarPe(quanto) {
  for (let i = 0; i < 40; i++) {
    if ((await pe()) === quanto) return true
    await B.waitForTimeout(150)
  }
  return false
}
const passar = () => P.evaluate(() => window.mesaTeste.passarVez(1))
const semCobrir = async () => {
  const [a, b] = [await B.locator('.avisos .aviso').last().boundingBox(), await barra().boundingBox()]
  return a.y + a.height <= b.y
}

await parte('Você é o próximo', async () => {
  await B.getByText('Você é o próximo').waitFor()
  conferir((await B.evaluate(() => window.vibrou.join())) === '60', 'vibra uma vez, curto')
  conferir(!(await O.getByText('Você é o próximo').count()), 'só para quem é o próximo')
  await foto(B, 'jogada-1-proximo')
  await passar()
  await B.waitForTimeout(400)
  conferir((await B.getByText('Você é o próximo').count()) === 1 && (await B.evaluate(() => window.vibrou.length)) === 1, 'a vez de quem está escondido não muda nada')
  await passar()
  await barra().waitFor()
  conferir(!(await B.getByText('Você é o próximo').count()) && (await B.evaluate(() => window.vibrou.at(-1).join())) === '120,80,120', 'na vez dela, o aviso sai e vibra mais')
  await O.getByText('Você é o próximo').waitFor()
})

await parte('Ataque Especial', async () => {
  await tocar(B, 'Zumbi')
  await barra().getByText('Alvo: Zumbi').waitFor()
  await foto(B, 'jogada-2-barra')
  await barra().getByRole('button', { name: 'Ataque Especial em Fuzil' }).click()
  await foto(B, 'jogada-3-especial')
  await barra().getByRole('button', { name: /^Rolar Fuzil gastando 2 PE/ }).click()
  await dano.getByText('Acertou').waitFor()
  await B.locator('.avisos .aviso').getByText('ficou com 10').waitFor()
  await foto(B, 'jogada-4-aviso')
  conferir(await semCobrir(), 'o aviso de PE não cobre a barra')
  conferir(await gastou(10), 'o PE saiu da ficha na conta')
  await B.getByRole('button', { name: 'Desfazer' }).click()
  conferir(await gastou(12), 'Desfazer devolve')
  await dano.getByRole('button', { name: 'Dispensar' }).click()
})

await parte('Ritual com resistência', async () => {
  await barra().getByRole('button', { name: 'Rituais' }).click()
  conferir((await barra().locator('.rituais .nome strong').allTextContents()).join() === 'Eletrocussão,Escudo mental,Sem dano', 'os rituais da ficha')
  conferir((await barra().getByText('Alvo fora do alcance').count()) === 1, 'avisa o que não chega no alvo')
  await foto(B, 'jogada-5-rituais')
  conferir((await barra().getByRole('button', { name: /, forma / }).count()) === 0, 'as formas só abrem ao tocar no ritual')
  await barra().getByRole('button', { name: /^Eletrocussão/ }).click()
  await barra().getByRole('button', { name: /^Usar Eletrocussão/ }).click()
  await dano.getByText('Fortitude contra DT 20').waitFor()
  conferir(await gastou(11), 'gastou 1 PE')
  const teste = dano.getByRole('button', { name: /passou|falhou/ })
  if (/passou/.test(await teste.textContent())) await teste.click()
  await dano.getByRole('button', { name: 'Tirar 20' }).waitFor()
  await foto(P, 'jogada-6-falhou')
  await teste.click()
  await dano.getByRole('button', { name: 'Tirar 10' }).waitFor()
  await foto(P, 'jogada-7-passou')
  conferir(!/DT 20|passou/.test(await B.locator('body').innerText()), 'a jogadora não vê o teste do inimigo')
  await dano.getByRole('button', { name: 'Tirar 10' }).click()
  conferir((await pv('Zumbi')) === 35, 'quem passa leva metade')
  await barra().getByRole('button', { name: /Fuzil/ }).first().waitFor()
})

await parte('Ficha ao lado do mapa', async () => {
  await barra().getByRole('button', { name: 'Ficha' }).click()
  await B.getByRole('complementary', { name: 'Ficha' }).getByRole('button', { name: 'Rolar Fuzil' }).waitFor()
  await B.getByRole('button', { name: 'Fechar a ficha' }).click()
  await barra().getByRole('button', { name: 'Ataque Especial em Fuzil' }).waitFor()
  await barra().getByRole('button', { name: /^Pistola/ }).click()
  await dano.getByText('Errou').waitFor()
  conferir((await pe()) === 11, 'abrir e fechar a ficha não muda nada, e a barra continua atacando')
})

await parte('PE que falta', async () => {
  await gravar(`agentes/${ficha}`, { json: JSON.stringify({ ...agente, resources: { ...agente.resources, pe: { current: 1 } } }), name: 'Roberto', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  await B.waitForTimeout(1500)
  await barra().getByRole('button', { name: 'Rituais' }).click()
  await barra().getByText('Você tem 1 PE').waitFor()
  await barra().getByRole('button', { name: /^Escudo mental/ }).click()
  await barra().getByRole('button', { name: 'Usar Escudo mental, forma Normal' }).click()
  await B.getByRole('button', { name: 'Cancelar' }).click()
  conferir((await pe()) === 1, 'sem PE bastante pergunta antes, e desistir não gasta')
})

await parte('Conjuração complexa pela barra', async () => {
  const complexo = { ...agente, optionalRules: { complexCasting: true }, skills: { ...agente.skills, ocultismo: { training: 5, other: 200 } } }
  await gravar(`agentes/${ficha}`, { json: JSON.stringify(complexo), name: 'Roberto', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  await B.waitForTimeout(1500)
  const rituais = barra().getByRole('button', { name: 'Rituais' })
  if (!(await barra().locator('.rituais').count())) await rituais.click()
  await barra().getByRole('button', { name: /^Eletrocussão/ }).click()
  await barra().getByRole('button', { name: /^Começar a conjurar/ }).click()
  const janela = B.locator('dialog[open]')
  await janela.getByRole('button', { name: 'Próxima etapa' }).click()
  await foto(B, 'jogada-8-complexa')
  await B.waitForTimeout(1800)
  conferir(JSON.parse((await ler(`agentes/${ficha}`)).json.stringValue).conditions.active.includes('desprevenido'), 'conjurando, fica desprevenida na conta')
  await janela.getByRole('button', { name: 'Próxima etapa' }).click()
  await janela.getByRole('button', { name: /^Invocar/ }).click()
  await dano.getByText('Fortitude contra DT 20').waitFor()
  conferir(!(await janela.count()), 'passou no Ocultismo: o ritual chega ao mestre')
})

await parte('Só pelo link', async () => {
  await passar()
  await barra(O).waitFor()
  conferir(!(await barra(O).getByRole('button', { name: /Rituais|Especial/ }).count()), 'sem a conta, a barra continua simples')
})

conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
