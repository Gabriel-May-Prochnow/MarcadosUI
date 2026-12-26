// Dados 3D: cada um vê os dados de quem rolou, com a aparência de quem rolou, e o resultado só aparece
// quando eles param. Quem desliga não baixa nada e vê o resultado na hora.
import { abrirJogador, abrirMestre, esperar, playwright } from './apoio.mjs'

const navegador = await playwright().chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const erros = []
const igual = (oque, a, b) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${oque}: ${JSON.stringify(a)} em vez de ${JSON.stringify(b)}`)
  console.log(`ok     ${oque}`)
}
const deviceScaleFactor = process.env.FOTOS ? 2 : 1
const { pagina: mestre, codigo } = await abrirMestre(navegador, { erros, opcoes: { deviceScaleFactor } })
const [{ pagina: ana }, { pagina: bia }] = await Promise.all([
  abrirJogador(navegador, codigo, 'Ana', { erros, opcoes: { deviceScaleFactor, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }),
  abrirJogador(navegador, codigo, 'Bia', { erros }),
])
const baixados = []
bia.on('request', (r) => /palco3d/.test(r.url()) && baixados.push(r.url()))

const dadosNaTela = (p) => p.evaluate(() => getComputedStyle(document.querySelector('canvas.dados-3d') ?? document.head).display === 'block')
const ultima = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.ultimasRolagens[0] ?? null)))
const quantas = (p) => p.evaluate(() => window.mesaTeste.ultimasRolagens.length)

// Ana liga pelo painel de dados, no celular, e escolhe os dela.
await mestre.getByRole('button', { name: /^Dados/ }).first().click()
await mestre.getByLabel('Dados 3D').check()
await ana.getByRole('button', { name: /^Dados/ }).first().click()
await ana.getByLabel('Dados 3D').check()
await ana.getByRole('button', { name: 'Meus dados' }).click()
await ana.getByRole('radio', { name: 'Osso' }).click()
if (process.env.FOTOS) await ana.waitForTimeout(700)
if (process.env.FOTOS) await ana.screenshot({ path: `${process.env.FOTOS}/escolher.png` })
await ana.getByRole('button', { name: 'Pronto' }).click()
await esperar(mestre, 'a aparência da Ana chega ao mestre', () => [...window.mesaTeste.jogadores.values()].some((j) => j.nome === 'Ana' && j.pele?.corpo === '#e3d5b4'))

await ana.getByLabel('Dados para somar').fill('3d6+2')
await ana.getByRole('button', { name: 'Rolar', exact: true }).click()
await esperar(bia, 'quem desligou vê o resultado', () => window.mesaTeste.ultimasRolagens.length === 1)
await Promise.all([mestre, ana].map((p) => esperar(p, 'os dados rolam', () => document.querySelector('canvas.dados-3d')?.style.display === 'block')))
igual('com os dados rolando, o resultado espera', await quantas(ana), 0)
await Promise.all([mestre, ana].map((p) => esperar(p, 'o resultado aparece', () => window.mesaTeste.ultimasRolagens.length === 1)))
const [doMestre, daAna, daBia] = await Promise.all([mestre, ana, bia].map(ultima))
igual('mesmo resultado para todos', [daAna.resultado, daBia.resultado], [doMestre.resultado, doMestre.resultado])
igual('os dados somam o resultado', String(daAna.dados.reduce((s, d) => s + d.value, 2)), daAna.resultado)
igual('com a aparência da Ana', [doMestre.pele.corpo, daAna.pele.corpo], ['#e3d5b4', '#e3d5b4'])
if (process.env.FOTOS) await ana.screenshot({ path: `${process.env.FOTOS}/no-celular.png` })
igual('quem desligou não baixou nem viu nada', [baixados.length, await dadosNaTela(bia)], [0, false])
await Promise.all([mestre, ana].map((p) => esperar(p, 'os dados somem', () => document.querySelector('canvas.dados-3d').style.display === 'none')))

// O mestre rola só para ele: ninguém vê os dados.
await mestre.getByLabel('Só eu vejo').check()
await mestre.getByRole('button', { name: 'd20', exact: true }).click()
await esperar(mestre, 'a rolagem secreta aparece', () => window.mesaTeste.ultimasRolagens.length === 2)
igual('rolagem secreta não chega aos jogadores', [await quantas(ana), await quantas(bia), await dadosNaTela(ana)], [1, 1, false])
await mestre.getByLabel('Só eu vejo').uncheck()

// Teste de perícia: vale o maior, os outros ficam apagados.
await mestre.getByRole('spinbutton', { name: 'Dados' }).fill('4')
await mestre.getByRole('button', { name: 'Teste', exact: true }).click()
await esperar(mestre, 'o teste aparece', () => window.mesaTeste.ultimasRolagens.length === 3)
igual('um só dado vale no teste', (await ultima(mestre)).dados.map((d) => d.kept).filter(Boolean).length, 1)
if (process.env.FOTOS) await mestre.waitForTimeout(250)
if (process.env.FOTOS) await mestre.screenshot({ path: `${process.env.FOTOS}/teste-na-mesa.png` })

// Desligar no meio do jogo vale na próxima rolagem.
await mestre.getByLabel('Dados 3D').uncheck()
await mestre.getByRole('button', { name: 'd20', exact: true }).click()
await mestre.waitForTimeout(150)
igual('desligado, o resultado vem na hora', await quantas(mestre), 4)

if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
