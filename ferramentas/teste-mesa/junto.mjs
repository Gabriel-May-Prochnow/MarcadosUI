// Onde as novidades de 29/12/2026 se cruzam: poder de trilha e ritual com desconto pela barra da vez, a ficha gravada
// por pausa enquanto o mestre mexe na Vida ou a página fecha, o teste de perícia com os bônus automáticos e quem foi
// tirado da mesa. No site montado, com `servir.mjs`, confere também se o navegador barrou alguma coisa.
import { readFileSync } from 'node:fs'
import { abrirMestre, entrarNaConta, esperar, gravar, ler, mapaDeTeste, playwright, SITE, vigiar } from './apoio.mjs'

const pasta = process.argv[2]
const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const barrados = []
const m = await abrirMestre(navegador, { erros })
const contexto = await navegador.newContext({ ...pw.devices['Pixel 7'] })
await contexto.addInitScript(() => location.protocol !== 'about:' && localStorage.setItem('ficha-op:dados3d', '{"ligado":false}'))
for (const c of [m.contexto, contexto]) {
  await c.exposeFunction('contarBarrado', (x) => barrados.push(x))
  await c.addInitScript(() => addEventListener('securitypolicyviolation', (e) => window.contarBarrado(`${e.effectiveDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}:${e.columnNumber}`)))
}
const P = m.pagina
await P.reload()
await P.waitForFunction(() => window.mesaTeste?.mestre && document.querySelector('.barra.direita'))
const B = await contexto.newPage()
vigiar(B, 'Bia', erros)
const uid = await entrarNaConta(B, `bia-${m.campanha}@teste.com`, 'Bia')
const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
const ficha = `ficha-${m.campanha}`
const poder = (title, mais = {}) => ({ id: title, title, description: '', ...mais })
const agente = {
  ...base,
  id: ficha,
  nex: 65,
  info: { ...base.info, name: 'Bianca', class: 'Especialista', classCalc: 'Especialista' },
  resources: { ...base.resources, pv: { current: 40, maxOverride: 60 }, pe: { current: 12 } },
  skills: { crime: { training: 5 } },
  abilities: [poder('Ataque Furtivo'), poder('Gatuno', { automatic: true }), poder('Especialista em Elemento (Energia)', { automatic: true }), poder('Mestre em Elemento (Energia)', { automatic: true })],
  rituals: { dt: 20, list: [{ id: 'el', name: 'Eletrocussão', element: 'Energia', range: 'Curto', resistance: 'Fortitude parcial', cost: 3, circle: 2, target: '1 ser', forms: { normal: '20' }, extraCost: {} }] },
  attacks: [{ id: 'fc', name: 'Faca', range: 'Curto', skill: 'luta', damage: '4', attackBonus: 60, damageType: 'Corte', itemId: null }],
}
await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [uid], createdAt: new Date().toISOString() })
await gravar(`agentes/${ficha}`, { json: JSON.stringify(agente), name: 'Bianca', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
const entrar = async () => {
  await B.goto(`${SITE}/#/mesa/${m.codigo}`)
  await B.getByLabel('Seu nome na mesa').fill('Bia')
  await B.getByRole('button', { name: 'Entrar na mesa' }).click()
  await B.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })
}
await entrar()
for (const p of [P, B]) p.setDefaultTimeout(6000)

const barra = B.getByRole('region', { name: 'Sua vez' })
const dano = P.locator('.dano')
const naConta = async () => JSON.parse((await ler(`agentes/${ficha}`)).json.stringValue).resources
async function chegou(pv, pe) {
  let r
  for (let i = 0; i < 40; i++) {
    r = await naConta()
    if (r.pv.current === pv && r.pe.current === pe) return true
    await new Promise((ok) => setTimeout(ok, 150))
  }
  console.log(`  na conta: Vida ${r.pv.current}, PE ${r.pe.current}; esperado ${pv} e ${pe}`)
  return false
}
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    for (const [p, n] of [[P, 'mestre'], [B, 'bia']]) if (pasta) await p.screenshot({ path: `${pasta}/falha-${n}.png` })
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
  s.alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0 }))
  await s.adicionarFicha(s.fichas[0], 665, 595)
  await s.adicionarToken({ nome: 'Zumbi' }, 665, 455)
  s.alterar((c) => {
    const [bia, zumbi] = c.tokens
    Object.assign(zumbi, { pv: { atual: 90, max: 90 }, defesa: 17 })
    c.iniciativa = { rodada: 1, vez: bia.id, ordem: [bia, zumbi].map((t, i) => ({ id: t.id, valor: 20 - i })) }
  })
})
const mestreTira = (quanto) => P.evaluate((n) => { const s = window.mesaTeste; const t = s.cena.tokens.find((t) => t.fichaId); return s.mudarPv(t.id, t.pv.atual - n) }, quanto)

