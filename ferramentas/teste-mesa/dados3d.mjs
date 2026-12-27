// Dados 3D: cada um vê os dados de quem rolou, com a aparência de quem rolou, e o resultado só aparece
// quando eles param. Quem desliga não baixa nada e vê o resultado na hora. O som toca nos dois casos, com
// o material de quem rolou. Imagens próprias chegam a quem usa o 3D, e o d20 tem animações no 20, no 1 e
// no crítico da arma.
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
    window.criticas = []
    const comecar = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...a) {
      // Os sons das animações são mais compridos do que qualquer batida.
      const { duration } = this.buffer
      ;(duration > 1.6 ? window.criticas : window.batidas).push(duration)
      return comecar.apply(this, a)
    }
  })
const ouvidas = (p) => p.evaluate(() => window.batidas.splice(0))
await Promise.all([mestre, ana, bia].map(escutar))
for (const p of [mestre, ana, bia]) await p.evaluate(async () => (window.dadosTeste = (await import('/src/lib/dados3d.svelte.ts')).dados3d))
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
const [caixa, cartao] = await Promise.all(['.rolagens li', '.cartao-mesa'].map((c) => ana.locator(c).first().boundingBox()))
igual('no celular o resultado não fica atrás do painel', caixa.y + caixa.height <= cartao.y, true)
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
const fazerWav = (n) => {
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
  return wav
}
const wav = fazerWav(8000)
await ana.getByRole('button', { name: 'Meus dados' }).click()
await ana.getByLabel('Som deste dado', { exact: true }).selectOption('sino')
await esperar(mestre, 'o som escolhido chega ao mestre', () => [...window.mesaTeste.jogadores.values()].some((j) => j.nome === 'Ana' && j.pele?.timbre === 'sino'))
await ana.getByLabel('Som deste dado', { exact: true }).selectOption('')
if (process.env.FOTOS) await ana.screenshot({ path: `${process.env.FOTOS}/som-do-dado.png` })
const somMeu = (de) => ana.getByLabel(`Usar um som meu : ${de}`)
await somMeu('som deste dado').setInputFiles({ name: 'texto.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('nada') })
await ana.getByText('Não foi possível usar este som').first().waitFor()
await somMeu('som deste dado').setInputFiles({ name: 'Martelo.wav', mimeType: 'audio/wav', buffer: wav })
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

// Imagens próprias: uma no dado, uma no 1 e uma no 20.
const desenhar = (texto, fundo) =>
  mestre.evaluate(async ([texto, fundo]) => {
    const c = document.createElement('canvas')
    ;[c.width, c.height] = [600, 400]
    const g = c.getContext('2d')
    if (fundo) {
      const d = g.createLinearGradient(0, 0, 600, 400)
      fundo.forEach((cor, i) => d.addColorStop(i / (fundo.length - 1), cor))
      g.fillStyle = d
      g.fillRect(0, 0, 600, 400)
    }
    g.font = '260px sans-serif'
    g.textAlign = 'center'
    g.fillStyle = '#ffd447'
    g.fillText(texto, 300, 290)
    return c.toDataURL('image/png').split(',')[1]
  }, [texto, fundo])
const imagem = async (nome, ...a) => ({ name: `${nome}.png`, mimeType: 'image/png', buffer: Buffer.from(await desenhar(...a), 'base64') })
await ana.getByRole('button', { name: 'Meus dados' }).click()
await ana.getByLabel('Adicionar imagem: No lugar do 20').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('nada') })
await ana.getByText('Não foi possível usar esta imagem').first().waitFor()
// A foto que cobre o dado passa pelo recorte, e o dado só muda quando ela confirma.
const janela = ana.getByRole('dialog').filter({ hasText: 'Ajustar a foto no dado' })
const moldura = janela.getByRole('group', { name: 'Recorte da foto' })
const imagemDaAna = () => ana.evaluate(() => window.dadosTeste.pele.imagem ?? null)
const foto = await imagem('segredo', 'A', ['#10307a', '#c02a7a', '#ff9d2e'])
await ana.getByLabel('Adicionar imagem: No dado', { exact: true }).setInputFiles(foto)
await janela.waitFor()
const verMoldura = () => moldura.locator('canvas').evaluate((c) => c.toDataURL())
const semMexer = await verMoldura()
await janela.getByRole('button', { name: 'Cancelar' }).click()
igual('cancelar o recorte não muda o dado', await imagemDaAna(), null)
await ana.getByLabel('Adicionar imagem: No dado', { exact: true }).setInputFiles(foto)
await janela.waitFor()
const quadro = await moldura.boundingBox()
const dedos = await ana.context().newCDPSession(ana)
const tocar = (type, ...pontos) => dedos.send('Input.dispatchTouchEvent', { type, touchPoints: pontos.map(([x, y], id) => ({ id, x: quadro.x + quadro.width * x, y: quadro.y + quadro.height * y })) })
await tocar('touchStart', [0.5, 0.5])
await tocar('touchMove', [0.6, 0.45])
await tocar('touchEnd')
const arrastada = await verMoldura()
igual('arrastar move a foto', arrastada !== semMexer, true)
const tamanhoDaFoto = janela.getByLabel('Tamanho')
await tocar('touchStart', [0.4, 0.5], [0.6, 0.5])
for (const d of [0.12, 0.15, 0.2]) await tocar('touchMove', [0.5 - d, 0.5], [0.5 + d, 0.5])
await tocar('touchEnd')
igual('dois dedos aproximam sem girar', [Math.abs((await tamanhoDaFoto.inputValue()) - 1) < 0.05, await janela.getByLabel('Giro').inputValue()], [true, '0'])
if (process.env.FOTOS)
  for (const [modo, arquivo] of [['No dado inteiro', 'recorte-inteiro'], ['Em cada face', 'recorte-face']])
    for (const d of ['d4', 'd10', 'd6', 'd20']) {
      await janela.getByRole('radio', { name: modo }).click()
      await janela.getByRole('radio', { name: d, exact: true }).click()
      await ana.waitForTimeout(400)
      await ana.screenshot({ path: `${process.env.FOTOS}/${arquivo}-${d}.png` })
    }
