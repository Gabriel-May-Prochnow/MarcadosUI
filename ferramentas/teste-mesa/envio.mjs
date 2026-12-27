// Envio dos mapas animados numa internet lenta: imagem parada na hora, versão leve, continuar depois de
// uma queda, não baixar de novo e desligar as animações (o mestre para todos, o jogador só no aparelho dele).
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
// Internet lenta de mentira: enquanto `lento`, cada pedaço do mapa animado espera a vez.
await m.pagina.evaluate(() => {
  window.cabecalhos = []
  const { send } = RTCDataChannel.prototype
  const fila = Object.getOwnPropertyDescriptor(RTCDataChannel.prototype, 'bufferedAmount').get
  RTCDataChannel.prototype.send = function (d) {
    if (this.label === 'mapas' && typeof d === 'string') window.cabecalhos.push(JSON.parse(d))
    return send.call(this, d)
  }
  Object.defineProperty(RTCDataChannel.prototype, 'bufferedAmount', {
    get() {
      if (this.label !== 'mapas' || !window.lento) return fila.call(this)
      setTimeout(() => this.dispatchEvent(new Event('bufferedamountlow')), window.lento)
      return 1e9
    },
  })
})
const cabecalhos = () => m.pagina.evaluate(() => window.cabecalhos)

const { hash, original } = await m.pagina.evaluate(async () => {
  // Um mapa em vídeo bem mais pesado do que precisa.
  const tela = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 })
  const g = tela.getContext('2d')
  const pequena = new OffscreenCanvas(320, 180).getContext('2d')
  const gravador = new MediaRecorder(tela.captureStream(30), { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 60_000_000 })
  const partes = []
  gravador.ondataavailable = (e) => partes.push(e.data)
  const fim = new Promise((ok) => (gravador.onstop = ok))
  gravador.start()
  for (let quadro = 0; quadro < 300; quadro++) {
    const ruido = pequena.createImageData(320, 180)
    const v = new Uint32Array(ruido.data.buffer)
    for (let i = 0; i < v.length; i++) v[i] = 0xff000000 | (Math.random() * 0xffffff)
    pequena.putImageData(ruido, 0, 0)
    g.drawImage(pequena.canvas, 0, 0, 1280, 720)
    await new Promise(requestAnimationFrame)
  }
  gravador.stop()
  await fim
  const s = window.mesaTeste
  const item = await s.guardarNaBiblioteca(new Blob(partes, { type: 'video/webm' }), 'Mar', 'mapa')
  return { hash: item.hash, original: new Blob(partes).size }
})
console.log(`  vídeo de ${(original / 1e6).toFixed(1)} MB`)
await esperar(m.pagina, 'a versão leve ficar pronta', () => !window.mesaTeste.preparandoMapa, null, 60_000)

const ana = await abrirJogador(navegador, m.codigo, 'Ana', { erros })
await m.pagina.evaluate(async (h) => {
  window.lento = 25
  const s = window.mesaTeste
  await s.usarMapa(s.biblioteca.find((b) => b.hash === h))
}, hash)
const voltar = async (p) => {
  await p.reload()
  await p.getByRole('button', { name: 'Entrar na mesa' }).click()
  await esperar(p, 'a volta do jogador', () => window.mesaTeste?.situacao === 'conectado', null, 30_000)
}
const temPrevia = (p) => esperar(p, 'a imagem parada', () => document.querySelector('img.fundo')?.naturalWidth > 0)
const seMexe = (p) => p.evaluate(async () => {
  const v = document.querySelector('video.fundo')
  const antes = v?.currentTime
  await new Promise((ok) => setTimeout(ok, 400))
  return !!v && v.currentTime !== antes
})
const chegou = (p, tempo) => esperar(p, 'o mapa animado chegar', (h) => window.mesaTeste.imagens[h] && document.querySelector('video.fundo')?.readyState >= 3, hash, tempo)

