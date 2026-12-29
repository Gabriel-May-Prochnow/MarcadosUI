// Importar do Owlbear: a biblioteca (.ob2) entra pela janela Organizar, com cenas montadas, e não se repete.
import { writeFileSync } from 'node:fs'
import { crc32 } from 'node:zlib'
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const m = await abrirMestre(navegador, { erros })
const P = m.pagina
P.setDefaultTimeout(8000)
const foto = async (nome) => process.argv[2] && P.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const ver = (fn, arg) => P.evaluate(fn, arg)
const botao = (nome) => P.getByRole('button', { name: nome, exact: true })

/** ZIP sem compressão, com os itens dados. */
function zipar(itens) {
  const [partes, indice] = [[], []]
  let onde = 0
  for (const [nome, dado] of Object.entries(itens)) {
    const [n, d] = [Buffer.from(nome), Buffer.from(dado)]
    const comum = Buffer.alloc(26)
    comum.writeUInt16LE(20, 0)
    comum.writeUInt16LE(0x5021, 8)
    comum.writeUInt32LE(crc32(d), 10)
    comum.writeUInt32LE(d.length, 14)
    comum.writeUInt32LE(d.length, 18)
    comum.writeUInt16LE(n.length, 22)
    partes.push(Buffer.from('PK\x03\x04'), comum, n, d)
    const fim = Buffer.alloc(14)
    fim.writeUInt32LE(onde, 10)
    indice.push(Buffer.from('PK\x01\x02\x14\x00'), comum, fim, n)
    onde += 30 + n.length + d.length
  }
  const i = Buffer.concat(indice)
  const cauda = Buffer.alloc(22)
  cauda.write('PK\x05\x06', 'latin1')
  cauda.writeUInt16LE(partes.length / 4, 8)
  cauda.writeUInt16LE(partes.length / 4, 10)
  cauda.writeUInt32LE(i.length, 12)
  cauda.writeUInt32LE(onde, 16)
  return Buffer.concat([...partes, i, cauda])
}

const figura = async (cor, l = 300, a = 300) =>
  Buffer.from(
    await ver(
      ([cor, l, a]) => {
        const c = Object.assign(document.createElement('canvas'), { width: l, height: a })
        const g = c.getContext('2d')
        g.fillStyle = cor
        g.ellipse(l / 2, a / 2, l / 2.2, a / 2.2, 0, 0, 7)
        g.fill()
        return c.toDataURL('image/png').split(',')[1]
      },
      [cor, l, a],
    ),
    'base64',
  )
const arquivos = {
  mansao: [(await mapaDeTeste(P)).buffer, 'maps', 1400, 1050, 70],
  porao: [(await mapaDeTeste(P, 700, 700)).buffer, 'maps', 700, 700, 70],
  Zumbi: [await figura('#4a7'), 'characters', 300, 300, 300],
  Ogro: [await figura('#a54'), 'characters', 300, 300, 100],
  Mesa: [await figura('#875', 200, 100), 'props', 200, 100, 100],
  Estragada: [Buffer.from('nada'), 'characters', 300, 300, 300],
}
for (let i = 0; i < 40; i++) arquivos[`Figurante ${i}`] = [await figura(`hsl(${i * 9} 60% 50%)`), 'characters', 300, 300, 300]
const assets = {}
const itens = {}
for (const [nome, [bytes, lista, width, height, dpi]] of Object.entries(arquivos)) {
  const url = `assets/images/items/${nome}.png`
  itens[url] = bytes
  const offset = lista === 'maps' ? { x: 0, y: 0 } : { x: width / 2, y: height / 2 }
  assets[nome] = { id: nome, name: nome, owner: 'x', favorite: false, path: `images/${lista}/${nome}`, type: 'IMAGE', metadata: { image: { url, mime: 'image/png', width, height }, grid: { dpi, offset }, scale: { x: 1, y: 1 }, rotation: 0, visible: true, locked: false, thumbnail: `${url}?class=thumbnail`, version: 1 } }
}
const peca = (id, layer, x, y, mais = {}) => ({ id: `${id}-1`, type: 'IMAGE', layer, name: id, image: assets[id].metadata.image, grid: assets[id].metadata.grid, position: { x, y }, rotation: 0, scale: { x: 1, y: 1 }, visible: true, locked: false, zIndex: 1, metadata: {}, ...mais })
const cena = (nome, pecas, filled = false) => {
  const doc = `assets/docs/scenes/cena-${Object.keys(itens).length}.json`
  itens[doc] = JSON.stringify({ version: 1, grid: { dpi: 150, scale: '1.5m', type: 'SQUARE', measurement: 'CHEBYSHEV', style: {} }, fog: { filled, style: {} }, items: Object.fromEntries(pecas.map((p) => [p.id, p])) })
  assets[nome] = { id: nome, name: nome, path: `scenes/${nome}`, type: 'SCENE', metadata: { doc, thumbnail: '', version: 1 } }
}
cena('Salão', [peca('mansao', 'MAP', 0, 0), peca('Zumbi', 'CHARACTER', 225, 375), peca('Ogro', 'CHARACTER', 1125, 1125), peca('Mesa', 'PROP', 750, 300), peca('Figurante 1', 'CHARACTER', 1875, 675, { visible: false })])
cena('Subsolo', [peca('porao', 'MAP', 0, 0), peca('Estragada', 'CHARACTER', 75, 75)], true)
const ob2 = { name: 'biblioteca.ob2', mimeType: 'application/octet-stream', buffer: zipar({ ...itens, 'manifest.json': JSON.stringify({ version: 1, assets }) }) }
if (process.env.GRAVAR) writeFileSync(process.env.GRAVAR, ob2.buffer)
// Para conferir com um arquivo de verdade ou com um que passou pelo conversor do Owlbear.
const arquivo = process.env.OB2 ?? ob2

