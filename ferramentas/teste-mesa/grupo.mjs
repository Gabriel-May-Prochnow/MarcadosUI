// Inimigos iguais agindo juntos, ataques ×2 com um só "Tirar", crítico e tipo do dano, e quem cai: inimigo caído
// é pulado, personagem fica morrendo e os turnos são contados. Uma jogadora com conta e ficha e um só pelo link.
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
  resistances: 'Corte 2',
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
const juntos = P.getByRole('status', { name: 'Ataques rolados' })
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
  for (const [nome, c, l] of [['Oliver', 12, 8], ['Zumbi', 9, 7], ['Zumbi 2', 12, 7], ['Zumbi 3', 4, 2]]) await s.adicionarToken({ nome }, ...em(c, l))
  s.alterar((c) => {
    const t = (nome) => c.tokens.find((t) => t.nome === nome)
    Object.assign(t('Oliver'), { dono: 'Oliver', pv: { atual: 30, max: 30 }, defesa: 10 })
    for (const n of ['Zumbi', 'Zumbi 2', 'Zumbi 3'])
      // Bônus certo: sempre acerta. Dano sem dados: o crítico não muda a conta.
      Object.assign(t(n), { pv: { atual: 45, max: 45 }, defesa: 17, acoes: [{ id: 'g', nome: 'Garras ×2', teste: { dados: 2, bonus: 200 }, dano: '6', alcance: 'toque', tipoDano: 'corte' }] })
    c.iniciativa = { rodada: 1, vez: null, ordem: ['Zumbi', 'Zumbi 2', 'Zumbi 3', 'Roberto', 'Oliver'].map((n, i) => ({ id: t(n).id, valor: 20 - i })) }
  })
})
const botao = (nome) => P.getByRole('button', { name: nome, exact: true })
const mudar = (nome, o) => P.evaluate(([nome, o]) => window.mesaTeste.alterar((c) => Object.assign(c.tokens.find((t) => t.nome === nome), o)), [nome, o])
const token = (p, nome) => p.evaluate((nome) => window.mesaTeste.cena.tokens.find((t) => t.nome === nome), nome)
const chegou = (nome, campo, valor) => esperar(P, `${nome}: ${campo}`, ([nome, campo, valor]) => JSON.stringify(window.mesaTeste.cena.tokens.find((t) => t.nome === nome)[campo]) === valor, [nome, campo, JSON.stringify(valor)])

await parte('Os iguais atacam juntos', async () => {
  await botao('Começar').click()
  await inimigo.getByText('Vez de Zumbi e mais 2').waitFor()
  conferir((await inimigo.getByLabel('Alvo de Zumbi', { exact: true }).locator('option:checked').textContent()).startsWith('Roberto') && (await inimigo.getByLabel('Alvo de Zumbi 2').locator('option:checked').textContent()).startsWith('Oliver'), 'cada um já vem com o personagem mais perto')
  await inimigo.getByText('2 de 3 atacam').waitFor()
  conferir(true, 'o botão diz quantos chegam no alvo')
  await foto(P, 'grupo-1-cartao')
  const antes = [await pv('Roberto'), await pv('Oliver')]
  await inimigo.getByRole('button', { name: /Garras/ }).click()
  await juntos.waitFor()
  conferir((await juntos.getByRole('checkbox').count()) === 4, 'quatro ataques num toque')
  conferir(/−2 de corte/.test(await juntos.textContent()), 'a resistência da ficha desconta pelo tipo do dano')
  await foto(P, 'grupo-2-ataques')
  await O.getByText('Garras ×2 em Oliver').first().waitFor()
  conferir((await O.getByText('Garras ×2 em Roberto').count()) > 0, 'os jogadores veem os ataques')
  await foto(O, 'grupo-3-jogador')
  // O mestre desmarca um dos dois no Oliver.
  await juntos.getByRole('region', { name: 'Em Oliver' }).getByRole('checkbox').first().click()
  await juntos.getByRole('button', { name: 'Tirar de todos: Roberto 8, Oliver 6' }).click()
  await esperar(P, 'PV dos dois', ([a, b]) => { const pv = (n) => window.mesaTeste.cena.tokens.find((t) => t.nome === n).pv.atual; return pv('Roberto') === a && pv('Oliver') === b }, [antes[0] - 8, antes[1] - 6])
  conferir(!(await juntos.count()), 'um toque tira de todos, sem os desmarcados')
  await inimigo.getByRole('button', { name: 'Terminar a vez dos 3' }).click()
  await B.getByRole('region', { name: 'Sua vez' }).waitFor()
  conferir((await vez()) === 'Roberto', 'a vez dos três acaba junto')
})

