// Vários mapas na mesma cena: adicionar pela tela, arrastar, girar, desfazer; o jogador vê cada um no lugar,
// com e sem névoa, com um animado no meio, e quem joga não perde o que já viu. `node mapas.mjs [pasta]` guarda fotos.
import { abrirJogador, abrirMestre, esperar, playwright } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const pasta = process.argv[2]

const m = await abrirMestre(navegador, { erros })
const M = m.pagina
const cena = (p = M) => p.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
const mapas = async (p = M) => {
  const c = await cena(p)
  return [c.mapa, ...c.mapas].map((x) => [x.x ?? 0, x.y ?? 0, x.largura, x.altura, x.giro ?? 0])
}

/** Mapa de uma cor só, com o quarto de cima à esquerda mais escuro e linhas de grade. */
const desenho = async (cor, l, a, q) => ({
  name: `${cor}.png`,
  mimeType: 'image/png',
  buffer: Buffer.from(
    await M.evaluate(
      ([cor, l, a, q]) => {
        const c = Object.assign(document.createElement('canvas'), { width: l, height: a })
        const g = c.getContext('2d')
        g.fillStyle = { vermelho: '#d04040', verde: '#30a040', azul: '#4050d0' }[cor]
        g.fillRect(0, 0, l, a)
        g.fillStyle = 'rgb(0 0 0 / 55%)'
        g.fillRect(0, 0, l / 2, a / 2)
        g.fillStyle = '#101010'
        for (let x = 0; x < l; x += q) g.fillRect(x, 0, 2, a)
        for (let y = 0; y < a; y += q) g.fillRect(0, y, l, 2)
        return c.toDataURL().split(',')[1]
      },
      [cor, l, a, q],
    ),
    'base64',
  ),
})

/** A cor que aparece num ponto da cena. */
async function cor(p, x, y) {
  const clip = await p.evaluate(([x, y]) => {
    const t = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    const r = document.querySelector('.area').getBoundingClientRect()
    return { x: Math.round(r.x + t.e + x * t.a), y: Math.round(r.y + t.f + y * t.a), width: 1, height: 1 }
  }, [x, y])
  const png = (await p.screenshot({ clip })).toString('base64')
  const [r, g, b] = await p.evaluate(async (b64) => {
    const q = new OffscreenCanvas(1, 1).getContext('2d')
    q.drawImage(await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()), 0, 0)
    return [...q.getImageData(0, 0, 1, 1).data]
  }, png)
  const maior = Math.max(r, g, b)
  if (maior < 45) return 'coberto'
  return `${r === maior ? 'vermelho' : g === maior ? 'verde' : 'azul'}${maior < 130 ? ' escuro' : ''}`
}
const inteiro = (p) => p.getByRole('button', { name: 'Ver o mapa inteiro' }).click()
const ver = async (p, x, y, certo, oque) => {
  let veio
  for (let i = 0; i < 25; i++) {
    await inteiro(p)
    veio = await cor(p, x, y).catch(() => 'fora da tela')
    if (veio === certo) break
    await p.waitForTimeout(150)
  }
  conferir(veio === certo, `${oque}${veio === certo ? '' : ` (veio ${veio})`}`)
}

const { pagina: ana } = await abrirJogador(navegador, m.codigo, 'Ana', { erros })
const abrir = M.getByLabel('Escolher a imagem do mapa')
await M.keyboard.press('m')
await abrir.setInputFiles(await desenho('vermelho', 700, 700, 70))
await esperar(M, 'o primeiro mapa', () => window.mesaTeste.cena.mapa)
await M.evaluate(() => window.mesaTeste.alterar((c) => (c.grade.tamanho = 70)))
await M.getByRole('button', { name: 'Adicionar ao lado' }).click()
// Quadrados de 100 pontos: o mapa entra menor, para casar com os de 70 da cena.
await abrir.setInputFiles(await desenho('verde', 1000, 1000, 100))
await esperar(M, 'o segundo mapa', () => window.mesaTeste.cena.mapas.length === 1)
const [, segundo] = await mapas()
conferir(Math.abs(segundo[0] - 700) < 3 && Math.abs(segundo[2] - 700) < 5, `o segundo entra ao lado, com quadrados do mesmo tamanho (${segundo})`)
await esperar(ana, 'os dois mapas na tela do jogador', () => document.querySelectorAll('img.fundo').length === 2)
await ver(ana, 520, 520, 'vermelho', 'o jogador vê o primeiro')
await ver(ana, 1230, 520, 'verde', 'e o segundo')
if (pasta) await M.screenshot({ path: `${pasta}/dois-mapas.png` })

// Token e parede em cima do segundo; arrastar o mapa para baixo do primeiro leva os dois.
await M.evaluate(() =>
  window.mesaTeste.alterar((c) => {
    c.paredes.push({ id: 'w', x1: 840, y1: 70, x2: 840, y2: 210, porta: null })
  }),
)
await M.evaluate(() => window.mesaTeste.adicionarToken({ nome: 'Bia' }, 1155, 385))
const naTela = (x, y) =>
  M.evaluate(([x, y]) => {
    const t = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    const r = document.querySelector('.area').getBoundingClientRect()
    return [r.x + t.e + x * t.a, r.y + t.f + y * t.a]
  }, [x, y])
