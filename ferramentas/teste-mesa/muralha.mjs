// Luz, portas, paredes e névoa na tela de verdade: o mestre e dois jogadores passam por dezenas de cenas, e a
// tela de cada um é comparada, ponto a ponto, com o gabarito de `src/lib/mesa/bancada.ts`.
// `node ferramentas/teste-mesa/muralha.mjs [pasta das fotos]`, com os emuladores ligados. CENAS = quantas sorteadas.
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const CENAS = Number(process.env.CENAS ?? 40)
const navegador = await playwright().chromium.launch()
const erros = []
const falhas = []
let certas = 0
const conferir = (certo, oque) => {
  if (certo) certas++
  else falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const m = await abrirMestre(navegador, { erros, opcoes: { viewport: { width: 1600, height: 900 } } })
const P = m.pagina
const abrir = async (nome) => (await abrirJogador(navegador, m.codigo, nome, { erros })).pagina
const [A, B] = await Promise.all([abrir('Ana'), abrir('Beto')])
for (const p of [P, A, B]) p.setDefaultTimeout(5000)

const cena = (p = P) => p.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
const alterar = (fn, arg) => P.evaluate(([fn, arg]) => window.mesaTeste.alterar((c) => (0, eval)(`(${fn})`)(c, arg)), [String(fn), arg])
const pausa = (ms = 300) => P.waitForTimeout(ms)
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const foto = async (nome, p) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const naTela = (p, x, y) =>
  p.evaluate(([x, y]) => {
    const t = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    return [x * t.a + t.e, y * t.d + t.f]
  }, [x, y])
async function arrastar(p, ...pontos) {
  await p.mouse.move(...(await naTela(p, ...pontos[0])))
  await p.mouse.down()
  for (const q of pontos.slice(1)) await p.mouse.move(...(await naTela(p, ...q)), { steps: 8 })
  await p.mouse.up()
}
const onde = async (id, p = P) => (await cena(p)).tokens.filter((t) => t.id === id).map((t) => `${Math.round(t.x)},${Math.round(t.y)}`)[0]

/** Compara a tela com o que deveria aparecer para `olhos`; devolve uma lista do que está errado. */
function conferirTela([completa, olhos]) {
  return import('/src/lib/mesa/bancada.ts').then(({ gabarito, telaDe }) => {
    const { largura, altura } = completa.mapa
    const camadas = ['nevoa', 'visao'].flatMap((nome) => {
      const figura = document.querySelector(`[data-camada=${nome}] > *`)
      if (!figura) return document.querySelector(`[data-camada=${nome}]`) ? [null] : []
      const g = Object.assign(document.createElement('canvas'), { width: largura, height: altura }).getContext('2d', { willReadFrequently: true })
      // 4 = SOBRA de telas.ts.
      g.drawImage(figura, -4, -4, largura + 8, altura + 8)
      return [g.getImageData(0, 0, largura, altura).data]
    })
    const escuro = (x, y) => Math.max(0, ...camadas.map((c) => (c ? c[(Math.floor(y) * largura + Math.floor(x)) * 4 + 3] : 255)))
    const certo = gabarito(completa, olhos)
    const erradas = []
    // Longe das bordas, e também dos riscos de sombra fininhos.
    const VOLTA = [2, 5].flatMap((d) => [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d], [d, -d], [-d, -d]])
    for (let y = 9; y < altura; y += 18) {
      for (let x = 11; x < largura; x += 18) {
        const ve = certo({ x, y })
        if (VOLTA.some(([dx, dy]) => certo({ x: x + dx, y: y + dy }) !== ve)) continue
        const e = escuro(x, y)
        if (ve ? e > 40 : e < (completa.lembrarVisto ? 120 : 215)) erradas.push(`${x},${y} ${ve ? 'devia aparecer' : 'devia estar coberto'} (${e})`)
      }
    }
    const naTela = [...document.querySelectorAll('[data-token]')].map((t) => t.dataset.token).sort().join()
    const devia = telaDe(completa, olhos).tokens.sort().join()
    if (naTela !== devia) erradas.push(`tokens ${naTela || 'nenhum'}, deviam ser ${devia || 'nenhum'}`)
    return erradas
  })
}
/** Quem cada um usa para enxergar: os tokens dele ou, sem nenhum, todos os que têm dono. */
const olhosDe = (c, nome) => {
  const seus = c.tokens.filter((t) => t.dono === nome && !t.oculto)
  return (seus.length ? seus : c.tokens.filter((t) => t.dono && !t.oculto)).map((t) => t.id)
}
/** Dá um tempo para a tela chegar lá: rede, conta e figura nova levam uns décimos de segundo. */
async function telaCerta(p, nome) {
  let r = []
  for (let vez = 0; vez < 12; vez++) {
    await pausa(120)
    const c = await cena()
    r = await p.evaluate(conferirTela, [c, olhosDe(c, nome)])
    if (r.length <= 1 && !r.some((e) => e.startsWith('tokens'))) return []
  }
  return r
}
async function telasCertas(oque) {
  const [a, b] = await Promise.all([telaCerta(A, 'Ana'), telaCerta(B, 'Beto')])
  if (a.length || b.length) await Promise.all([foto(`falha-${falhas.length}-ana`, A), foto(`falha-${falhas.length}-beto`, B), foto(`falha-${falhas.length}-mestre`, P)])
  conferir(!a.length && !b.length, a.length || b.length ? `${oque}: Ana ${a.length} (${a.slice(0, 3).join('; ')}), Beto ${b.length} (${b.slice(0, 3).join('; ')})` : oque)
}
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    await foto('falha', P)
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
  }
}