await janela.getByRole('radio', { name: 'No dado inteiro' }).click()
await janela.getByRole('button', { name: 'Usar no dado' }).click()
await janela.waitFor({ state: 'detached' })
const recortada = await imagemDaAna()
igual('o recorte vai para o dado, no modo escolhido', recortada?.modo, 'inteiro')
await ana.getByRole('button', { name: 'Ajustar', exact: true }).click()
igual('dá para ajustar de novo de onde parou', Math.abs((await tamanhoDaFoto.inputValue()) - 1) < 0.05, true)
await janela.getByRole('button', { name: 'Recomeçar' }).click()
await janela.getByRole('button', { name: 'Usar no dado' }).click()
await janela.waitFor({ state: 'detached' })
igual('o novo ajuste troca a imagem', (await imagemDaAna()).id !== recortada.id, true)
await ana.getByLabel('Adicionar imagem: No lugar do 1', { exact: true }).setInputFiles(await imagem('um', '✖'))
await ana.getByLabel('Trocar imagem: No lugar do 1', { exact: true }).waitFor({ state: 'attached' })
if (process.env.FOTOS) await ana.waitForTimeout(700)
if (process.env.FOTOS) await ana.screenshot({ path: `${process.env.FOTOS}/imagem-no-1.png` })
await ana.getByLabel('Adicionar imagem: No lugar do 20').setInputFiles(await imagem('vinte', '★'))
await ana.getByLabel('Trocar imagem: No lugar do 20').waitFor({ state: 'attached' })
await ana.getByLabel('Animação: Sucesso crítico (20)', { exact: true }).selectOption('ouro')

// Som da pessoa num lance, cortado em 5 segundos, e o dado salvo com tudo.
await somMeu('Crítico da arma (menos de 20)').setInputFiles({ name: 'Corneta.wav', mimeType: 'audio/wav', buffer: fazerWav(8000 * 7) })
await ana.getByText('Corneta', { exact: true }).waitFor()
await ana.getByRole('button', { name: 'Salvar dado' }).click()
await ana.locator('dialog[open] input[type=text], dialog[open] input:not([type])').last().fill('Da sorte')
await ana.getByRole('button', { name: 'Salvar', exact: true }).click()
await ana.getByRole('radio', { name: 'Da sorte' }).waitFor()
igual('o dado salvo passa a ser o em uso', await ana.getByRole('radio', { name: 'Da sorte' }).getAttribute('aria-checked'), 'true')
if (process.env.FOTOS) await ana.waitForTimeout(3500)
if (process.env.FOTOS) await ana.getByRole('radio', { name: 'Da sorte' }).scrollIntoViewIfNeeded()
if (process.env.FOTOS) await ana.screenshot({ path: `${process.env.FOTOS}/salvos.png` })
if (process.env.FOTOS) await ana.getByRole('group', { name: 'Falha crítica (1)' }).scrollIntoViewIfNeeded()
if (process.env.FOTOS) await ana.screenshot({ path: `${process.env.FOTOS}/sons-dos-criticos.png` })
await ana.getByRole('radio', { name: 'Prata' }).click()
await ana.getByText('Corneta', { exact: true }).waitFor({ state: 'detached' })
await ana.getByRole('radio', { name: 'Da sorte' }).click()
await ana.getByText('Corneta', { exact: true }).waitFor()
if (process.env.FOTOS) await ana.waitForTimeout(3000)
if (process.env.FOTOS) await ana.screenshot({ path: `${process.env.FOTOS}/imagens.png` })
await ana.getByRole('button', { name: 'Pronto' }).click()
const peleDaAna = () => [...window.mesaTeste.jogadores.values()].find((j) => j.nome === 'Ana')?.pele
await esperar(mestre, 'as imagens da Ana chegam ao mestre', () => {
  const p = [...window.mesaTeste.jogadores.values()].find((j) => j.nome === 'Ana')?.pele
  return p?.vinte && p.somCritico && [p.imagem.id, p.um, p.vinte, p.somCritico].every((id) => window.dadosTeste.arquivo(id))
})
const daAnaAgora = await mestre.evaluate(peleDaAna)
igual('com o modo e a animação que ela escolheu', [daAnaAgora.imagem.modo, daAnaAgora.vitoria], ['inteiro', 'ouro'])
igual('o nome da imagem não sai do aparelho', /segredo|Corneta|sorte/.test(JSON.stringify(daAnaAgora)), false)
const naBia = (ids) => ids.map((id) => !!window.dadosTeste.arquivo(id))
const ids = [daAnaAgora.imagem.id, daAnaAgora.um, daAnaAgora.vinte]
await bia.waitForTimeout(500)
igual('quem está sem o 3D não baixa as imagens', await bia.evaluate(naBia, ids), [false, false, false])
await bia.getByRole('button', { name: /^Dados/ }).first().click()
await bia.getByLabel('Dados 3D').check()

