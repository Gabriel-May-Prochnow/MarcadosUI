// Presença Perturbadora: o aviso ao mestre, o teste de cada jogador, a Sanidade (ou os PD) que sai da ficha,
// a animação de falha e o resultado na mesa e no Escudo. Duas jogadoras com conta e ficha.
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
const m = await abrirMestre(navegador, { erros, opcoes: pasta ? { deviceScaleFactor: 2 } : {} })
const P = m.pagina
const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
const agora = () => new Date().toISOString()

async function jogadora(nome, personagem, bonus, { pd = false, nex = 15, opcoes }) {
  const contexto = await navegador.newContext(opcoes)
  // A Bia joga com os dados 3D ligados.
  await contexto.addInitScript((ligado) => localStorage.getItem('ficha-op:dados3d') ?? localStorage.setItem('ficha-op:dados3d', JSON.stringify({ ligado })), !pd)
  const p = await contexto.newPage()
  vigiar(p, nome, erros)
  const uid = await entrarNaConta(p, `${nome.toLowerCase()}-${m.campanha}@teste.com`, nome)
  const id = `${nome}-${m.campanha}`
  const agente = structuredClone(base)
  Object.assign(agente, { id, nex })
  agente.info.name = personagem
  // O bônus deixa o resultado certo.
  agente.skills.vontade = { ...agente.skills.vontade, other: bonus }
  // A vestimenta da Bia segura 1 do dano mental.
  if (!pd) agente.inventory.items.push({ name: 'Vestimenta', mods: [{ name: 'Resistência Mental 1', kind: 'maldicao' }] })
  agente.optionalRules = { ...agente.optionalRules, determination: pd }
  agente.resources = { ...agente.resources, san: { current: 40, maxOverride: 40 }, pd: { current: 30, maxOverride: 30 } }
  await gravar(`agentes/${id}`, { json: JSON.stringify(agente), name: personagem, ownerName: nome, updatedAt: agora(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  p.setDefaultTimeout(8000)
  return { p, uid, id, nome }
}
const bia = await jogadora('Bia', 'Roberto', -90, { opcoes: { ...pw.devices['Pixel 7'] } })
const lia = await jogadora('Lia', 'Celeste', 90, { pd: true, opcoes: { viewport: { width: 1280, height: 800 } } })
await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [bia.uid, lia.uid], createdAt: agora() })
for (const j of [bia, lia]) {
  await j.p.goto(`${SITE}/#/mesa/${m.codigo}`)
  await j.p.getByLabel('Seu nome na mesa').fill(j.nome)
  await j.p.getByRole('button', { name: 'Entrar na mesa' }).click()
  await j.p.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })
}
P.setDefaultTimeout(8000)
const [B, L] = [bia.p, lia.p]
const pedir = P.getByRole('region', { name: 'Pedir teste de presença' })
const resultado = P.getByRole('region', { name: 'Resultado da presença' })
const teste = (p) => p.getByRole('region', { name: 'Teste de presença' })
const naFicha = async (j, chave) => JSON.parse((await ler(`agentes/${j.id}`)).json.stringValue).resources[chave].current
const foto = async (p, nome) => pasta && (await p.screenshot({ path: `${pasta}/${nome}.png` }))
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    for (const [p, n] of [[P, 'mestre'], [B, 'bia'], [L, 'lia']]) await foto(p, `falha-${n}`)
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 4).join(' ')}`)
  }
}
const ate = async (oque, fn) => {
  for (let i = 0; i < 40; i++) {
    if (await fn()) return conferir(true, oque)
    await P.waitForTimeout(200)
  }
  conferir(false, oque)
}
const criatura = (id, c, l, oculto = false) =>
  P.evaluate(async ([id, c, l, oculto]) => {
    const { AMEACAS } = await import('/src/lib/catalogo/ameacas.ts')
    await window.mesaTeste.adicionarAmeaca(AMEACAS.find((a) => a.id === id), 35 + 70 * c, 35 + 70 * l, { oculto })
  }, [id, c, l, oculto])

await P.keyboard.press('m')
await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
await esperar(P, 'o mapa chegou', () => window.mesaTeste.cena.mapa)
await P.keyboard.press('Escape')
await esperar(P, 'as fichas chegaram', () => window.mesaTeste.fichas.length === 2)

let dano = 0
let danoPd = 0 // a Lia usa Determinação: os dados dela são outros
await parte('O aviso ao revelar', async () => {
  await criatura('zumbi-de-sangue', 9, 5, true)
  await P.evaluate(async () => {
    const s = window.mesaTeste
    s.alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0 }))
    for (const [i, f] of [...s.fichas].entries()) await s.adicionarFicha(f, 35 + 70 * (8 + 2 * i), 35 + 70 * 8)
  })
  await P.waitForTimeout(400)
  conferir(!(await pedir.count()), 'criatura escondida não avisa')
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.tokens.find((t) => t.ameaca).oculto = false)))
  await pedir.waitFor()
  conferir((await pedir.getByLabel('DT de Vontade').inputValue()) === '15' && (await pedir.getByLabel(/^Dano mental(?! \(PD\))/).inputValue()) === '2d6', 'DT e dano da criatura')
  conferir((await pedir.getByText('Resistência mental 1').count()) === 1, 'o mestre vê a resistência mental antes de pedir')
  await criatura('aberracao-de-carne', 11, 5)
  await esperar(P, 'a segunda criatura', () => document.querySelector('[aria-label="Pedir teste de presença"]')?.textContent.includes('Aberração'))
  conferir((await pedir.getByLabel(/^Dano mental(?! \(PD\))/).inputValue()) === '3d6+1d6', 'com duas, vale a de VD mais alto e +1d6')
  await foto(P, 'presenca-1-pedir')
})

await parte('Os testes', async () => {
  await pedir.getByRole('button', { name: 'Pedir o teste' }).click()
  await resultado.waitFor()
  dano = await P.evaluate(() => window.mesaTeste.presencas[0].dano)
  conferir(dano >= 4 && dano <= 24, 'o dano rola uma vez')
  danoPd = await P.evaluate(() => window.mesaTeste.presencas[0].comPD?.dano ?? -1)
  conferir(danoPd >= 1 && danoPd <= 12, `e outro para quem usa PD (${danoPd})`)
  await teste(B).getByText('DT 15').waitFor()
  await teste(L).getByText('DT 15').waitFor()
  await foto(B, 'presenca-2-botao')
  // Não adianta testar pelo personagem da outra.
  await L.evaluate(() => { const s = window.mesaTeste; s.testarPresenca({ pedido: s.presencas[0].pedido, id: s.cena.tokens.find((t) => t.nome === 'Roberto').id }) })
  await teste(B).getByRole('button', { name: 'Rolar Vontade' }).dblclick()
  await teste(B).getByText('Rolando').waitFor()
  conferir((await naFicha(bia, 'san')) === 40, 'a Sanidade espera os dados pararem')
  await teste(B).getByText('Roberto falhou').waitFor({ timeout: 15_000 })
  await B.locator('.falha').waitFor({ state: 'attached', timeout: 6000 })
  conferir(true, 'a animação de falha aparece para quem falhou')
  await B.waitForTimeout(700)
  await foto(B, 'presenca-3-falhou')
  conferir(!(await L.locator('.falha').count()) && !(await L.evaluate(() => window.mesaTeste.ultimasRolagens.length)) && !/falhou/.test(await teste(L).textContent()), 'a outra jogadora não vê os dados nem o resultado')
  await ate(`quem falhou perde tudo (${dano}), menos o que a vestimenta segura, uma vez só`, async () => (await naFicha(bia, 'san')) === 41 - dano)
  conferir((await teste(B).textContent()).includes('A resistência mental segurou 1'), 'e a pessoa vê o que foi segurado')
  await B.locator('.falha').waitFor({ state: 'detached' })
  await teste(L).getByRole('button', { name: 'Rolar Vontade' }).click()
  await teste(L).getByText('Celeste passou').waitFor()
  await ate('quem passou perde metade, dos PD', async () => (await naFicha(lia, 'pd')) === 30 - Math.floor(danoPd / 2) && (await naFicha(lia, 'san')) === 40)
  conferir(!(await L.locator('.falha').count()), 'sem animação para quem passou')
})

await parte('O mestre', async () => {
  conferir(/Roberto.*falhou.*SAN/s.test(await resultado.textContent()) && /Celeste.*passou.*PD/s.test(await resultado.textContent()), 'vê os dois resultados na mesa')
  await foto(P, 'presenca-4-resultado')
  const E = await m.contexto.newPage()
  vigiar(E, 'escudo', erros)
  await E.goto(`${SITE}/#/campanha/${m.campanha}`)
  await E.locator('.presenca').nth(1).waitFor({ timeout: 15_000 })
  const texto = (await E.locator('.presenca').allTextContents()).join(' | ')
  conferir(texto.includes(`−${dano - 1} SAN (resistiu a 1)`) && texto.includes('passou') && texto.includes('contra DT 15'), `e no Escudo: ${texto}`)
  await E.locator('.grade-escudo').scrollIntoViewIfNeeded()
  await foto(E, 'presenca-5-escudo')
  await E.close()
  await P.bringToFront()
  await resultado.getByRole('button', { name: 'Devolver a Roberto' }).click()
  await ate('devolver traz a Sanidade de volta', async () => (await naFicha(bia, 'san')) === 40)
  await resultado.getByRole('button', { name: 'Pronto' }).click()
  conferir(!(await resultado.count()), 'Pronto fecha')
})