const arrastar = async (de, ate) => {
  const [a, b] = [await naTela(...de), await naTela(...ate)]
  await M.mouse.move(...a)
  await M.mouse.down()
  await M.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 })
  await M.mouse.move(...b, { steps: 4 })
  await M.mouse.up()
}
await arrastar([1220, 520], [520, 1220])
const [, embaixo] = await mapas()
conferir(Math.abs(embaixo[0]) < 5 && Math.abs(embaixo[1] - 700) < 5, `arrastado, fica embaixo do primeiro (${embaixo})`)
let c = await cena()
conferir(Math.abs(c.tokens[0].x - 455) < 2 && Math.abs(c.tokens[0].y - 1085) < 2 && Math.abs(c.paredes[0].y1 - 770) < 2, 'o token e a parede foram junto')
await ver(ana, 520, 1220, 'verde', 'o jogador vê o segundo no lugar novo')

await M.getByRole('button', { name: 'Girar' }).click()
await ver(ana, 520, 880, 'verde escuro', 'girado, o canto escuro vai para a direita')
await M.keyboard.press('Control+z')
await ver(ana, 170, 880, 'verde escuro', 'desfazer volta o giro')

// Mapa à esquerda: as posições andam, e a vista de quem joga fica parada.
const lugarNaTela = () => ana.evaluate(() => document.querySelector('[data-token]').getBoundingClientRect().x)
await ana.waitForTimeout(300)
const antes = await lugarNaTela()
await abrir.setInputFiles(await desenho('azul', 700, 700, 70))
await esperar(M, 'o terceiro mapa', () => window.mesaTeste.cena.mapas.length === 2)
await M.waitForTimeout(300)
await arrastar([1220, 520], [-180, 520])
c = await cena()
conferir(c.origem?.x > 690, 'o mapa à esquerda empurrou a cena')
await esperar(ana, 'a cena nova', () => window.mesaTeste.cena.origem?.x > 690)
await ana.waitForTimeout(300)
conferir(Math.abs((await lugarNaTela()) - antes) < 2, 'na tela de quem joga, nada saiu do lugar')
if (pasta) await M.screenshot({ path: `${pasta}/tres-mapas.png` })

// Névoa: só o que está revelado chega, e o que já foi visto acompanha o mapa.
await M.evaluate(() =>
  window.mesaTeste.alterar((c) => {
    c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 0, y: 0, l: 1050, a: 700 }] }
  }),
)
await esperar(ana, 'o mapa em pedaços', () => window.mesaTeste.cena.mapa.recortado > 0)
await ver(ana, 520, 520, 'azul', 'com névoa, a parte revelada do mapa da esquerda aparece')
await ver(ana, 870, 520, 'vermelho', 'e a do vizinho também')
await ver(ana, 1230, 520, 'coberto', 'o resto fica coberto')
conferir(await ana.evaluate(() => Object.keys(window.mesaTeste.imagens).length === 0), 'os arquivos dos mapas não foram para o jogador')

// Um mapa animado entre eles: vai inteiro, e os parados continuam em pedaços.
await M.evaluate(async () => {
  const s = window.mesaTeste
  const tela = Object.assign(document.createElement('canvas'), { width: 320, height: 320 })
  const g = tela.getContext('2d')
  const gravador = new MediaRecorder(tela.captureStream(20), { mimeType: 'video/webm' })
  const partes = []
  gravador.ondataavailable = (e) => partes.push(e.data)
  gravador.start()
  for (let i = 0; i < 15; i++) {
    g.fillStyle = '#30a040'
    g.fillRect(0, 0, 320, 320)
    await new Promise((ok) => setTimeout(ok, 50))
  }
  await new Promise((ok) => ((gravador.onstop = ok), gravador.stop()))
  const item = await s.guardarNaBiblioteca(new Blob(partes, { type: 'video/webm' }), 'Rio', 'mapa')
  const id = await s.adicionarMapa(item)
  s.alterar((c) => {
    const rio = c.mapas.find((x) => x.id === id)
    Object.assign(rio, { x: 420, y: 420, largura: 210, altura: 210 })
  })
})
await esperar(ana, 'o vídeo no jogador', () => document.querySelector('video.fundo')?.videoWidth === 320)
await ver(ana, 520, 520, 'verde', 'o mapa animado aparece por cima do parado')
await ver(ana, 520, 385, 'azul', 'e o parado continua em volta dele')
await M.evaluate(() => window.mesaTeste.alterar((c) => c.mapas.push(c.mapas.splice(c.mapas.findIndex((x) => !x.video && (x.x ?? 0) === 0 && (x.y ?? 0) === 0), 1)[0])))
await ver(ana, 520, 520, 'azul', 'com o parado por cima, o animado some')

// Recarregar e a cópia de segurança.
await M.waitForTimeout(800)
const guardados = JSON.stringify(await mapas())
await M.reload()
await esperar(M, 'a mesa de volta', () => window.mesaTeste?.mestre && window.mesaTeste.cena.mapas.length === 3)
conferir(JSON.stringify(await mapas()) === guardados, 'depois de recarregar, cada mapa está no lugar')

if (erros.length) falhas.push(...erros)
await navegador.close()
if (falhas.length) throw new Error(falhas.join('\n'))
console.log('mapas: ok')
