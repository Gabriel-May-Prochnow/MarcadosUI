// A grade isométrica na mesa: formato, encaixe, tokens em pé, régua, sala, névoa e visão, no mestre e num
// jogador no celular. Com uma pasta como argumento, guarda as telas.
import { abrirJogador, abrirMestre, esperar, playwright } from './apoio.mjs'

const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const pasta = process.argv[2]
const foto = (p, nome) => pasta && p.screenshot({ path: `${pasta}/${nome}.png` })
const m = await abrirMestre(navegador, { erros, opcoes: { deviceScaleFactor: 2 } })
const P = m.pagina
P.setDefaultTimeout(8000)
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const token = (nome, p = P) => p.locator('[data-token]').and(p.getByLabel(nome, { exact: true }))
const lugar = (nome, p = P) => p.evaluate((n) => (({ x, y }) => ({ x, y }))(window.mesaTeste.cena.tokens.find((t) => t.nome === n)), nome)
const pausa = (ms = 400) => P.waitForTimeout(ms)
const perto = (a, b, folga = 1) => Math.abs(a.x - b.x) <= folga && Math.abs(a.y - b.y) <= folga
/** Ponto do mapa na tela. */
const naTela = (x, y, p = P) =>
  p.evaluate(([x, y]) => {
    const { left, top, width } = document.querySelector('.area > .mapa').getBoundingClientRect()
    const f = width / window.mesaTeste.cena.mapa.largura
    return { x: left + x * f, y: top + y * f }
  }, [x, y])
const arrastar = async (de, ate) => {
  await P.mouse.move(de.x, de.y)
  await P.mouse.down()
  await P.mouse.move((de.x + ate.x) / 2, (de.y + ate.y) / 2, { steps: 3 })
  await P.mouse.move(ate.x, ate.y, { steps: 3 })
  await P.mouse.up()
}

/** Desenha na página e devolve como arquivo. */
const desenhar = async (nome, largura, altura, pintar) => ({
  name: `${nome}.png`,
  mimeType: 'image/png',
  buffer: Buffer.from(
    await P.evaluate(
      ([l, a, codigo]) => {
        const c = Object.assign(document.createElement('canvas'), { width: l, height: a })
        new Function('g', 'l', 'a', codigo)(c.getContext('2d'), l, a)
        return c.toDataURL('image/png').split(',')[1]
      },
      [largura, altura, pintar],
    ),
    'base64',
  ),
})
// Chão de 12 × 12 losangos de 120 × 60, com a ponta de cima em (760, 160), e duas paredes ao fundo.
const mapa = await desenhar('Salão', 1520, 960, `
  g.fillStyle = '#15171c'; g.fillRect(0, 0, l, a)
  const em = (i, j) => [760 + (i - j) * 60, 160 + (i + j) * 30]
  const forma = (pontos, cor) => { g.beginPath(); pontos.forEach((p) => g.lineTo(...p)); g.closePath(); g.fillStyle = cor; g.fill(); g.strokeStyle = '#0008'; g.stroke() }
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) forma([em(i, j), em(i + 1, j), em(i + 1, j + 1), em(i, j + 1)], (i + j) % 2 ? '#5b4a3d' : '#66543f')
  const alto = ([x, y]) => [x, y - 130]
  for (let i = 0; i < 12; i++) forma([em(i, 0), em(i + 1, 0), alto(em(i + 1, 0)), alto(em(i, 0))], i % 2 ? '#3b3f4a' : '#414653')
  for (let j = 0; j < 12; j++) forma([em(0, j), em(0, j + 1), alto(em(0, j + 1)), alto(em(0, j))], j % 2 ? '#2e323b' : '#333843')
`)
const figura = (cor, brilho) => desenhar('Figura', 200, 340, `
  g.fillStyle = '#111318'; g.beginPath(); g.ellipse(75, 325, 26, 12, 0, 0, 7); g.ellipse(128, 325, 26, 12, 0, 0, 7); g.fill()
  g.fillStyle = '${cor}'; g.beginPath(); g.moveTo(100, 70); g.bezierCurveTo(175, 100, 165, 220, 180, 310); g.lineTo(20, 310); g.bezierCurveTo(35, 220, 25, 100, 100, 70); g.fill()
  g.strokeStyle = '#0009'; g.lineWidth = 6; g.beginPath(); g.moveTo(100, 120); g.lineTo(100, 306); g.stroke()
  g.fillStyle = '${cor}'; g.beginPath(); g.moveTo(100, 4); g.bezierCurveTo(165, 20, 160, 110, 100, 122); g.bezierCurveTo(40, 110, 35, 20, 100, 4); g.fill()
  g.fillStyle = '#08090b'; g.beginPath(); g.ellipse(100, 72, 34, 40, 0, 0, 7); g.fill()
  g.fillStyle = '${brilho}'; g.shadowColor = '${brilho}'; g.shadowBlur = 14; g.beginPath(); g.ellipse(86, 70, 7, 4, .3, 0, 7); g.ellipse(114, 70, 7, 4, -.3, 0, 7); g.fill()
`)