const janela = P.locator('dialog[open]', { hasText: 'Importar do Owlbear' }).last()
async function importar(qual = arquivo) {
  await botao('Importar do Owlbear').click()
  await janela.getByLabel('Abrir arquivo do Owlbear').setInputFiles(qual)
}

try {
  await P.keyboard.press('t')
  await botao('Organizar tokens').click()
  console.log('Arquivo errado')
  await importar({ name: 'foto.png', mimeType: 'image/png', buffer: arquivos.Zumbi[0] })
  await janela.getByRole('alert').getByText('.ob2').waitFor()
  conferir(true, 'explica qual arquivo usar')
  await foto('owlbear-1-abrir')

  console.log('Importar tudo')
  await janela.getByLabel('Abrir arquivo do Owlbear').setInputFiles(arquivo)
  await janela.getByText('O que trazer').waitFor()
  await foto('owlbear-2-escolher')
  const antes = Date.now()
  await janela.getByRole('button', { name: 'Importar', exact: true }).click()
  await janela.getByRole('button', { name: 'Ver a biblioteca' }).waitFor({ timeout: 60_000 })
  console.log(`  ${Date.now() - antes} ms`)
  await janela.locator('summary').click()
  await foto('owlbear-3-pronto')
  const texto = await janela.innerText()
  conferir(texto.includes('45 imagens e 2 cenas') && texto.includes('Estragada') && texto.includes('faltou alguma imagem: Subsolo'), `o resumo conta tudo: ${texto.replace(/\s+/g, ' ')}`)
  await janela.getByRole('button', { name: 'Ver a biblioteca' }).click()
  const listas = await ver(() => ['mapa', 'token', 'cena'].map((t) => window.mesaTeste.guardados(t).map((g) => `${g.pasta}/${g.nome}:${g.lado}`)))
  conferir(listas[0].join() === 'Owlbear/mansao:1,Owlbear/porao:1', `mapas: ${listas[0]}`)
  conferir(listas[1].length === 43 && listas[1].includes('Owlbear: personagens/Ogro:3') && listas[1].includes('Owlbear: objetos/Mesa:2'), 'tokens com pasta e tamanho')
  await foto('owlbear-4-biblioteca')

  console.log('Importar de novo')
  await importar()
  await janela.getByRole('button', { name: 'Importar', exact: true }).click()
  await janela.getByText('Já estavam aqui').waitFor({ timeout: 60_000 })
  conferir((await janela.innerText()).includes('45 imagens e 2 cenas'), 'nada se repete')
  await janela.getByRole('button', { name: 'Ver a biblioteca' }).click()
  conferir((await ver(() => window.mesaTeste.guardados('token').length + window.mesaTeste.cenas.length)) === 43 + 3, 'mesmas quantidades')

  console.log('Abrir a cena')
  await P.locator('dialog[open]').getByRole('button', { name: 'Cenas', exact: true }).click()
  await P.locator('.itens li', { hasText: 'Salão' }).getByText('Salão').dblclick()
  await esperar(P, 'cena com o mapa', () => window.mesaTeste.cena.mapa?.largura === 1400 && window.mesaTeste.cena.tokens.length === 4)
  const c = await ver(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
  const casa = (nome) => c.tokens.find((t) => t.nome === nome)
  conferir(Math.abs(c.grade.tamanho - 70) < 0.01 && Math.abs(casa('Zumbi').x - 105) < 0.1 && Math.abs(casa('Zumbi').y - 175) < 0.1, 'token no mesmo quadrado do mapa')
  conferir(casa('Figurante 1').oculto && casa('Mesa').objeto && casa('Ogro').tamanho === 3 && casa('Ogro').formato === 'livre', 'escondido, objeto, tamanho e fundo transparente')
  await P.waitForTimeout(500)
  await foto('owlbear-5-cena')
  const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina
  await botao('Mostrar aos jogadores').click()
  await esperar(A, 'a jogadora vê a cena', () => window.mesaTeste.cena.tokens.length === 3 && window.mesaTeste.cena.mapa)
  conferir(true, 'a jogadora recebe a cena, sem o escondido')
  await P.reload()
  await esperar(P, 'tudo de volta', () => window.mesaTeste?.mestre && window.mesaTeste.biblioteca.length === 45 && window.mesaTeste.cenas.length === 3)
  conferir((await ver(() => window.mesaTeste.pastas.token.length)) === 2, 'continua tudo depois de recarregar')

  console.log('Celular')
  await P.setViewportSize({ width: 390, height: 780 })
  await P.getByRole('button', { name: 'Ferramentas' }).click()
  await botao('Token').click()
  await botao('Organizar tokens').click()
  await foto('owlbear-6-celular')
  await importar()
  await janela.getByText('O que trazer').waitFor()
  await foto('owlbear-7-celular')
  const largura = await janela.evaluate((d) => [d.scrollWidth, d.clientWidth])
  conferir(largura[0] <= largura[1], `nada passa da largura da tela: ${largura}`)
} catch (e) {
  await foto('falha')
  conferir(false, e.message.split('\n').slice(0, 5).join(' '))
}

console.log(erros.length ? `Erros no console:\n${erros.join('\n')}` : 'Sem erros no console')
await navegador.close()
if (falhas.length || erros.length) process.exit(1)
console.log('Tudo certo')
process.exit(0)
