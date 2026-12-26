// Dados 3D: cada um vê os dados de quem rolou, com a aparência de quem rolou, e o resultado só aparece
// quando eles param. Quem desliga não baixa nada e vê o resultado na hora. O som toca nos dois casos, com
// o material de quem rolou.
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
// Conta as batidas que cada um ouve e quanto dura a mais longa (a de metal continua soando).
const escutar = (p) =>
  p.evaluate(() => {
    window.batidas = []
    const comecar = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...a) {
      window.batidas.push(this.buffer.duration)
      return comecar.apply(this, a)
    }
  })
const ouvidas = (p) => p.evaluate(() => window.batidas.splice(0))
await Promise.all([mestre, ana, bia].map(escutar))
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
await esperar(ana, 'escolher toca o som do material', () => window.batidas.length > 0)
if (process.env.FOTOS) await ana.waitForTimeout(700)
if (process.env.FOTOS) await ana.screenshot({ path: `${process.env.FOTOS}/escolher.png` })
await ana.getByRole('button', { name: 'Pronto' }).click()
await esperar(mestre, 'a aparência da Ana chega ao mestre', () => [...window.mesaTeste.jogadores.values()].some((j) => j.nome === 'Ana' && j.pele?.corpo === '#e3d5b4'))

await bia.mouse.click(600, 400)
await Promise.all([mestre, ana, bia].map(ouvidas))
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
igual('todos ouvem os dados, com o 3D ligado ou não', (await Promise.all([mestre, ana, bia].map(ouvidas))).map((b) => b.length > 1 && b.every((d) => d < 0.3)), [true, true, true])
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

// Metal: escolhido pelo mestre, soa por mais tempo também para quem está sem o 3D.
await Promise.all([mestre, bia].map(ouvidas))
await mestre.getByLabel('Dados 3D').check()
await mestre.getByRole('button', { name: 'Meus dados' }).click()
await mestre.getByRole('radio', { name: 'Ouro' }).click()
if (process.env.FOTOS) await mestre.waitForTimeout(900)
if (process.env.FOTOS) await mestre.getByRole('dialog').screenshot({ path: `${process.env.FOTOS}/metais.png` })
await mestre.getByRole('button', { name: 'Pronto' }).click()
await mestre.getByRole('button', { name: 'd20', exact: true }).click()
await esperar(mestre, 'o dado de ouro para', () => window.mesaTeste.ultimasRolagens.length === 5)
igual('o metal soa para os dois', (await Promise.all([mestre, bia].map(ouvidas))).map((b) => b.length > 1 && b.every((d) => d > 0.5)), [true, true])
await mestre.getByRole('button', { name: 'Som dos dados' }).click()
await mestre.getByRole('button', { name: 'd20', exact: true }).click()
await esperar(mestre, 'mais uma rolagem', () => window.mesaTeste.ultimasRolagens.length === 6)
igual('som desligado fica quieto', (await ouvidas(mestre)).length, 0)

// Som próprio: Ana escolhe um arquivo no celular e todos ouvem, sem ele ser baixado duas vezes.
await mestre.getByRole('button', { name: 'Som dos dados' }).click()
const n = 8000
const wav = Buffer.alloc(44 + n)
wav.write('RIFF', 0)
wav.writeUInt32LE(36 + n, 4)
wav.write('WAVEfmt ', 8)
wav.writeUInt32LE(16, 16)
wav.writeUInt16LE(1, 20)
wav.writeUInt16LE(1, 22)
wav.writeUInt32LE(8000, 24)
wav.writeUInt32LE(8000, 28)
wav.writeUInt16LE(1, 32)
wav.writeUInt16LE(8, 34)
wav.write('data', 36)
wav.writeUInt32LE(n, 40)
for (let i = 0; i < n; i++) wav[44 + i] = 128 + Math.round(90 * Math.sin(i / 3))
await ana.getByRole('button', { name: 'Meus dados' }).click()
await ana.getByLabel('Usar um som meu').setInputFiles({ name: 'texto.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('nada') })
await ana.getByText('Não foi possível usar este som').first().waitFor()
await ana.getByLabel('Usar um som meu').setInputFiles({ name: 'Martelo.wav', mimeType: 'audio/wav', buffer: wav })
await ana.getByText('Martelo', { exact: true }).waitFor()
if (process.env.FOTOS) await ana.waitForTimeout(600)
if (process.env.FOTOS) await ana.screenshot({ path: `${process.env.FOTOS}/som-meu.png` })
await ana.getByRole('button', { name: 'Pronto' }).click()
// O som vai direto para o mestre e dele para a Bia, em segundo plano.
await ana.waitForTimeout(1000)
await Promise.all([mestre, ana, bia].map(ouvidas))
const antesDaAna = await quantas(bia)
await ana.getByRole('button', { name: 'd20', exact: true }).click()
await esperar(bia, 'a rolagem com o som da Ana', (n) => window.mesaTeste.ultimasRolagens.length === n + 1, antesDaAna)
await esperar(ana, 'o dado da Ana para', (n) => window.mesaTeste.ultimasRolagens.length === n + 1, antesDaAna)
igual('os três ouvem o som dela, uma vez', (await Promise.all([mestre, ana, bia].map(ouvidas))).map((b) => b.length === 1 && Math.abs(b[0] - 1) < 0.02), [true, true, true])
igual('o nome do arquivo não sai do aparelho', JSON.stringify(await ultima(bia)).includes('Martelo'), false)
await ana.reload()
igual(
  'o som continua guardado depois de recarregar',
  await ana.evaluate(async () => {
    const { dados3d } = await import('/src/lib/dados3d.svelte.ts')
    return [dados3d.proprio.nome, (await dados3d.lerSom()).byteLength > 40_000]
  }),
  ['Martelo', true],
)

// Iniciativa: os dados rolam só para o mestre, e os valores entram quando eles param.
await mestre.evaluate(async () => {
  const s = window.mesaTeste
  const ids = [await s.adicionarToken({ nome: 'Um' }, 200, 200), await s.adicionarToken({ nome: 'Dois' }, 300, 200)]
  s.porNaOrdem(ids)
  s.rolarIniciativas()
})
igual('a iniciativa espera os dados', await mestre.evaluate(() => window.mesaTeste.cena.iniciativa.ordem.map((o) => o.valor)), [null, null])
await esperar(mestre, 'os dados da iniciativa rolam', () => document.querySelector('canvas.dados-3d').style.display === 'block')
await esperar(mestre, 'os valores entram', () => window.mesaTeste.cena.iniciativa.ordem.every((o) => o.valor !== null))
igual('e não viram rolagem para os jogadores', await quantas(bia), antesDaAna + 1)

// No celular do mestre, os dados ficam na barra, fora do menu.
await mestre.setViewportSize({ width: 360, height: 760 })
await mestre.getByRole('button', { name: 'Fechar' }).first().click()
await mestre.locator('.barra.esquerda > button[aria-label="Dados"]').click()
await mestre.getByRole('region', { name: 'Dados' }).waitFor()
const [e, d] = await Promise.all(['.barra.esquerda', '.barra.direita'].map((s) => mestre.locator(s).boundingBox()))
igual('os botões cabem lado a lado em 360 px', e.x + e.width <= d.x, true)
if (process.env.FOTOS) await mestre.screenshot({ path: `${process.env.FOTOS}/barra-celular.png` })

if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