await P.keyboard.press('m')
await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P, 1280, 640, 80))
await esperar(P, 'mapa na mesa', () => !!window.mesaTeste.cena.mapa)
await P.keyboard.press('Escape')
await alterar((c) => {
  Object.assign(c.mapa, { largura: 1280, altura: 640 })
  Object.assign(c.grade, { tamanho: 80, x: 0, y: 0, metros: 1, visivel: false, encaixar: true })
  Object.assign(c, { visaoLigada: true, lembrarVisto: false })
})
await Promise.all([A, B].map((p) => esperar(p, 'o mapa no jogador', () => window.mesaTeste.cena.mapa?.recortado && window.mesaTeste.pedacos)))

await parte('Cenas sorteadas', async () => {
  let ruins = 0
  for (let semente = 1; semente <= CENAS; semente++) {
    const nova = await P.evaluate((s) => import('/src/lib/mesa/bancada.ts').then(({ cenaSorteada }) => {
      const { cena, tipo } = cenaSorteada(s)
      cena.tokens.forEach((t, i) => Object.assign(t, { id: `${t.id}${s}`, jogadorMove: false, dono: [`Ana`, `Beto`][i] ?? null }))
      return { tipo, ...Object.fromEntries(['tokens', 'paredes', 'luzes', 'nevoa', 'escuro'].map((k) => [k, cena[k]])) }
    }), semente)
    const { tipo, ...partes } = nova
    await alterar((c, partes) => Object.assign(c, partes), partes)
    const antes = falhas.length
    await telasCertas(`cena ${semente} (${tipo}${nova.escuro ? ', escura' : ''}${nova.nevoa.ligada ? ', com névoa' : ''})`)
    ruins += falhas.length - antes
    if (ruins >= 5) break
  }
})

/** Duas salas com uma porta no meio; a Ana e o Beto na da esquerda, o Orc na da direita. */
const duasSalas = (extra = {}) =>
  P.evaluate((extra) => import('/src/lib/mesa/bancada.ts').then(({ casa, luz, parede, token }) => {
    const porta = { ...parede(640, 240, 640, 320, 'fechada'), id: 'porta' }
    window.mesaTeste.alterar((c) => Object.assign(c, {
      tokens: [token('ana', casa(3, 3), { nome: 'Ana', dono: 'Ana' }), token('beto', casa(2, 6), { nome: 'Beto', dono: 'Beto' }), token('orc', casa(11, 3), { nome: 'Orc', jogadorMove: false })],
      paredes: [parede(640, 0, 640, 240), porta, parede(640, 320, 640, 640), parede(320, 400, 640, 400)],
      luzes: extra.escuro ? [luz(casa(11, 3), 3)] : [],
      nevoa: { ligada: false, areas: [] }, escuro: false, visaoLigada: true, lembrarVisto: false, paredesSeguram: true, ...extra,
    }))
  }), extra)
const porta = (estado) => alterar((c, estado) => (c.paredes.find((p) => p.id === 'porta').porta = estado), estado)