await temPrevia(ana.pagina)
conferir(!(await ana.pagina.evaluate((h) => window.mesaTeste.imagens[h], hash)), 'a imagem parada aparece antes de a animação chegar')
await esperar(ana.pagina, 'o quanto falta', () => document.querySelector('.animando')?.textContent.includes('%'))
if (pasta) await ana.pagina.screenshot({ path: `${pasta}/envio-chegando.png` })
// Uma figura pedida no meio do envio não espera o mapa.
const figura = await m.pagina.evaluate(async () => {
  const s = window.mesaTeste
  const tela = new OffscreenCanvas(200, 200)
  tela.getContext('2d').fillRect(0, 0, 200, 200)
  const { hash } = await s.guardarNaBiblioteca(await tela.convertToBlob(), 'Figura', 'token')
  await s.adicionarToken({ nome: 'Figura', imagem: hash }, 300, 300)
  return hash
})
await esperar(ana.pagina, 'a figura do token', (h) => window.mesaTeste.imagens[h], figura, 4000)
conferir(!(await ana.pagina.evaluate((h) => window.mesaTeste.imagens[h], hash)), 'a figura de um token passa na frente do mapa animado')

// Cai no meio: recarregar a página é o pior caso.
await esperar(ana.pagina, 'mais da metade do mapa', (h) => window.mesaTeste.recebendo[h] > 0.6, hash, 40_000)
await voltar(ana.pagina)
await temPrevia(ana.pagina)
await chegou(ana.pagina, 40_000)
const [primeiro, segundo] = await cabecalhos()
conferir(primeiro.tamanho < original * 0.7, `vai a versão leve (${(primeiro.tamanho / 1e6).toFixed(1)} MB)`)
if (!segundo?.desde) console.log(await cabecalhos())
conferir(segundo?.desde > 0 && segundo.versao === primeiro.versao, `depois da queda, continua de onde parou (${Math.round((100 * segundo?.desde) / primeiro.tamanho)}%)`)
conferir(await seMexe(ana.pagina), 'o mapa se mexe depois de juntar as partes')

// Entrar de novo não baixa nada.
await m.pagina.evaluate(() => (window.lento = 0))
await voltar(ana.pagina)
await chegou(ana.pagina, 20_000)
conferir((await cabecalhos()).length === 2, 'ao entrar de novo, o mapa vem do aparelho')

// Só a Ana desliga.
const beto = await abrirJogador(navegador, m.codigo, 'Beto', { erros, opcoes: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } })
await chegou(beto.pagina)
const chave = async (p, nome) => {
  const caixa = p.getByLabel(nome, { exact: true })
  if (!(await caixa.isVisible())) await p.getByRole('button', { name: /^Quem está na mesa/ }).first().click()
  return caixa
}
const daAna = await chave(ana.pagina, 'Mapas animados se mexem')
await daAna.uncheck()
await esperar(ana.pagina, 'o mapa parado da Ana', () => !document.querySelector('video.fundo') && document.querySelector('img.fundo')?.naturalWidth)
conferir(await seMexe(beto.pagina), 'desligar no aparelho da Ana não muda o do Beto')
if (pasta) await ana.pagina.screenshot({ path: `${pasta}/envio-jogador.png` })
await daAna.check()
await chegou(ana.pagina)
conferir((await cabecalhos()).length === 3, 'ligar de novo não baixa outra vez')

// O mestre desliga para todos.
const doMestre = await chave(m.pagina, 'Mapas animados se mexem para os jogadores')
await doMestre.uncheck()
for (const p of [ana.pagina, beto.pagina]) await esperar(p, 'o mapa parado', () => !document.querySelector('video.fundo') && document.querySelector('img.fundo')?.naturalWidth)
conferir(await seMexe(m.pagina), 'com tudo desligado, o mapa continua se mexendo para o mestre')
conferir(await daAna.isDisabled(), 'o jogador vê que foi o mestre que desligou')
if (pasta) await m.pagina.screenshot({ path: `${pasta}/envio-mestre.png` })
const caio = await abrirJogador(navegador, m.codigo, 'Caio', { erros })
await temPrevia(caio.pagina)
conferir((await cabecalhos()).length === 3, 'quem entra com tudo desligado recebe só a imagem parada')
await m.pagina.reload()
await esperar(m.pagina, 'a mesa de volta', () => window.mesaTeste?.mestre && document.querySelector('video.fundo'), null, 20_000)
conferir(await m.pagina.evaluate(() => !window.mesaTeste.animacoes), 'a escolha do mestre continua depois de recarregar')
await m.pagina.evaluate(() => window.mesaTeste.mudarAnimacoes(true))
await chegou(caio.pagina, 40_000)
conferir(await seMexe(caio.pagina), 'ligar de novo manda a animação para quem não tinha')

if (erros.length) falhas.push(...erros)
await navegador.close()
if (falhas.length) throw new Error(falhas.join('\n'))
console.log('envio: ok')
