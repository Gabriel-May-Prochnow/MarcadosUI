// O combate pela tela: PV, dano rolado, condições com prazo, iniciativa e o que facilita a vida do mestre.
import { readFileSync } from 'node:fs'
import { abrirJogador, abrirMestre, esperar, gravar, playwright } from './apoio.mjs'

const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const m = await abrirMestre(navegador, { erros })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina
for (const p of [P, A]) p.setDefaultTimeout(5000)

const cena = (p = P) => p.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
const alterar = (fn) => P.evaluate(`window.mesaTeste.alterar(${fn})`)
const pausa = (ms = 200) => P.waitForTimeout(ms)
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const tecla = (t, p = P) => p.keyboard.press(t)
/** Ponto do mapa → ponto da tela. */
const naTela = (p, x, y) =>
  p.evaluate(([x, y]) => {
    const t = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    return [x * t.a + t.e, y * t.d + t.f]
  }, [x, y])
const clicar = async (p, x, y) => p.mouse.click(...(await naTela(p, x, y)))
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    if (process.argv[2]) await P.screenshot({ path: `${process.argv[2]}/falha.png` })
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
  }
  await tecla('Escape')
}

await alterar((c) => {
  const novo = (id, nome, x, mais) => ({ id, nome, imagem: null, cor: '#e5484d', x, y: 385, tamanho: 1, jogadorMove: true, soDono: true, dono: null, formato: 'circulo', formatoEscolhido: false, opacidade: 1, angulo: 0, fixo: false, presoA: null, objeto: false, aura: null, oculto: false, fichaId: null, pv: { atual: 20, max: 20 }, temporarios: 0, condicoes: [], prazos: [], pvVisivel: true, alcance: null, luz: null, defesa: null, acoes: [], machucado: false, semPv: false, ...mais })
  c.tokens = [novo('ana', 'Ana', 385, { dono: 'Ana' }), novo('z1', 'Zumbi', 805, { acoes: [{ id: 'm', nome: 'Mordida', teste: { dados: 1, bonus: 5 }, dano: '1d2+7' }] }), novo('z2', 'Vulto', 1015, { oculto: true })]
})
await pausa(300)
const doToken = async (id, p = P) => (await cena(p)).tokens.find((t) => t.id === id)

await parte('PV', async () => {
  await clicar(P, 805, 385)
  await tecla('Enter')
  await P.keyboard.type('3')
  await tecla('Enter')
  await P.keyboard.type('4')
  await tecla('Enter')
  conferir((await doToken('z1')).pv.atual === 13, 'Enter abre o campo, tira e já espera o próximo')
  await P.keyboard.type('2')
  await tecla('Shift+Enter')
  conferir((await doToken('z1')).pv.atual === 15, 'Shift+Enter cura')
  await P.getByLabel('PV temporários').fill('5')
  await P.getByLabel('Dano ou cura').fill('8')
  await tecla('Enter')
  const z = await doToken('z1')
  conferir(z.temporarios === 0 && z.pv.atual === 12, 'os temporários vão primeiro')
  await tecla('Escape')
  await clicar(A, 385, 385)
  await A.getByLabel('Dano ou cura').fill('6')
  await tecla('Enter', A)
  await pausa(300)
  conferir((await doToken('ana')).pv.atual === 14, 'jogadora tira os próprios PV')
  await A.getByRole('spinbutton', { name: 'PV, de 20' }).fill('9')
  await clicar(A, 1200, 900)
  await pausa(300)
  conferir((await doToken('ana')).pv.atual === 9, 'o número digitado vale mesmo clicando direto no mapa')
  await P.evaluate(() => window.mesaTeste.mudarPv('ana', 14))
})

await parte('Dano rolado', async () => {
  await clicar(P, 805, 385)
  await botao('1d2+7').click()
  await P.getByText('Toque em quem leva o dano.').waitFor()
  const { valor } = await P.evaluate(() => window.mesaTeste.danoRolado)
  conferir(true, 'quem rolou não vira alvo')
  await clicar(P, 385, 385)
  await botao('Metade: 4').click()
  await pausa()
  conferir((await doToken('ana')).pv.atual === 10, 'metade do dano')
  await tecla('Escape')
  await tecla('b')
  await botao('Usar como dano').first().click()
  await tecla('Escape')
  await clicar(P, 385, 385)
  await botao(`Tirar ${valor}`).click()
  await pausa(300)
  conferir((await doToken('ana', A)).pv.atual === 10 - valor, 'rolagem antiga também serve, e a jogadora vê os PV dela')
  conferir((await P.locator('.dano').count()) === 0, 'o aviso sai depois de usar')
})