await parte('De novo, pelo cartão do token', async () => {
  await P.reload()
  await P.waitForFunction(() => window.mesaTeste?.mestre && document.querySelector('.barra.direita') && window.mesaTeste.fichas.length === 2)
  await esperar(B, 'a Bia voltou', () => window.mesaTeste.situacao === 'conectado', null, 40_000)
  await P.waitForTimeout(800)
  conferir(!(await pedir.count()), 'recarregar não pergunta de novo')
  await gravar(`agentes/${lia.id}`, Object.fromEntries(Object.entries(await ler(`agentes/${lia.id}`)).map(([k, v]) => [k, k === 'json' ? JSON.stringify({ ...JSON.parse(v.stringValue), nex: 50 }) : k === 'version' ? 9 : Object.values(v)[0]])))
  await P.evaluate(() => { const s = window.mesaTeste; s.prepararPresenca([s.cena.tokens.find((t) => t.ameaca).id]) })
  await pedir.getByText('Imune, NEX 50%').waitFor()
  await P.setViewportSize({ width: 360, height: 740 })
  const c = await pedir.boundingBox()
  conferir(c.x >= 0 && c.x + c.width <= 360, 'o cartão cabe no celular do mestre')
  await foto(P, 'presenca-6-celular')
  await pedir.getByRole('button', { name: 'Pedir o teste' }).click()
  await teste(B).getByRole('button', { name: 'Rolar Vontade' }).waitFor()
  conferir(!(await teste(L).getByRole('button', { name: 'Rolar Vontade' }).count()), 'quem é imune não testa')
  await resultado.getByRole('button', { name: 'Rolar por Roberto' }).click()
  await teste(B).getByRole('button', { name: 'Rolar Vontade' }).waitFor({ state: 'detached' })
  await ate('o mestre pode rolar por quem falta', async () => (await naFicha(bia, 'san')) < 40)
})