await parte('Ataque Furtivo pela barra', async () => {
  await barra.waitFor()
  await barra.getByRole('button', { name: /Ataque Furtivo.* em Faca/ }).click()
  await barra.getByRole('group', { name: 'Ataque Furtivo' }).getByRole('button', { pressed: true }).waitFor()
  if (pasta) await B.screenshot({ path: `${pasta}/furtivo.png` })
  conferir(!(await barra.getByRole('button', { name: 'Terminar a minha vez' }).count()), 'nada cobre o botão de rolar')
  await barra.getByRole('button', { name: /^Rolar Faca gastando/ }).click()
  await dano.waitFor()
  await barra.getByRole('button', { name: /Ataque Furtivo.* em Faca/ }).waitFor()
  conferir(true, 'a barra volta aos ataques depois de rolar')
  const errei = B.getByRole('button', { name: /^Errei: devolver/ })
  const custo = Number((await errei.textContent()).match(/\d+/)[0])
  conferir(await chegou(40, 12 - custo), 'o PE saiu da ficha')
  await errei.click()
  conferir(await chegou(40, 12), '"Errei" devolve o PE')
  await dano.getByRole('button', { name: 'Dispensar' }).click()
})

await parte('Ritual com os poderes somados', async () => {
  const ponto = await B.evaluate(() => {
    const t = window.mesaTeste.cena.tokens.find((t) => t.nome === 'Zumbi')
    const m = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    return [t.x * m.a + m.e, t.y * m.d + m.f]
  })
  await B.touchscreen.tap(...ponto)
  await barra.getByText('Alvo: Zumbi').waitFor()
  await barra.getByRole('button', { name: 'Rituais' }).click()
  await barra.getByRole('button', { name: /^Eletrocussão/ }).click()
  await barra.getByRole('button', { name: /^Usar Eletrocussão, forma Normal: 2 PE/ }).click()
  const cartao = P.locator('.perigo')
  await cartao.getByText('Fortitude contra DT 22').waitFor()
  conferir(true, 'custa 1 PE a menos e chega ao mestre com +2 na DT')
  // Antes de a pausa acabar, o mestre tira Vida.
  await mestreTira(7)
  conferir(await chegou(33, 10), 'a Vida que o mestre tirou e o PE que ela gastou ficam os dois')
  await cartao.getByRole('button', { name: 'Dispensar este perigo' }).click()
})

await parte('A página fecha logo depois de gastar', async () => {
  await barra.getByRole('button', { name: 'Rituais' }).click()
  await barra.getByRole('button', { name: /^Eletrocussão/ }).click()
  await barra.getByRole('button', { name: /^Usar Eletrocussão, forma Normal/ }).click()
  await B.locator('.avisos .aviso').getByText('ficou com 8').waitFor()
  await B.goto('about:blank')
  await entrar()
  conferir(await chegou(33, 8), 'o gasto não se perde')
})

await parte('Teste de perícia com o bônus automático', async () => {
  const bonus = await P.evaluate(() => window.mesaTeste.fichas[0].pericias.crime.bonus)
  conferir(bonus === 10, `Crime do mestre leva Gatuno: +${bonus}`)
  await P.evaluate(() => { const s = window.mesaTeste; s.jogo.pedirTeste({ motivo: 'Abrir a porta', pericia: 'crime', dt: 15, verDt: false, ajuste: 0, sucessos: null, fichas: [s.fichas[0].id] }) })
  await B.getByText('Abrir a porta').first().waitFor()
  await B.getByRole('button', { name: /^Rolar/ }).first().click()
  await esperar(P, 'o teste foi rolado', () => window.mesaTeste.jogo.testes[0]?.jogadas.length === 1)
  conferir(!/DT 15/.test(await B.locator('body').innerText()), 'a DT escondida não aparece para a jogadora')
})

await parte('Tirada da mesa', async () => {
  await P.evaluate(() => window.mesaTeste.tirarDaMesa('Bia'))
  await esperar(B, 'saiu', () => window.mesaTeste.situacao === 'tirado')
  await P.evaluate(() => window.mesaTeste.jogo.mudarContadores([{ tipo: 'partes', id: 'c1', nome: 'Segredo', visivel: true, total: 4, cheias: 0 }]))
  await B.waitForTimeout(400)
  conferir(!(await B.getByText('Segredo').count()) && !(await B.evaluate(() => JSON.stringify(window.mesaTeste.jogo ?? '').includes('Segredo'))), 'quem foi tirado não recebe mais nada')
})

// O Zod pergunta uma vez se pode montar código e, barrado, segue sem isso.
const outros = barrados.filter((b) => !b.startsWith('script-src eval'))
conferir(!outros.length, `o navegador não barrou nada do site ${outros.join(' | ')}`)
conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
