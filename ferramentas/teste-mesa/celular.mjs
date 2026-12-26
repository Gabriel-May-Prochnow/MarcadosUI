// A mesa do mestre no celular: tudo cabe na tela e dois dedos dão zoom com qualquer ferramenta ligada.
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const { defaultBrowserType: _, ...celular } = pw.devices['iPhone 13']
const m = await abrirMestre(navegador, { erros, opcoes: { ...celular, viewport: { width: 360, height: 640 } } })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros, opcoes: { ...celular } })).pagina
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

const foto = async (nome, p = P) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const toqueEm = async (c, p) => {
  const cdp = await c.newCDPSession(p)
  return (type, ...pontos) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pontos.map(([x, y], id) => ({ x, y, id })) })
}
/** O que sai da tela ou é pequeno demais para o dedo. */
const ruins = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('.cartao-mesa, .cartao-mesa :is(button, select, input:not([type=checkbox], [type=range], .sr-only)), .avisos button')]
      .filter((e) => {
        const r = e.getBoundingClientRect()
        return r.width && (r.left < 0 || r.right > innerWidth || (!e.matches('.cartao-mesa') && r.height < 34))
      })
      .map((e) => e.ariaLabel || e.textContent.trim().slice(0, 40)),
  )

await P.evaluate(async () => {
  const s = window.mesaTeste
  for (const [nome, x] of [['Ana', 245], ['Zumbi de Sangue', 385], ['Delegado', 525]]) await s.adicionarToken({ nome, imagem: null }, x, 525)
  s.alterar((c) => {
    c.tokens[0].dono = 'Ana'
    for (const t of c.tokens) t.pv = { atual: 12, max: 20 }
    c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 0, y: 0, l: 2100, a: 1400 }] }
    c.iniciativa = { rodada: 1, vez: c.tokens[0].id, ordem: c.tokens.map((t, i) => ({ id: t.id, valor: 20 - i })) }
    c.pinos.push({ id: 'p1', x: 700, y: 700, titulo: 'Porão', texto: 'O que se vê:\n- sangue', segredo: 'Tem alguém', visivel: true, imagem: null, cena: null, avisar: 3 })
  })
})

await parte('Painéis do mestre', async () => {
  for (const nome of ['Mapa', 'Token', 'Grade', 'Névoa', 'Paredes', 'Desenho', 'Área', 'Iniciativa', 'Dados', 'Imagem', 'Diário', 'Pinos']) {
    await botao('Ferramentas').tap()
    if (nome === 'Mapa') await foto('celular-menu')
    await botao(nome).tap()
    await pausa(80)
    const r = await ruins(P)
    conferir(!r.length, `${nome}: cabe na tela ${r}`)
    await foto(`celular-${nome}`)
    await tecla('Escape')
  }
  await P.locator('[data-token][aria-label=Delegado]').tap()
  await pausa(80)
  const r = await ruins(P)
  conferir(!r.length, `cartão do token ${r}`)
  await foto('celular-token')
  await tecla('Escape')
  await botao('Quem está na mesa').tap()
  await foto('celular-pessoas')
  const q = await ruins(P)
  conferir(!q.length, `quem está na mesa ${q}`)
})

await parte('Dois dedos com cada ferramenta', async () => {
  const toque = await toqueEm(m.contexto, P)
  const vista = () => P.evaluate(() => getComputedStyle(document.querySelector('.mapa')).transform)
  const resumo = async () => {
    const c = await cena()
    return [c.paredes, c.luzes, c.nevoa.areas, c.desenhos, c.efeitos, c.pinos].map((l) => l.length).join()
  }
  for (const nome of ['Névoa', 'Paredes', 'Desenho', 'Área', 'Régua', 'Selecionar', 'Pinos']) {
    await botao('Ferramentas').tap()
    await botao(nome).tap()
    await pausa(80)
    const [antes, v] = [await resumo(), await vista()]
    await toque('touchStart', [200, 220])
    await toque('touchMove', [190, 230])
    await toque('touchStart', [190, 230], [260, 280])
    await toque('touchMove', [150, 180], [300, 320])
    await toque('touchEnd')
    await pausa(80)
    if ((await resumo()) !== antes || (await vista()) === v) (await foto(`celular-dedos-${nome}`), console.log(antes, await resumo(), v, await vista()))
    conferir((await resumo()) === antes && (await vista()) !== v, `${nome}: dá zoom e não marca nada`)
    await tecla('Escape')
  }
})

await parte('Jogador acha o personagem dele', async () => {
  // Mapa largo numa tela em pé: inteiro, os quadrados ficam miúdos demais para o dedo.
  const { buffer } = await mapaDeTeste(P, 2100, 1400)
  await P.evaluate(async (b64) => {
    const s = window.mesaTeste
    await s.usarMapa(await s.guardarNaBiblioteca(await (await fetch(`data:image/png;base64,${b64}`)).blob(), 'Largo', 'mapa'))
    s.alterar((c) => (c.nevoa.ligada = false))
  }, buffer.toString('base64'))
  const ana = (await cena()).tokens.find((t) => t.nome === 'Ana')
  const noMeio = async () => {
    const [x, y] = await naTela(A, ana.x, ana.y)
    const { width, height } = A.viewportSize()
    return Math.abs(x - width / 2) < 3 && Math.abs(y - height / 2) < 3
  }
  await pausa(1200)
  conferir(await noMeio(), 'o mapa abre no personagem dele')
  await botao('Ver o mapa inteiro', A).tap()
  conferir(!(await noMeio()), 'o mapa inteiro continua a um toque')
  await botao('Achar meu personagem', A).tap()
  conferir(await noMeio(), 'o botão leva até o personagem')
  await botao('Ver o mapa inteiro', A).tap()
  await botao('Fechar o painel', A).tap()
  await botao('É a sua vez!', A).tap()
  conferir(await noMeio(), 'o aviso da vez também')
  await foto('celular-achar', A)
  await A.locator('[data-token][aria-label=Ana]').tap()
  const cartao = await A.locator('.cartao-mesa').last().boundingBox()
  conferir((await A.locator('[data-token][aria-label=Ana]').boundingBox()).y + 40 < cartao.y, 'o cartão não cobre o token tocado')
  await tecla('Escape', A)
  await botao('Ver o mapa inteiro', A).tap()
})

await parte('Jogador', async () => {
  await A.locator('[data-token][aria-label=Delegado]').tap()
  await A.getByText('Alvo: Delegado').waitFor()
  await foto('celular-vez', A)
  const daBarra = await ruins(A)
  conferir(!daBarra.length, `barra da vez ${daBarra}`)
  await A.locator('[data-token][aria-label=Delegado]').tap()
  await botao('Deixar de mirar', A).waitFor()
  await pausa(300)
  await foto('celular-mirar', A)
  const r = await ruins(A)
  conferir(!r.length, `cartão de quem é mirado ${r}`)
  await A.locator('[data-token][aria-label=Ana]').tap()
  await foto('celular-meu-token', A)
})

console.log(erros.length ? `Erros no console:\n${erros.join('\n')}` : 'Sem erros no console')
await navegador.close()
if (falhas.length || erros.length) {
  console.log(`${falhas.length} falha(s)`)
  process.exit(1)
}
console.log('Tudo certo')
process.exit(0)