await parte('Criatura do mestre', async () => {
  await P.setViewportSize({ width: 1280, height: 800 })
  await P.evaluate(async () => {
    const s = window.mesaTeste
    s.presencaAPedir = null
    const { criaturaNova } = await import('/src/lib/mesa/ameacas.ts')
    const c = criaturaNova('#884422')
    c.nome = 'Devorador de Ecos'
    c.criatura.presenca = { dt: 27, dano: '3d8', nexImune: 99 }
    await s.usarModelo(await s.salvarCriatura(c), 455, 385)
  })
  await pedir.getByText('Devorador de Ecos').first().waitFor()
  conferir((await pedir.getByLabel('DT de Vontade').inputValue()) === '27' && (await pedir.getByLabel(/^Dano mental(?! \(PD\))/).inputValue()) === '3d8', 'avisa com a DT e o dano que o mestre escreveu')
  await pedir.getByRole('button', { name: 'Pedir o teste' }).click()
  await teste(B).getByText('DT 27').waitFor()
  conferir(!(await B.evaluate(() => JSON.stringify(window.mesaTeste.cena))).includes('nexImune'), 'os números da criatura não vão para os jogadores')
  const antes = await naFicha(bia, 'san')
  await teste(B).getByRole('button', { name: 'Rolar Vontade' }).last().click()
  await ate('e a perda sai da ficha', async () => (await naFicha(bia, 'san')) < antes)
})

conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
