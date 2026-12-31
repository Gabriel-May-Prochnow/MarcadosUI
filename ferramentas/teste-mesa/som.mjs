// Sons da mesa: o mestre toca, todos ouvem do mesmo ponto, e cada um tem o próprio volume.
import { abrirJogador, abrirMestre, esperar, playwright } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const fotos = process.argv[2]
/** Guarda cada som criado na página, para poder olhar. */
const espiar = (p) =>
  p.evaluate(() => {
    window.sons = []
    const Som = window.Audio
    window.Audio = class extends Som {
      constructor(url) {
        super(url)
        window.sons.push(this)
      }
    }
  })
const tocando = (p) => p.evaluate(() => window.sons.filter((s) => !s.paused).map((s) => ({ em: s.currentTime, volume: s.volume, loop: s.loop })))

/** WAV mudo de tantos segundos. */
function wav(segundos) {
  const n = 8000 * segundos
  const b = Buffer.alloc(44 + n, 128)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + n, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(8000, 24)
  b.writeUInt32LE(8000, 28)
  b.writeUInt16LE(1, 32)
  b.writeUInt16LE(8, 34)
  b.write('data', 36)
  b.writeUInt32LE(n, 40)
  return b
}

const m = await abrirMestre(navegador, { erros })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina
for (const p of [P, A]) p.setDefaultTimeout(5000), await espiar(p)
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })

await P.keyboard.press('n')
await botao('Sons soltos').click()
await P.getByLabel('Escolher os sons').setInputFiles([
  { name: 'Chuva na mansão.wav', mimeType: 'audio/wav', buffer: wav(60) },
  { name: 'Porta.wav', mimeType: 'audio/x-wav', buffer: wav(2) },
])
await botao('Tocar Chuva na mansão').click()
await esperar(A, 'som no jogador', () => window.sons.some((s) => !s.paused && s.currentTime > 0))
conferir((await tocando(A))[0].loop, 'música recomeça sozinha')
await botao('Tocar Porta').click()
await esperar(A, 'dois sons juntos', () => window.sons.filter((s) => !s.paused).length === 2)
if (fotos) await P.screenshot({ path: `${fotos}/som.png` })
await esperar(P, 'efeito termina e sai da lista', () => window.mesaTeste.sons.length === 1, null, 6000)
conferir((await tocando(A)).length === 1, 'no jogador, sobra só a música')

await P.getByLabel('Volume de Chuva na mansão para todos').fill('0.5')
await esperar(A, 'volume do mestre chega', () => window.sons[0].volume === 0.5)
await botao('Volume do som', A).click()
await A.getByLabel('Volume só para você').fill('0.2')
conferir(Math.abs((await tocando(A))[0].volume - 0.1) < 0.001, 'o volume de cada um conta junto')
if (fotos) await A.screenshot({ path: `${fotos}/som-jogador.png` })

const B = (await abrirJogador(navegador, m.codigo, 'Beto', { erros })).pagina
await esperar(B, 'quem chega depois recebe', () => window.mesaTeste.sons.length === 1 && Object.keys(window.mesaTeste.imagens).length === 1)
const atraso = await B.evaluate(() => Date.now() - window.mesaTeste.sons[0].comecou)
conferir(atraso > 2000, 'quem chega depois pega a música no meio')

await botao('Parar Chuva na mansão').click()
await esperar(A, 'parou no jogador', () => window.sons.every((s) => s.paused))
conferir((await botao('Volume do som', A).count()) === 0, 'sem som, o botão do jogador some')
await P.getByLabel('Escolher os sons').setInputFiles({ name: 'texto.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('nada') })
await P.getByText('Não foi possível abrir o som').waitFor()
conferir(true, 'arquivo que não é som dá um aviso')
await navegador.close()
const graves = erros.filter((e) => !/não consegue tocar|EncodingError/.test(e))
if (graves.length) falhas.push(...graves)
console.log(falhas.length ? `som: ${falhas.length} falha(s)\n${falhas.join('\n')}` : 'som: ok')
process.exit(falhas.length ? 1 : 0)
