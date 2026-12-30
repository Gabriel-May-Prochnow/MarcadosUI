// Vida temporária da ficha na mesa: o token mostra, o dano do mestre e do jogador gasta, e tudo volta para a ficha e o Escudo.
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
  resources: { ...base.resources, pv: { current: 40, maxOverride: 80 }, pe: { current: 10, maxOverride: 30 } },
  scene: { tempPv: [{ source: 'Tela de Ruído', amount: 30, physical: true }], tempPe: 2, lastingPe: 7 },
  attacks: [ataque('fz', 'Fuzil', 'Longo', 'pontaria', '21', 60, 'Balístico'), ataque('ps', 'Pistola', 'Médio', 'pontaria', '10', -60, 'Balístico'), ataque('fc', 'Faca', '-', 'luta', '1d4+2', 0, 'Corte')],
}
await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [uid], createdAt: new Date().toISOString() })
await gravar(`agentes/${ficha}`, { json: JSON.stringify(agente), name: 'Roberto', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
await B.goto(`${SITE}/#/mesa/${m.codigo}`)
await B.getByLabel('Seu nome na mesa').fill('Bia')
await B.getByRole('button', { name: 'Entrar na mesa' }).click()
await B.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })
for (const p of [P, B]) p.setDefaultTimeout(6000)

const foto = async (p, nome) => pasta && (await p.waitForTimeout(300), await p.screenshot({ path: `${pasta}/${nome}.png` }))
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    for (const [p, n] of [[P, 'mestre'], [B, 'bia']]) if (pasta) await p.screenshot({ path: `${pasta}/falha-${n}.png` })
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 4).join(' ')}`)
  }
}

const daConta = async () => {
  const a = JSON.parse((await ler(`agentes/${ficha}`)).json.stringValue)
  return [a.resources.pv.current, (a.scene?.tempPv ?? []).reduce((t, v) => t + v.amount, 0)]
}
const noToken = (p) => p.evaluate(() => { const t = window.mesaTeste.cena.tokens.find((t) => t.nome === 'Roberto'); return [t?.pv?.atual, t?.temporarios] })
async function chega(oque, pv, temporaria) {
  let visto
  for (let i = 0; i < 40; i++) {
    visto = [await daConta(), await noToken(P), await noToken(B)]
    if (visto.every((v) => v[0] === pv && v[1] === temporaria)) return conferir(true, oque)
    await P.waitForTimeout(150)
  }
  conferir(false, `${oque}: ${JSON.stringify(visto)}`)
}

async function pontos(oque, certo) {
  let visto
  for (let i = 0; i < 40; i++) {
    const { resources, scene } = JSON.parse((await ler(`agentes/${ficha}`)).json.stringValue)
    visto = [resources.pe.current, scene.tempPe, scene.lastingPe].join()
    if (visto === certo) return conferir(true, oque)
    await P.waitForTimeout(150)
  }
  conferir(false, `${oque}: ${visto}`)
}

await P.keyboard.press('m')
await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
await esperar(P, 'o mapa chegou', () => window.mesaTeste.cena.mapa)
await P.keyboard.press('Escape')
await esperar(P, 'a ficha chegou ao mestre', () => window.mesaTeste.fichas.length === 1)
await P.evaluate(async () => {
  const s = window.mesaTeste
  await s.adicionarFicha(s.fichas[0], 300, 300)
  await s.adicionarToken({ nome: 'Zumbi' }, 440, 300)
  s.alterar((c) => c.tokens.forEach((t) => (t.pvVisivel = true)))
  s.mostrarPv = true
})
await parte('Na mesa', async () => {
  await chega('o token mostra a vida temporária da ficha', 40, 30)
  const somar = (n, fisico) => P.evaluate(([n, fisico]) => { const s = window.mesaTeste; return s.somarPv([s.cena.tokens.find((t) => t.nome === 'Roberto').id], n, fisico === null ? undefined : () => fisico) }, [n, fisico])
  await somar(-12, null)
  await chega('o dano do mestre gasta a temporária, na ficha também', 40, 18)
  await somar(-10, 4)
  await chega('só a parte física sai da Tela de Ruído', 34, 14)
  await somar(3, null)
  await chega('cura vai para a Vida', 37, 14)
  await B.evaluate(() => { const s = window.mesaTeste; const t = s.cena.tokens.find((t) => t.nome === 'Roberto'); s.mudarPv(t, 35, 0) })
  await chega('o jogador também gasta', 35, 0)
  await P.evaluate(() => { const s = window.mesaTeste; return s.mudarTemporarios(s.cena.tokens.find((t) => t.nome === 'Roberto').id, 9) })
  await chega('o mestre escreve o total', 35, 9)
  await foto(P, 'vida-mesa')
  await P.evaluate(() => { const s = window.mesaTeste; return s.somarRecurso([s.cena.tokens.find((t) => t.nome === 'Roberto').id], 'pe', -3) })
  await pontos('o PE que o mestre tira sai dos temporários', '10,0,6')
})
await parte('No Escudo', async () => {
  const E = await m.contexto.newPage()
  vigiar(E, 'escudo', erros)
  E.setDefaultTimeout(8000)
  await E.goto(`${SITE}/#/campanha/${m.campanha}`)
  await E.getByText('+9', { exact: true }).waitFor()
  await E.getByRole('button', { name: 'PV −5 em Roberto' }).click()
  await chega('o dano do Escudo gasta a temporária', 35, 4)
  await foto(E, 'vida-escudo')
  await E.getByRole('button', { name: 'PE −5 em Roberto' }).click()
  await pontos('no Escudo também', '10,0,1')
  await E.getByText('+1', { exact: true }).first().waitFor()
})
await navegador.close()
const todas = [...falhas, ...erros]
console.log(todas.length ? `FALHOU\n${todas.join('\n')}` : 'Tudo certo')
process.exit(todas.length ? 1 : 0)