await P.keyboard.press('m')
await P.getByLabel('Escolher a imagem do mapa').setInputFiles(mapa)
await esperar(P, 'mapa', () => window.mesaTeste.cena.mapa)
await P.keyboard.press('Escape')

console.log('Formato e alinhamento')
await botao('Mais').click()
await botao('Grade').click()
const painel = P.getByRole('region', { name: 'Grade' })
await painel.getByLabel('Formato').selectOption({ label: 'Isométrica (losango 2 por 1)' })
await painel.getByLabel('Largura do losango').fill('110')
conferir(Math.abs((await P.evaluate(() => window.mesaTeste.cena.grade.tamanho)) - 110 / Math.SQRT2) < 0.01, 'a largura do losango é a digitada')
await botao('Alinhar à mão').click()
// Bloco de 3 × 3 com a ponta de cima em (760, 280): de 580 a 940 e de 280 a 460.
await arrastar(await naTela(580, 280), await naTela(940, 460))
const grade = await P.evaluate(() => ({ ...window.mesaTeste.cena.grade }))
conferir(Math.abs(grade.tamanho * Math.SQRT2 - 120) < 1, `alinhada à mão: losango de ${(grade.tamanho * Math.SQRT2).toFixed(1)} px`)
await P.evaluate(() => window.mesaTeste.alterar((c) => Object.assign(c.grade, { tamanho: 120 / Math.SQRT2, x: 40, y: 40, metros: 1.5 })))
await P.keyboard.press('Escape')

console.log('Tokens em pé')
/** Meio da casa (i, j). */
const casa = (i, j) => ({ x: 760 + (i - j) * 60, y: 190 + (i + j) * 30 })
for (const [nome, i, j, cor, brilho] of [['Vulto', 2, 4, '#5a1f2b', '#ff5a5a'], ['Ana', 5, 5, '#2b3a55', '#9fd0ff'], ['Bia', 6, 6, '#3c2f52', '#d9a6ff']]) {
  await P.keyboard.press('t')
  await P.locator('input[type=file][accept^="image"]').first().waitFor({ state: 'attached' })
  const antes = await P.evaluate(() => window.mesaTeste.cena.tokens.length)
  await P.locator('.area').evaluate((area, [b64, nome]) => {
    const arquivo = new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], `${nome}.png`, { type: 'image/png' })
    const dados = new DataTransfer()
    dados.items.add(arquivo)
    area.dispatchEvent(new DragEvent('drop', { dataTransfer: dados, bubbles: true, clientX: 640, clientY: 400 }))
  }, [(await figura(cor, brilho)).buffer.toString('base64'), nome])
  await esperar(P, `token ${nome}`, (n) => window.mesaTeste.cena.tokens.length > n, antes)
  await P.evaluate(([nome, p]) => window.mesaTeste.alterar((c) => Object.assign(c.tokens.at(-1), { nome, ...p, pv: { atual: 14, max: 20 }, dono: nome === 'Ana' ? 'Ana' : null })), [nome, casa(i, j)])
  await P.keyboard.press('Escape')
}
await P.evaluate((p) => window.mesaTeste.adicionarToken({ nome: 'Dante' }, p.x, p.y), casa(8, 3))
await pausa()
const caixa = await token('Ana').boundingBox()
const chao = await naTela(casa(5, 5).x, casa(5, 5).y)
conferir(caixa.height > caixa.width * 1.4, `a figura fica em pé (${Math.round(caixa.width)} × ${Math.round(caixa.height)})`)
conferir(caixa.y + caixa.height > chao.y && caixa.y < chao.y - caixa.width, 'os pés ficam no losango dela')
const ordem = await P.evaluate(() => [...document.querySelectorAll('[data-token]')].map((e) => e.getAttribute('aria-label')).join())
conferir(ordem === 'Vulto,Ana,Dante,Bia', `quem está na frente tapa quem está atrás (${ordem})`)
await foto(P, 'mestre')