await parte('Portas, com a tela acompanhando', async () => {
  await duasSalas()
  await telasCertas('porta fechada')
  for (let vez = 1; vez <= 3; vez++) {
    await porta('aberta')
    await telasCertas(`abriu (${vez})`)
    await porta('fechada')
    await telasCertas(`fechou (${vez})`)
  }
  await P.keyboard.press('Control+z')
  await telasCertas('desfazer abre de novo')
  conferir((await cena()).paredes.find((p) => p.id === 'porta').porta === 'aberta', 'a porta está aberta')
  await P.keyboard.press('Control+y')
  await telasCertas('refazer fecha')
  // Depressa, sem esperar a tela de ninguém.
  for (let i = 0; i < 9; i++) await porta(i % 2 ? 'fechada' : 'aberta')
  await telasCertas('abrir e fechar depressa')
})

await parte('Andando com a tocha', async () => {
  await duasSalas({ escuro: true })
  await alterar((c) => (c.tokens.find((t) => t.id === 'ana').luz = 2))
  await telasCertas('no escuro, com a tocha')
  await arrastar(A, [280, 280], [440, 280], [600, 280])
  await pausa(400)
  conferir((await onde('ana')) === '600,280' && (await onde('ana', A)) === '600,280', `a Ana foi até a porta (${await onde('ana')})`)
  await telasCertas('a luz foi junto, nas duas telas')
  await arrastar(A, [600, 280], [760, 280], [920, 280])
  await pausa(500)
  conferir(Number((await onde('ana')).split(',')[0]) < 640, `a porta fechada segura (${await onde('ana')})`)
  await telasCertas('parada na porta fechada')
  await porta('aberta')
  await telasCertas('a porta abre com ela na frente')
  const [x, y] = (await onde('ana', A)).split(',').map(Number)
  await arrastar(A, [x, y], [760, 280], [840, 280])
  await pausa(500)
  conferir((await onde('ana')) === '840,280', `passou pela porta (${await onde('ana')})`)
  await telasCertas('do outro lado')
  await porta('fechada')
  await telasCertas('a porta fecha atrás dela')
  for (const t of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowUp']) await A.keyboard.press(t)
  await pausa(500)
  await telasCertas(`com as setas (${await onde('ana')})`)
})

await parte('Durante o arrasto', async () => {
  await duasSalas()
  await porta('aberta')
  await telasCertas('antes')
  await A.mouse.move(...(await naTela(A, 280, 280)))
  await A.mouse.down()
  for (const q of [[600, 280], [680, 280], [760, 200], [760, 80]]) await A.mouse.move(...(await naTela(A, ...q)), { steps: 6 })
  await pausa(700)
  // Ainda com o token na mão: a vista é a de onde ela saiu.
  const parada = await cena()
  Object.assign(parada.tokens.find((t) => t.id === 'ana'), { x: 280, y: 280 })
  const r = (await A.evaluate(conferirTela, [parada, ['ana']])).filter((e) => !e.startsWith('tokens'))
  conferir(r.length <= 1, `com o token na mão, não espia o outro lado (${r.length})`)
  await A.mouse.up()
  await telasCertas('ao soltar, vê de lá')
})

await parte('Aparelho ocupado', async () => {
  // Com pouco descanso, o navegador leva segundos para transformar a tela em imagem.
  await duasSalas()
  await telasCertas('antes')
  await A.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (...a) { setTimeout(() => original.apply(this, a), 5000) }
    window.voltarAoNormal = () => (HTMLCanvasElement.prototype.toBlob = original)
  })
  await porta('aberta')
  await telasCertas('a porta abre na hora, mesmo com a imagem atrasada')
  await porta('fechada')
  await telasCertas('e fecha na hora')
  await A.evaluate(() => window.voltarAoNormal())
  await esperar(A, 'a imagem no lugar da tela', () => document.querySelector('[data-camada=visao] > img'), null, 15_000)
  await telasCertas('a imagem atrasada chega certa')
})