await parte('Um de cada vez', async () => {
  await P.evaluate(() => { const s = window.mesaTeste; s.passarVez(1); s.passarVez(1) })
  await inimigo.getByLabel('Os 3 agem juntos').click()
  await inimigo.getByText('Vez de Zumbi', { exact: true }).waitFor()
  await inimigo.getByRole('button', { name: /Garras/ }).click()
  await juntos.getByRole('button', { name: 'Tirar 8 de Roberto' }).waitFor()
  conferir((await juntos.getByRole('checkbox').count()) === 2, 'só os dois ataques dele')
  await juntos.getByRole('button', { name: 'Dispensar estes ataques' }).click()
  await P.keyboard.press('b')
  await P.getByRole('button', { name: 'Usar como dano' }).first().click()
  await juntos.waitFor()
  conferir(true, 'o histórico traz os ataques de volta')
  await juntos.getByRole('button', { name: 'Dispensar estes ataques' }).click()
})

await parte('Crítico', async () => {
  // Margem 2: quase todo ataque é crítico. 10d1 não existe: 10d2 dobrado dá de 20 a 40, e sem crítico até 20.
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.tokens.find((t) => t.nome === 'Zumbi').acoes = [{ id: 'g', nome: 'Mordida', teste: { dados: 5, bonus: 200 }, dano: '10d2+1', alcance: 'toque', margem: 2 }])))
  await inimigo.getByRole('button', { name: /Mordida/ }).click()
  await dano.waitFor()
  const valor = Number(/(\d+)/.exec(await dano.locator('strong').first().textContent())[1])
  conferir(valor >= 21 && valor <= 41, `dobra os dados e não o bônus (${valor})`)
  await dano.getByRole('button', { name: 'Dispensar este dano' }).click()
})

