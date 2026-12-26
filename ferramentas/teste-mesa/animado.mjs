// Mapa animado (GIF e WebP): o mestre abre, todos veem se mexer, e a névoa continua por cima.
import { abrirJogador, abrirMestre, esperar, playwright } from './apoio.mjs'

// 640 × 480, um quadro vermelho e um azul a cada 200 ms.
const GIF = 'R0lGODlhgALgAYEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAFAAAACwAAAAAgALgAQAI/wABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatzIsaPHjyBDihxJsqTJkyhTqlzJsqXLlzBjypxJs6bNmzhz6tzJs6fPn0CDCh1KtKjRo0iTKl3KtKnTp1CjSp1KtarVq1izat3KtavXr2DDih1LtqzZs2jTql3Ltq3bt3Djyp1Lt67du3jz6t3Lt6/fv4ADCx5MuLDhw4gTK17MuLHjx5AjS55MubLly5gza97MubPnz6BDix5NurTp06hTq17NurXr17Bjy55Nu7bt27hz697Nu7fv38CDCx9OvLjx48iTK1/OvLnz59CjS59Ovbr169iza9/Ovbv37+DDi/8fT768+fPo06tfz769+/fw48ufT7++/fv48+vfz7+///8ABijggAQWaOCBCCao4IIMNujggxBGKOGEFFZo4YUYZqjhhhx26OGHIIYo4ogklmjiiSimqOKKLLbo4oswxijjjDTWaOONOOao44489ujjj0AGKeSQRBZp5JFIJqnkkkw26eSTUEYp5ZRUVmnllVhmqeWWXHbp5ZdghinmmGSWaeaZaKap5ppstunmm3DGKeecdNZp55145qnnnnz26eefgAYq6KCEFmrooYgmquiijDbq6KOQRirppJRWaumlmGaq6aacdurpp6CGKuqopJZq6qmopqrqqqy26uqrsMb/KuustNZq66245qrrrrz26uuvwAYr7LDEFmvsscgmq+yyzDbr7LPQRivttNRWa+212Gar7bbcduvtt+CGK+645JZr7rnopqvuuuy26+678MYr77z01mvvvfjmq+++/Pbr778AByzwwAQXbPDBCCes8MIMN+zwwxBHLPHEFFds8cUYZ6zxxhx37PHHIIcs8sgkl2zyySinrPLKLLfs8sswxyzzzDTXbPPNOOes88489+zzz0AHLfTQRBdt9NFIJ6300kw37fTTUEct9dRUV2311VhnrfXWXHft9ddghy322GSXbfbZaKet9tpst+3223DHLffcdNdt991456333nz3vO3334AHLvjghBdu+OGIJ6744ow37vjjkEcu+eSUV2755ZhnrvnmnHfu+eeghy766KSXbvrpqKeu+uqst+7667DHLvvstNdu++2456777rz37vvvwAcv/PDEF2/88cgnr/zyzDfv/PPQRy/99NRXb/312Gev/fbcd+/99+CHL/745Jdv/vnop6/++uy37/778Mcv//z012///fjnr//+/Pfv//8ADKAAB0jAAhrwgAhMoAIXyMAGOvCBCAoIACH5BAEUAAEALAAAAACAAuABgQAA/wAAAAAAAAAAAAj/AAEIHEiwoMGDCBMqXMiwocOHECNKnEixosWLGDNq3Mixo8ePIEOKHEmypMmTKFOqXMmypcuXMGPKnEmzps2bOHPq3Mmzp8+fQIMKHUq0qNGjSJMqXcq0qdOnUKNKnUq1qtWrWLNq3cq1q9evYMOKHUu2rNmzaNOqXcu2rdu3cOPKnUu3rt27ePPq3cu3r9+/gAMLHky4sOHDiBMrXsy4sePHkCNLnky5suXLmDNr3sy5s+fPoEOLHk26tOnTqFOrXs26tevXsGPLnk27tu3buHPr3s27t+/fwIMLH068uPHjyJMrX868ufPn0KNLn069uvXr2LNr3869u/fv4MOL/x9Pvrz58+jTq1/Pvr379/Djy59Pv779+/jz69/Pv7///wAGKOCABBZo4IEIJqjgggw26OCDEEYo4YQUVmjhhRhmqOGGHHbo4YcghijiiCSWaOKJKKao4oostujiizDGKOOMNNZo44045qjjjjz26OOPQAYp5JBEFmnkkUgmqeSSTDbp5JNQRinllFRWaeWVWGap5ZZcdunll2CGKeaYZJZp5plopqnmmmy26eabcMYp55x01mnnnXjmqeeefPbp55+ABirooIQWauihiCaq6KKMNuroo5BGKumklFZq6aWYZqrpppx26umnoIYq6qiklmrqqaimquqqrLbq6quwxv8q66y01mrrrbjmquuuvPbq66/ABivssMQWa+yxyCar7LLMNuvss9BGK+201FZr7bXYZqvtttx26+234IYr7rjklmvuueimq+667Lbr7rvwxivvvPTWa++9+Oar77789uvvvwAHLPDABBds8MEIJ6zwwgw37PDDEEcs8cQUV2zxxRhnrPHGHHfs8ccghyzyyCSXbPLJKKes8sost+zyyzDHLPPMNNds880456zzzjz37PPPQAct9NBEF2300UgnrfTSTDft9NNQRy311FRXbfXVWGet9dZcd+3112CHLfbYZJdt9tlop6322my37fbbcMct99x012333XjnrffefPe87fffgAcu+OCEF2744YgnrvjijDfu+OOQRy755JRXbvnlmGeu+eacd+7556CHLvropJdu+umop6766qy37vrrsMcu++y012777bjnrvvuvPfu++/ABy/88MQXb/zxyCev/PLMN+/889BHL/301Fdv/fXYZ6/99tx37/334Icv/vjkl2/++einr/767Lfv/vvwxy///PTXb//9+Oev//789+///wAMoAAHSMACGvCACEygAhfIwAY68IEICggAOw=='
const WEBP = 'UklGRtYHAABXRUJQVlA4WAoAAAACAAAAfwIA3wEAQU5JTQYAAAAAAAAAAABBTk1G0gMAAAAAAAAAAH8CAN8BAMgAAAJWUDggugMAADBtAJ0BKoAC4AE+bTaaSaQjIqEgCACADYlpbuF3JgjgH2A/QCR99fRAfgAC42D188Kz9PVM6mhK9VPjnn6eqZ1NCV6qfDrvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHjIu8eMi7x4yLvHbAAD+/3B5f//kFywuuRr//+QH/ID/kB//H4tJvQkg7eJRQomNCprThzDKKOH8t802xK/WnDmGUUcP5b5ptiV+tOHMMok00CAAAEFOTUbQAwAAAAAAAAAAfwIA3wEAyAAAAFZQOCC4AwAAdGwAnQEqgALgAT5tNJNJggAAANiWlu4XcmCOAfYD9AJH319EAC1Sj1sbGrcNM74iQo5MuhfW4aZ3xEhRyZdQFlFXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlXCwiVcLCJVwsIlUwAAP7/vzd///ID//ID//ID/+QH//iF3shmPy5mKJHdvgZRIqjDMxRI7t8DKJFUYZmKJHdvgZRIqjDMxRI7t8DKJFUYZmKJHdvgYkAAAA=='
const arquivo = (name, mimeType, b64) => ({ name, mimeType, buffer: Buffer.from(b64, 'base64') })