await parte('Lembrar o que já viu', async () => {
  await duasSalas({ lembrarVisto: true })
  await porta('aberta')
  await pausa(900)
  await porta('fechada')
  await pausa(900)
  const alfa = (p, x, y) => p.evaluate(([x, y]) => {
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')
    g.drawImage(document.querySelector('[data-camada=visao] > *'), -(x + 4), -(y + 4), 1288, 648)
    return g.getImageData(0, 0, 1, 1).data[3]
  }, [x, y])
  const [viu, nunca, agora] = [await alfa(A, 1000, 280), await alfa(A, 1000, 40), await alfa(A, 200, 200)]
  conferir(viu > 140 && viu < 180 && nunca > 250 && agora === 0, `já visto apagado, nunca visto escuro, à vista claro (${viu}, ${nunca}, ${agora})`)
  conferir(!(await A.locator('[data-token=orc]').count()), 'o Orc não fica na lembrança')
})

await parte('Cair e voltar, outra cena e ver como os jogadores', async () => {
  await duasSalas({ escuro: true })
  await porta('aberta')
  await telasCertas('antes de cair')
  await A.reload()
  await A.getByRole('button', { name: 'Entrar na mesa' }).click({ timeout: 3000 }).catch(() => {})
  await esperar(A, 'a Ana volta', () => window.mesaTeste?.situacao === 'conectado' && window.mesaTeste.cena.tokens.length, null, 30_000)
  await telasCertas('depois de recarregar a página')
  const primeira = await P.evaluate(() => window.mesaTeste.cenaId)
  await P.evaluate(() => window.mesaTeste.criarCena('Outra'))
  await pausa(400)
  await P.evaluate((id) => window.mesaTeste.trocarCena(id), primeira)
  await telasCertas('o mestre foi preparar outra cena e voltou')
  await botao('Mais').click()
  await botao('Ver como os jogadores').click()
  for (const nome of ['Ana', 'Beto']) {
    await P.getByLabel('Você está vendo como').selectOption(nome)
    let r = []
    for (let vez = 0; vez < 10; vez++) {
      await pausa(120)
      const c = await cena()
      r = await P.evaluate(conferirTela, [c, olhosDe(c, nome)])
      if (r.length <= 1) break
    }
    conferir(r.length <= 1, `o mestre vendo como ${nome} (${r.slice(0, 3).join('; ')})`)
  }
  await botao('Voltar').click()
})

await parte('Um sem token, token escondido e luz escondida', async () => {
  await duasSalas()
  await alterar((c) => (c.tokens = c.tokens.filter((t) => t.id !== 'beto')))
  await telasCertas('sem token, o Beto vê pelos olhos da Ana')
  await alterar((c) => Object.assign(c.tokens.find((t) => t.id === 'ana'), { oculto: true }))
  await pausa(500)
  const c = await cena()
  const r = await B.evaluate(conferirTela, [c, []])
  conferir(r.length <= 1, `sem ninguém no mapa, tudo coberto (${r.slice(0, 2).join('; ')})`)
  await duasSalas({ escuro: true })
  await alterar((c) => Object.assign(c.tokens.find((t) => t.id === 'orc'), { x: 360, y: 280, luz: 4, oculto: true }))
  await telasCertas('a tocha de um token escondido não acende nada')
  await alterar((c) => Object.assign(c.tokens.find((t) => t.id === 'orc'), { oculto: false }))
  await telasCertas('quando ele aparece, clareia')
})

await parte('Névoa e visão juntas', async () => {
  await duasSalas()
  await porta('aberta')
  await alterar((c) => (c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 0, y: 0, l: 720, a: 640 }] }))
  await telasCertas('a porta aberta dá na névoa')
  await alterar((c) => c.nevoa.areas.push({ modo: 'revelar', pontos: [880, 280, 1000, 280], largura: 160, ponta: 'casas' }))
  await telasCertas('revelou onde o Orc está')
  await alterar((c) => c.nevoa.areas.push({ modo: 'cobrir', pontos: [880, 280, 880, 281], largura: 200, ponta: 'losango' }))
  await telasCertas('cobriu com losango por cima')
  await alterar((c) => (c.visaoLigada = false))
  await telasCertas('só a névoa')
  await alterar((c) => (c.nevoa = { ligada: false, areas: [] }))
  await pausa(500)
  conferir((await A.locator('[data-token]').count()) === 3 && !(await A.locator('[data-camada]').count()), 'sem névoa e sem visão, tudo aparece')
})

await foto('fim', A)
console.log(erros.length ? `Erros nas páginas:\n${erros.join('\n')}` : 'Sem erros nas páginas.')
console.log(`${certas} conferências certas, ${falhas.length} falha(s)`)
await navegador.close()
process.exit(falhas.length || erros.length ? 1 : 0)