await parte('Iniciativa e condições', async () => {
  await tecla('i')
  await botao('Começar com todos os tokens').click()
  for (const [nome, v] of [['Zumbi', 20], ['Vulto', 15], ['Ana', 10]]) {
    await P.getByLabel(`Iniciativa de ${nome}`).fill(String(v))
    await tecla('Tab')
  }
  await tecla('Escape')
  await botao('Começar').click()
  await clicar(P, 385, 385)
  await botao('Condições').click()
  await P.getByLabel('Rodadas').fill('1')
  await P.getByLabel('Procurar condição').fill('caido')
  await tecla('Enter')
  await P.getByLabel('Procurar condição').fill('Marcada pelo culto')
  await tecla('Enter')
  await pausa(300)
  const a = await doToken('ana', A)
  conferir(a.condicoes.join() === 'caido,Marcada pelo culto', 'da lista e texto livre')
  conferir((await A.locator('[data-token=ana]').getAttribute('title')).includes('Caído (1 rodada)'), 'nome e prazo ao parar o mouse')
  const vez = () => A.evaluate(() => window.mesaTeste.cena.iniciativa.vez)
  conferir((await vez()) === 'z1', 'vez do zumbi')
  await botao('Próximo').click()
  await pausa(300)
  conferir((await vez()) === 'z1' && !JSON.stringify(await cena(A)).includes('Vulto'), 'vez do escondido não aparece')
  await botao('Próximo').click()
  await pausa(300)
  conferir((await vez()) === 'ana' && (await A.getByRole('region', { name: 'Sua vez' }).count()) === 1, 'vez da jogadora')
  await botao('Próximo').click()
  await P.getByText('Ana: Caído').waitFor()
  await pausa(300)
  conferir((await doToken('ana', A)).condicoes.join() === 'Marcada pelo culto', 'a condição acaba sozinha')
  await alterar((c) => (c.tokens.find((t) => t.id === 'z1').pv.atual = 0))
  await tecla('i')
  await botao('Tirar quem caiu (1)').click()
  conferir((await cena()).iniciativa.ordem.length === 2 && (await cena()).tokens.length === 3, 'quem caiu sai da ordem e fica no mapa')
  await botao('1 fora da ordem').waitFor()
})

await parte('Cópias numeradas', async () => {
  await clicar(P, 805, 385)
  await tecla('Control+d')
  await tecla('Control+d')
  conferir((await cena()).tokens.map((t) => t.nome).join() === 'Ana,Zumbi,Vulto,Zumbi 2,Zumbi 3', 'Zumbi 2 e Zumbi 3')
})

await parte('Ficha ao lado do mapa', async () => {
  const agente = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8'))
  const ficha = Array.isArray(agente) ? agente[0] : agente
  const id = `ficha-${m.campanha}`
  await gravar(`agentes/${id}`, { json: JSON.stringify({ ...ficha, id }), name: 'Ficha', ownerName: 'Ana', updatedAt: new Date().toISOString(), version: 1, ownerId: 'dono', campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  await tecla('t')
  await P.locator('button.ficha').first().click()
  await esperar(P, 'token da ficha', () => window.mesaTeste.cena.tokens.some((t) => t.fichaId))
  await tecla('Escape')
  const t = (await cena()).tokens.find((x) => x.fichaId)
  await clicar(P, t.x, t.y)
  await botao('Abrir a ficha ao lado').click()
  const lado = P.locator('.ao-lado')
  await lado.getByRole('tab', { name: 'Perícias' }).waitFor()
  await lado.getByTitle('Rolar Atletismo').click()
  await A.locator('.rolagens').getByText('Atletismo').waitFor()
  conferir(true, 'rolagem da ficha aparece para a jogadora')
  await alterar((c) => (c.iniciativa = null))
  await lado.getByTitle('Rolar Iniciativa').click()
  await A.locator('.rolagens').getByText('Iniciativa').waitFor()
  await tecla('i')
  await botao('Começar com todos os tokens').click()
  const { ordem } = (await cena()).iniciativa
  conferir(ordem.filter((o) => o.valor !== null).map((o) => o.id).join() === t.id, 'iniciativa rolada antes do combate já entra')
  await tecla('Escape')
  if (process.argv[2]) await P.screenshot({ path: `${process.argv[2]}/ficha.png` })
  await botao('Fechar a ficha').click()
  conferir((await P.locator('.ao-lado').count()) === 0, 'fecha')
})

console.log(erros.length ? `Erros no console:\n${erros.join('\n')}` : 'Sem erros no console')
await navegador.close()
if (falhas.length || erros.length) {
  console.log(`${falhas.length} falha(s)`)
  process.exit(1)
}
console.log('Tudo certo')
process.exit(0)