// O lance é dado aqui, como se viesse da ficha: o sorteio não ajudaria a testar.
const lancar = (valor, critical, descartados = []) =>
  mestre.evaluate(
    ([valor, critical, descartados, pele]) => {
      const s = window.mesaTeste
      s.peleDe = () => pele
      const dice = [{ value: valor, sides: 20, kept: true }, ...descartados.map((value) => ({ value, sides: 20, kept: false }))]
      s.receberRolagem({ id: 'x', uid: 'u', kind: 'attack', characterName: 'Ana', label: 'Espada', detail: '', dice, modifier: 0, total: valor, attack: valor, damage: 5, critical, sheetId: null, createdAt: new Date().toISOString() })
    },
    [valor, critical, descartados, daAnaAgora],
  )
const festa = (p) => p.evaluate(() => [...document.querySelectorAll('canvas.dados-3d')].some((c) => c.dataset.critico && c.style.display === 'block'))
const todos = [mestre, ana, bia]
const criticas = async () => (await Promise.all(todos.map((p) => p.evaluate(() => window.criticas.splice(0).map((d) => Math.round(d * 10) / 10)))))
const parar = async () => {
  const n = await quantas(bia)
  return async () => {
    await Promise.all(todos.map((p) => esperar(p, 'os dados param', (n) => window.mesaTeste.ultimasRolagens.length > n, n)))
  }
}
await criticas()
for (const [nome, valor, critical, descartados, som] of [
  ['20', 20, true, [3, 1], 2.6],
  ['1', 1, false, [], 2.6],
  ['18 da arma', 18, true, [1], 5],
  ['15 comum', 15, false, [1], null],
]) {
  await Promise.all(todos.map((p) => esperar(p, 'a tela fica livre', () => [...document.querySelectorAll('canvas.dados-3d')].every((c) => c.style.display === 'none'))))
  const pararam = await parar()
  await lancar(valor, critical, descartados)
  await pararam()
  igual(`animação no ${nome}`, await Promise.all(todos.map(festa)), todos.map(() => som !== null))
  if (process.env.FOTOS) await ana.waitForTimeout(300)
  if (process.env.FOTOS) await ana.screenshot({ path: `${process.env.FOTOS}/lance-${valor}.png` })
  igual(`som no ${nome}`, await criticas(), todos.map(() => (som ? [som] : [])))
}
igual('quem ligou o 3D passou a ter as imagens', await bia.evaluate(naBia, ids), [true, true, true])

await ana.reload()
igual(
  'o som e as imagens continuam guardados depois de recarregar',
  await ana.evaluate(async () => {
    const { dados3d } = await import('/src/lib/dados3d.svelte.ts')
    await dados3d.lerMeus()
    const { nome, pele } = dados3d.salvo
    return [nome, dados3d.somProprio('som').nome, dados3d.arquivo(pele.som.id).byteLength > 40_000, !!dados3d.arquivo(pele.vinte), !!dados3d.arquivo(pele.somCritico)]
  }),
  ['Da sorte', 'Martelo', true, true, true],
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
igual('e não viram rolagem para os jogadores', await quantas(bia), antesDaAna + 5)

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