const navegador = await playwright().chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}

/** Cores que aparecem num ponto do mapa, olhando a tela várias vezes. */
async function cores(p, x, y) {
  const vistas = new Set()
  for (let i = 0; i < 12; i++) {
    const lugar = await p.evaluate(([x, y]) => {
      const r = document.querySelector('.mapa').getBoundingClientRect()
      const { largura, altura } = window.mesaTeste.cena.mapa
      return { x: r.x + (x / largura) * r.width, y: r.y + (y / altura) * r.height, width: 1, height: 1 }
    }, [x, y])
    const png = (await p.screenshot({ clip: lugar })).toString('base64')
    const [r, , b] = await p.evaluate(async (b64) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
      const g = new OffscreenCanvas(1, 1).getContext('2d')
      g.drawImage(img, 0, 0)
      return [...g.getImageData(0, 0, 1, 1).data]
    }, png)
    vistas.add(r > b + 60 ? 'vermelho' : b > r + 60 ? 'azul' : 'coberto')
    await p.waitForTimeout(70)
  }
  return [...vistas].sort().join(' e ')
}
const MEXE = 'azul e vermelho'

const m = await abrirMestre(navegador, { erros })
const { pagina: ana } = await abrirJogador(navegador, m.codigo, 'Ana', { erros })
const mapaChegou = (oque) => esperar(ana, oque, () => document.querySelector('img.fundo')?.naturalWidth === 640)