await parte('Quem cai', async () => {
  await mudar('Zumbi 2', { pv: { atual: 0, max: 45 } })
  await inimigo.getByRole('button', { name: 'Terminar esta vez' }).click()
  await inimigo.getByText('Vez de Zumbi 3').waitFor()
  conferir(true, 'o inimigo caído é pulado')
  await P.evaluate(() => { const s = window.mesaTeste; return s.somarPv(s.cena.tokens.filter((t) => t.dono || t.fichaId).map((t) => t.id), -9999) })
  await chegou('Oliver', 'condicoes', ['inconsciente', 'morrendo'])
  await esperar(P, 'a ficha morrendo', () => { const f = window.mesaTeste.fichas[0]; return f.pv.atual === 0 && f.condicoes.includes('morrendo') && f.condicoes.includes('inconsciente') })
  conferir(true, 'quem chega a 0 PV fica inconsciente e morrendo, com ou sem ficha')
  await inimigo.getByRole('button', { name: 'Terminar esta vez' }).click()
  const barra = B.getByRole('region', { name: 'Sua vez' })
  await barra.getByText('Você está morrendo').waitFor()
  await barra.getByText('Turno 1 de 3').waitFor()
  conferir(!(await barra.getByRole('button', { name: /Fuzil/ }).count()), 'na vez dela, o turno contado no lugar dos ataques')
  await foto(B, 'grupo-4-morrendo')
  await P.getByText('morrendo, turno 1 de 3').waitFor()
  conferir(true, 'o mestre vê a contagem na ordem de iniciativa')
  await foto(P, 'grupo-5-aviso')
  await P.evaluate(() => { const s = window.mesaTeste; s.passarVez(-1); s.passarVez(1) })
  conferir((await token(P, 'Roberto')).turnosMorrendo === 1, 'voltar a vez não conta de novo')
  await barra.getByRole('button', { name: 'Mostrar os ataques' }).click()
  await barra.getByRole('button', { name: /Fuzil/ }).waitFor()
  conferir(true, 'os ataques continuam a um toque')
  const rodada = () => P.evaluate(() => { const s = window.mesaTeste; do s.passarVez(1); while (s.cena.tokens.find((t) => t.id === s.cena.iniciativa.vez).nome !== 'Roberto') })
  await rodada()
  await rodada()
  await P.getByText('Roberto começou o terceiro turno morrendo').waitFor()
  conferir(true, 'no terceiro turno o mestre é avisado')
  await esperar(P, 'as marcas da ficha', () => window.mesaTeste.fichas[0].turnosMorrendo === 3)
  await P.evaluate(() => { const s = window.mesaTeste; return s.somarPv(s.cena.tokens.filter((t) => t.dono || t.fichaId).map((t) => t.id), 5) })
  await chegou('Oliver', 'condicoes', ['morrendo'])
  await esperar(P, 'a ficha acordada', () => !window.mesaTeste.fichas[0].condicoes.includes('inconsciente'))
  conferir((await token(P, 'Roberto')).condicoes.includes('morrendo'), 'a cura acorda, e morrendo só o mestre tira')
  await P.evaluate(async () => { const s = window.mesaTeste; await s.mudarCondicao(s.cena.tokens.map((t) => t.id), 'morrendo', false) })
  // A leitura da conta pode chegar atrasada e ainda trazer a condição.
  await P.waitForTimeout(500)
  conferir(!(await token(P, 'Roberto')).condicoes.includes('morrendo'), 'o mestre tira Morrendo')
  await P.evaluate(() => window.mesaTeste.encerrarCombate())
  await esperar(P, 'as marcas limpas', () => window.mesaTeste.fichas[0].turnosMorrendo === 0)
  conferir(true, 'acabado o combate, as marcas saem')
})

await parte('No celular do mestre', async () => {
  await P.evaluate(() => { localStorage.setItem('mesa-juntos', 'sim'); window.mesaTeste.alterar((c) => { for (const t of c.tokens) if (t.nome.startsWith('Zumbi')) Object.assign(t, { pv: { atual: 45, max: 45 }, acoes: [{ id: 'g', nome: 'Garras ×2', teste: { dados: 2, bonus: 200 }, dano: '6', alcance: 'toque' }] }); c.iniciativa = { rodada: 1, vez: null, ordem: c.tokens.filter((t) => t.nome.startsWith('Zumbi')).concat(c.tokens.filter((t) => !t.nome.startsWith('Zumbi'))).map((t, i) => ({ id: t.id, valor: 20 - i })) } }) })
  // Os avisos do terceiro turno, que o mestre fecharia.
  for (const b of await P.locator('.avisos button[aria-label]').all()) await b.click({ timeout: 1000 }).catch(() => {})
  await P.setViewportSize({ width: 360, height: 740 })
  await botao('Começar').click()
  const caixa = inimigo.getByLabel('Os 3 agem juntos')
  if (!(await caixa.isChecked())) await caixa.click()
  await foto(P, 'grupo-6-celular')
  await inimigo.getByRole('button', { name: /Garras/ }).click()
  await juntos.waitFor()
  await foto(P, 'grupo-7-celular')
  const a = await juntos.boundingBox()
  conferir(a.x >= 0 && a.x + a.width <= 360 && a.y + a.height <= 740 && !(await inimigo.isVisible()), 'a confirmação cabe inteira, sem o cartão por cima')
  await juntos.getByRole('button', { name: /^Tirar/ }).click()
  await inimigo.getByText('Vez de Zumbi e mais 2').waitFor()
  conferir(true, 'confirmado, o cartão volta')
})

conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