console.log('Encaixe e régua')
const pega = { x: chao.x, y: chao.y - caixa.height * 0.8 }
const alvo = await naTela(casa(8, 5).x + 14, casa(8, 5).y - 6)
await P.mouse.move(pega.x, pega.y)
await P.mouse.down()
await P.mouse.move(pega.x + 40, pega.y + 20, { steps: 3 })
await P.mouse.move(alvo.x, alvo.y - caixa.height * 0.8, { steps: 3 })
await foto(P, 'arrasto')
await P.mouse.up()
conferir(perto(await lugar('Ana'), casa(8, 5)), 'soltou perto, ficou no meio do losango')
await token('Ana').focus()
await P.keyboard.press('ArrowUp')
await pausa(100)
await P.keyboard.press('ArrowUp')
await pausa(100)
await P.keyboard.press('ArrowLeft')
conferir(perto(await lugar('Ana'), casa(7, 3)), 'as setas andam de casa em casa, sem perder o token')
await P.keyboard.press('Escape')
await P.keyboard.press('r')
const [a, b] = [await naTela(casa(3, 8).x, casa(3, 8).y), await naTela(casa(7, 8).x, casa(7, 8).y)]
await P.mouse.move(a.x, a.y)
await P.mouse.down()
await P.mouse.move(b.x, b.y, { steps: 4 })
conferir(/^4 quadrados · 6 m$/.test(await P.locator('.distancia.propria').innerText()), `a régua conta casas (${await P.locator('.distancia.propria').innerText()})`)
await P.mouse.up()
await P.keyboard.press('Escape')

console.log('Alcance e área')
await P.evaluate((p) => window.mesaTeste.alterar((c) => Object.assign(c.tokens.find((t) => t.nome === 'Ana'), p)), casa(5, 5))
// Na cabeça: a Bia, na frente, tapa o resto.
await token('Ana').click({ position: { x: 30, y: 12 } })
await P.getByRole('group', { name: 'Ver o alcance no mapa' }).getByRole('button', { name: /^Toque/ }).click()
const destacados = await P.evaluate(() => [...document.querySelectorAll('[data-token]:has(.aro)')].map((e) => e.getAttribute('aria-label')).join())
conferir(destacados === 'Bia', `toque pega só quem está no losango vizinho (${destacados})`)
await foto(P, 'alcance')
await P.keyboard.press('Escape')

console.log('Sala pelos losangos')
await P.keyboard.press('p')
await botao('Sala').click()
const canto = (i, j) => naTela(760 + (i - j) * 60, 160 + (i + j) * 30)
await arrastar(await canto(1, 3), await canto(4, 6))
const paredes = await P.evaluate(() => window.mesaTeste.cena.paredes.map((p) => Math.abs((p.y2 - p.y1) / (p.x2 - p.x1))))
conferir(paredes.length === 4 && paredes.every((n) => Math.abs(n - 0.5) < 0.05), `quatro paredes ao longo da grade (${paredes.map((n) => n.toFixed(2))})`)
await P.keyboard.press('Escape')

console.log('Jogadora no celular, com visão e luz')
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros, opcoes: { ...pw.devices['Pixel 7'] } })).pagina
await P.evaluate(() => window.mesaTeste.alterar((c) => {
  Object.assign(c, { visaoLigada: true, escuro: true })
  c.tokens.find((t) => t.nome === 'Ana').luz = 4.5
  c.tokens.find((t) => t.nome === 'Ana').alcance = 0
}))
await pausa(1500)
const vistos = await A.evaluate(() => [...document.querySelectorAll('[data-token]')].map((e) => e.getAttribute('aria-label')).join())
conferir(vistos === 'Ana,Dante,Bia', `quem está atrás da parede não aparece (${vistos})`)
conferir(!(await A.evaluate(() => window.mesaTeste.cena.tokens.some((t) => t.nome === 'Vulto'))), 'e nem chega ao celular dela')
conferir((await token('Ana', A).evaluate((e) => getComputedStyle(e).zIndex)) === '3', 'o escuro atrás não corta a figura')
await P.evaluate(() => window.mesaTeste.alterar((c) => (c.tokens.find((t) => t.nome === 'Ana').fonte = { tipo: 'lanterna', nome: 'Lanterna', metros: c.tokens.find((t) => t.nome === 'Ana').luz ?? 6, abertura: 60, cor: '#fff1c9', rumo: 45 })))
await pausa()
conferir((await P.locator('[data-camada=luz] > *').count()) === 1, 'a lanterna aparece no chão isométrico')
await foto(P, 'isometrica-lanterna')
await foto(A, 'celular')
const doDedo = await token('Ana', A).boundingBox()
await A.touchscreen.tap(doDedo.x + doDedo.width / 2, doDedo.y + doDedo.height * 0.12)
await A.waitForTimeout(300)
conferir(await token('Ana', A).evaluate((e) => e.classList.contains('selecionado')), 'o toque na figura escolhe o token')