await m.pagina.keyboard.press('m')
const abrir = m.pagina.getByLabel('Escolher a imagem do mapa')
await abrir.setInputFiles(arquivo('rio.gif', 'image/gif', GIF))
await mapaChegou('o GIF na tela do jogador')
await m.pagina.keyboard.press('Escape')
conferir((await cores(m.pagina, 320, 100)) === MEXE, 'o GIF se mexe para o mestre')
conferir((await cores(ana, 320, 100)) === MEXE, 'o GIF se mexe para o jogador')
if (process.argv[2]) await m.pagina.screenshot({ path: `${process.argv[2]}/animado.png` })

// Névoa com um pedaço revelado.
await m.pagina.evaluate(() =>
  window.mesaTeste.alterar((c) => {
    c.nevoa.ligada = true
    c.nevoa.areas.push({ id: 'a1', modo: 'revelar', x: 0, y: 0, l: 300, a: 480 })
  }),
)
await esperar(ana, 'a névoa no jogador', () => window.mesaTeste.cena.nevoa.ligada)
await ana.waitForTimeout(500)
conferir((await cores(ana, 150, 100)) === MEXE, 'com névoa, a parte revelada continua se mexendo')
conferir((await cores(ana, 500, 100)) === 'coberto', 'com névoa, o resto fica coberto')

const resultado = await m.pagina.evaluate(async ([gif, webp]) => {
  const s = window.mesaTeste
  const ler = async (b64, tipo) => (await fetch(`data:${tipo};base64,${b64}`)).blob()
  const token = await s.guardarNaBiblioteca(await ler(gif, 'image/gif'), 'Tocha', 'token')
  // O mesmo WebP, primeiro como pista e depois como mapa.
  await s.guardarNaBiblioteca(await ler(webp, 'image/webp'), 'Mar', 'imagem')
  const mar = await s.guardarNaBiblioteca(await ler(webp, 'image/webp'), 'Mar', 'mapa')
  await s.usarMapa(mar)
  // Mapa novo volta a ficar todo coberto.
  s.alterar((c) => c.nevoa.areas.push({ id: 'a2', modo: 'revelar', x: 0, y: 0, l: 300, a: 480 }))
  return { mapa: mar.hash, token: !!token.animada, mar: !!mar.animada, itens: s.biblioteca.length }
}, [GIF, WEBP])
conferir(!resultado.token, 'como token, o GIF vira uma figura parada')
conferir(resultado.mar && resultado.itens === 3, 'imagem já guardada passa a valer como mapa animado')
await esperar(ana, 'a cena com o WebP', (h) => window.mesaTeste.cena.mapa?.imagem === h && window.mesaTeste.imagens[h] && window.mesaTeste.cena.nevoa.areas.length, resultado.mapa)
await mapaChegou('o WebP na tela do jogador')
await ana.waitForTimeout(500)
conferir((await cores(ana, 150, 100)) === MEXE, 'o WebP se mexe para o jogador, com a névoa ligada')

await m.pagina.reload()
await esperar(m.pagina, 'a mesa de volta', () => window.mesaTeste?.mestre && document.querySelector('img.fundo')?.naturalWidth === 640)
conferir((await cores(m.pagina, 150, 100)) === MEXE, 'depois de recarregar, continua se mexendo')

if (erros.length) falhas.push(...erros)
await navegador.close()
if (falhas.length) throw new Error(falhas.join('\n'))
console.log('animado: ok')