console.log('Névoa')
await P.evaluate(() => window.mesaTeste.alterar((c) => (Object.assign(c, { visaoLigada: false, escuro: false }), (c.nevoa.ligada = true))))
await P.keyboard.press('f')
await botao('Pincel').click()
await botao('Casas da grade').click()
const meio = await naTela(casa(6, 6).x, casa(6, 6).y)
await arrastar(await naTela(casa(5, 5).x, casa(5, 5).y), meio)
const area = await P.evaluate(() => window.mesaTeste.cena.nevoa.areas.at(-1))
conferir(area?.ponta === 'dimetricas', 'o pincel pinta losangos inteiros')
await pausa(1000)
conferir((await A.evaluate(() => [...document.querySelectorAll('[data-token]')].map((e) => e.getAttribute('aria-label')).join())) === 'Ana,Bia', 'só aparece quem está nos losangos revelados')
await foto(P, 'nevoa')
await foto(A, 'celular-nevoa')

console.log('Cenário, deitado e vez')
await P.keyboard.press('Escape')
await P.evaluate(() => window.mesaTeste.alterar((c) => (c.nevoa.ligada = false)))
const guardar = async (arquivo, nome, p, mais) => {
  const id = await P.evaluate(
    async ([b64, nome, p]) => {
      const s = window.mesaTeste
      const item = await s.guardarNaBiblioteca(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/png' }), nome, 'token')
      return s.adicionarToken({ nome, imagem: item.hash }, p.x, p.y)
    },
    [arquivo.buffer.toString('base64'), nome, p],
  )
  await P.evaluate(([id, mais]) => window.mesaTeste.alterar((c) => Object.assign(c.tokens.find((t) => t.id === id), mais)), [id, mais])
}
// Caixa de uma casa, já desenhada de lado, e um círculo visto de cima.
const caixote = await desenhar('Caixa', 120, 130, `
  const f = (cor, ...p) => { g.beginPath(); p.forEach((q) => g.lineTo(...q)); g.closePath(); g.fillStyle = cor; g.fill() }
  f('#8a6a43', [60, 0], [120, 30], [60, 60], [0, 30]); f('#5f472b', [0, 30], [60, 60], [60, 130], [0, 100]); f('#73572f', [120, 30], [60, 60], [60, 130], [120, 100])
`)
const simbolo = await desenhar('Símbolo', 200, 200, `
  g.strokeStyle = '#e5484d'; g.lineWidth = 12; g.beginPath(); g.arc(100, 100, 90, 0, 7); g.stroke()
  g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(100 + 90 * Math.sin(i * 2.513), 100 - 90 * Math.cos(i * 2.513)); g.stroke()
`)
await guardar(caixote, 'Caixa', casa(4, 3), { objeto: true })
await guardar(simbolo, 'Símbolo', casa(7, 7), { deitado: true, tamanho: 3 })
await P.evaluate(() => {
  const s = window.mesaTeste
  const id = (n) => s.cena.tokens.find((t) => t.nome === n).id
  s.alterar((c) => {
    c.iniciativa = { rodada: 1, vez: id('Vulto'), ordem: [{ id: id('Vulto'), valor: 9 }] }
  })
})
await pausa(600)
await P.evaluate((p) => window.mesaTeste.alterar((c) => Object.assign(c.tokens.find((t) => t.nome === 'Ana'), p)), casa(3, 2))
await pausa()
const naCaixa = await token('Caixa').boundingBox()
const ponta = await naTela(casa(4, 3).x, casa(4, 3).y + 30)
conferir(Math.abs(naCaixa.y + naCaixa.height - ponta.y) < 2 && Math.abs(naCaixa.x + naCaixa.width / 2 - ponta.x) < 2, 'o objeto encosta na ponta do losango dele')
const deitado = await token('Símbolo').boundingBox()
conferir(Math.abs(deitado.width / deitado.height - 2) < 0.05, 'deitado, fica achatado no chão')
// O alto da caixa cobre as pernas da Ana, que está atrás: o toque ali escolhe a Ana.
const pernas = await naTela(casa(3, 2).x, casa(3, 2).y - 10)
await P.mouse.click(pernas.x, pernas.y)
conferir(await token('Ana').evaluate((e) => e.classList.contains('selecionado')), 'a caixa na frente não segura o toque em quem está atrás')
await P.keyboard.press('Escape')
await P.keyboard.press('Escape')
await foto(P, 'cenario')

conferir(!erros.length, `sem erros na página ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s):\n${falhas.join('\n')}` : '\nTudo certo.')
process.exit(falhas.length ? 1 : 0)
