// Cada ferramenta da mesa pela tela, como uma pessoa usaria: mestre e jogadora no computador e no
// celular. Depois de cada parte, a cena precisa continuar valendo no esquema.
import { readFileSync } from 'node:fs'
import { abrirJogador, abrirMestre, esperar, gravar, mapaDeTeste, playwright } from './apoio.mjs'

const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const m = await abrirMestre(navegador, { erros })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina
for (const p of [P, A]) p.setDefaultTimeout(5000)

const cena = (p = P) => p.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
const alterar = (fn) => P.evaluate(`window.mesaTeste.alterar(${fn})`)
const vistos = (p = A) => p.evaluate(() => [...document.querySelectorAll('[data-token]')].map((e) => e.ariaLabel).join())
const vista = (p) => p.evaluate(() => document.querySelector('.mapa').style.transform)
const pausa = (ms = 200) => P.waitForTimeout(ms)
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const tecla = (t, p = P) => p.keyboard.press(t)
const escolha = (rotulo) => P.locator('.cartao-mesa label').filter({ hasText: new RegExp(`^\\s*${rotulo}`) }).locator('select')
/** Ponto do mapa → ponto da tela. */
const naTela = (p, x, y) =>
  p.evaluate(([x, y]) => {
    const t = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    return [x * t.a + t.e, y * t.d + t.f]
  }, [x, y])
const clicar = async (p, x, y) => p.mouse.click(...(await naTela(p, x, y)))
async function arrastar(p, x1, y1, x2, y2) {
  await p.mouse.move(...(await naTela(p, x1, y1)))
  await p.mouse.down()
  await p.mouse.move(...(await naTela(p, x2, y2)), { steps: 6 })
  await p.mouse.up()
}
async function responder(texto, nome) {
  const d = P.locator('dialog[open]')
  if (texto !== null) await d.locator('input').fill(texto)
  await d.getByRole('button', { name: nome, exact: true }).click()
}
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
  }
  const invalida = await P.evaluate(async () => {
    const { cenaSchema } = await import('/src/lib/mesa/cena.ts')
    return cenaSchema.safeParse(JSON.parse(JSON.stringify(window.mesaTeste.cena))).error?.message
  })
  if (invalida) conferir(false, `cena inválida depois de "${nome}": ${invalida.slice(0, 300)}`)
  await tecla('Escape')
}

await parte('Mapa e grade', async () => {
  await tecla('m')
  await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
  await esperar(A, 'mapa no jogador', () => document.querySelector('.mapa .fundo'))
  const largura = P.getByLabel('Largura', { exact: true })
  await largura.fill('40')
  await tecla('Tab')
  const c = await cena()
  conferir(Math.abs(c.mapa.largura / c.grade.tamanho - 40) < 0.1, 'largura em quadrados')
  await largura.fill('')
  await tecla('Tab')
  conferir((await largura.inputValue()) === '40', 'campo vazio volta ao valor')
  await tecla('Escape')
  await tecla('Control+z')
  await tecla('g')
  await botao('Alinhar à mão').click()
  await arrastar(P, 700, 350, 910, 560)
  conferir(Math.abs((await cena()).grade.tamanho - 70) < 3, 'grade alinhada pela marcação')
  await alterar((c) => Object.assign(c.grade, { x: 0, y: 0, tamanho: 70 }))
})

await parte('Tokens', async () => {
  for (const nome of ['Ana', 'Orc', 'Goblin']) {
    await tecla('t')
    await botao('Só com nome').click()
    await responder(nome, 'Adicionar')
    await pausa()
  }
  const lugares = [[385, 385], [945, 385], [945, 665]]
  const antes = (await cena()).tokens
  for (const [i, t] of antes.entries()) await arrastar(P, t.x, t.y, ...lugares[i])
  await pausa()
  conferir(JSON.stringify((await cena(A)).tokens.map((t) => [t.x, t.y])) === JSON.stringify(lugares), 'arrastos do mestre chegam')
  await clicar(P, 385, 385)
  await escolha('Dono').selectOption('Ana')
  await pausa()
  await arrastar(A, 385, 385, 525, 455)
  await arrastar(A, 945, 385, 805, 385)
  await pausa()
  const [ana, orc] = (await cena()).tokens
  conferir(ana.x === 525 && ana.y === 455, 'jogadora arrasta o dela')
  conferir(orc.x === 945, 'jogadora não arrasta o dos outros')
  await clicar(P, 945, 385)
  const nome = P.getByLabel('Nome', { exact: true })
  await nome.fill('')
  await nome.pressSequentially('Mtg h Vp')
  conferir((await cena()).tokens[1].nome === 'Mtg h Vp', 'digitar não aciona atalhos')
  await nome.fill('Orc')
  await botao('Adicionar PV').click()
  const pv = P.getByLabel('PV', { exact: true })
  await pv.fill('10')
  await P.getByLabel('Dano ou cura').fill('5')
  await botao('Dano').click()
  await pausa()
  conferir((await cena(A)).tokens[1].machucado && !(await cena(A)).tokens[1].pv, 'machucado chega sem o número')
  await pv.fill('')
  await tecla('Tab')
  conferir((await pv.inputValue()) === '5', 'PV vazio volta ao valor')
  await tecla('b')
  await clicar(P, 385, 665)
  await clicar(P, 945, 385)
  conferir((await P.locator('.cartao-mesa').count()) === 1, 'um cartão só com os dados abertos')
  await P.keyboard.down('Shift')
  await arrastar(P, 850, 250, 1050, 780)
  await P.keyboard.up('Shift')
  await tecla('Control+d')
  await pausa()
  conferir((await cena()).tokens.length === 5, 'duplicar dois')
  await tecla('Delete')
  conferir((await cena()).tokens.length === 3, 'apagar dois')
  await tecla('Control+z')
  await tecla('Control+z')
  conferir((await cena()).tokens.length === 3, 'desfazer os dois passos')
})

await parte('A vista não pula', async () => {
  for (const p of [P, A]) {
    await p.mouse.move(700, 400)
    await p.mouse.wheel(0, -400)
  }
  await pausa()
  const antes = [await vista(P), await vista(A)]
  await alterar((c) => (c.tokens[2].nome = 'Goblin 2'))
  await tecla('Control+z')
  await pausa(400)
  conferir((await vista(A)) === antes[1], 'jogadora mantém o zoom quando o mestre muda algo')
  conferir((await vista(P)) === antes[0], 'mestre mantém o zoom ao desfazer')
  for (const p of [P, A]) await botao('Ver o mapa inteiro', p).click()
})

await parte('Névoa', async () => {
  await clicar(A, 945, 385)
  await tecla('f')
  await P.getByLabel('Cobrir o mapa com névoa').click()
  await arrastar(P, 350, 350, 700, 560)
  await botao('Círculo').click()
  await arrastar(P, 1085, 665, 1085, 735)
  await botao('Polígono').click()
  for (const [x, y] of [[700, 700], [840, 700], [840, 840], [700, 700]]) await clicar(P, x, y)
  await botao('Pincel').click()
  await arrastar(P, 840, 140, 1200, 140)
  await botao('Cobrir').click()
  await arrastar(P, 420, 300, 420, 400)
  await pausa()
  conferir((await cena()).nevoa.areas.length === 5, 'quatro formas e uma de cobrir')
  await arrastar(P, 945, 665, 1085, 665)
  conferir((await vistos()) === 'Ana', 'token todo coberto não aparece para a jogadora')
  conferir((await A.locator('.cartao-mesa').count()) === 0, 'cartão de token coberto fecha')
  await botao('Cobrir tudo').click()
  conferir(!(await cena()).nevoa.areas.length, 'cobrir tudo')
  await P.getByLabel('Cobrir o mapa com névoa').click()
})

await parte('Paredes e visão', async () => {
  await tecla('p')
  await arrastar(P, 700, 100, 700, 1000)
  await botao('Porta').click()
  await arrastar(P, 700, 700, 700, 770)
  await botao('Sala').click()
  await arrastar(P, 1200, 800, 1350, 950)
  conferir((await cena()).paredes.length === 7, 'parede, porta e sala')
  await P.getByLabel(/Cada jogador vê só/).click()
  await pausa(400)
  conferir((await vistos()) === 'Ana', 'parede esconde')
  await tecla('Escape')
  await botao('Ver como os jogadores').click()
  conferir((await vistos(P)) === 'Ana', '"Ver como os jogadores" também esconde')
  await botao('Voltar').click()
  // Quem vai junto também é olho: durante o arrasto não pode mostrar o outro lado.
  await P.evaluate(() => {
    const s = window.mesaTeste
    s.alterar((c) => c.tokens.push({ ...JSON.parse(JSON.stringify(c.tokens[0])), id: 'cao', nome: 'Cão', y: 525, presoA: c.tokens[0].id }))
  })
  await pausa(400)
  await A.mouse.move(...(await naTela(A, 525, 455)))
  await A.mouse.down()
  await A.mouse.move(...(await naTela(A, 1155, 455)), { steps: 6 })
  await pausa(300)
  conferir((await vistos()) === 'Ana,Cão', 'arrasto não espia atrás da parede')
  await A.mouse.up()
  await pausa(500)
  conferir((await vistos()).includes('Orc'), 'ao soltar, vê')
  await alterar((c) => (c.tokens[2].nome = 'Goblin'))
  await pausa(300)
  conferir((await A.locator('#visao-mesa path[fill="#a0a0a0"]').count()) > 1, 'lugares já vistos continuam lembrados')
  await alterar((c) => {
    c.visaoLigada = false
    c.tokens = c.tokens.slice(0, 3)
  })
})

await parte('Desenho, área e régua', async () => {
  await tecla('d')
  await P.getByLabel('Jogadores podem desenhar').click()
  await arrastar(P, 420, 200, 600, 300)
  await pausa()
  await tecla('d', A)
  await arrastar(A, 420, 500, 600, 600)
  await pausa()
  conferir((await cena()).desenhos.length === 2, 'mestre e jogadora desenham')
  await botao('Apagar os meus', A).click()
  await pausa()
  conferir((await cena()).desenhos.length === 1, 'jogadora apaga só os dela')
  await tecla('Escape', A)
  await tecla('o')
  let y = 200
  for (const nome of ['Círculo', 'Cone', 'Linha']) {
    await botao(nome).click()
    await arrastar(P, 560, (y += 150), 700, y)
  }
  const metros = P.getByLabel('Metros: Círculo')
  await metros.fill('9999')
  await tecla('Tab')
  await pausa()
  conferir((await cena(A)).efeitos.length === 3, 'áreas chegam')
  await botao('Apagar todas').click()
  await tecla('r')
  await arrastar(P, 420, 140, 700, 140)
  await pausa()
  conferir((await A.locator('.distancia.de-outro').textContent())?.includes('4 quadrados · 6 m'), 'régua do mestre aparece')
  await tecla('Escape')
  await pausa()
  conferir((await A.locator('.distancia.de-outro').count()) === 0, 'e some ao fechar')
})

await parte('Iniciativa e dados', async () => {
  await tecla('i')
  await botao('Começar com todos os tokens').click()
  await P.getByLabel('Iniciativa de Ana').fill('12')
  await botao('Rolar os que faltam').click()
  conferir((await cena()).iniciativa.ordem.every((o) => o.valor !== null), 'todos com valor')
  await botao('Começar').click()
  for (let i = 0; i < 3; i++) await botao('Próximo').click()
  conferir((await cena()).iniciativa.rodada === 2, 'a rodada passa')
  await botao('Encerrar').click()
  await tecla('b')
  await botao('d20').click()
  await P.getByLabel('Só eu vejo').click()
  await botao('Teste').click()
  await pausa()
  conferir((await A.evaluate(() => window.mesaTeste.ultimasRolagens.length)) === 1, 'rolagem secreta não chega')
})

await parte('Imagem, diário e pinos', async () => {
  await tecla('v')
  await P.getByLabel('Escolher a imagem para mostrar').setInputFiles(await mapaDeTeste(P, 300, 200, 25))
  await A.locator('.mostrada img').waitFor()
  await tecla('Escape', A)
  await A.getByText('Ver a imagem').waitFor()
  await botao('Parar de mostrar').click()
  await tecla('j')
  await P.getByLabel('Nota rápida').fill('segredo')
  await tecla('Enter')
  await botao('Do grupo').click()
  await P.getByLabel('Nota rápida').fill('Sessão 1')
  await tecla('Enter')
  await tecla('j', A)
  await A.getByText('Sessão 1').waitFor()
  await A.getByLabel('Acrescentar ao diário').fill('nota')
  await botao('Acrescentar', A).click()
  await pausa()
  conferir((await P.evaluate(() => window.mesaTeste.diario)).endsWith('Sessão 1\n\nAna: nota'), 'jogadora acrescenta')
  await tecla('Escape', A)
  await tecla('Escape')
  await tecla('k')
  await clicar(P, 770, 840)
  await P.getByLabel('Título', { exact: true }).fill('Baú')
  await P.getByLabel('Anotações').fill('ouro')
  await pausa()
  conferir(!(await cena(A)).pinos.length, 'pino não vai antes de mostrar')
  await P.getByLabel(/Mostrar aos jogadores/).click()
  await A.locator('[data-pino]').click()
  await A.getByText('ouro').waitFor()
  await tecla('Escape', A)
})

await parte('Ficha ligada', async () => {
  const agente = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8'))
  const ficha = Array.isArray(agente) ? agente[0] : agente
  await gravar(`agentes/ficha-${m.campanha}`, { json: JSON.stringify(ficha), name: 'Ficha', ownerName: 'Ana', updatedAt: new Date().toISOString(), version: 1, ownerId: 'dono', campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  await tecla('t')
  await P.locator('button.ficha').first().click()
  await esperar(P, 'token da ficha', () => window.mesaTeste.cena.tokens.some((t) => t.fichaId))
  await pausa()
  const t = (await cena()).tokens.find((x) => x.fichaId)
  await clicar(P, t.x, t.y)
  await P.getByLabel('Dano ou cura').fill('1')
  await botao('Cura').click()
  await pausa(500)
  conferir((await cena()).tokens.find((x) => x.fichaId).pv.atual === t.pv.atual + 1, 'cura vai para a ficha')
  await botao('Remover').click()
})

await parte('Cenas, pausa e cópia', async () => {
  await tecla('m')
  await botao('Nova').click()
  await responder('Porão', 'Criar')
  await P.getByText('Só você vê esta cena.').waitFor()
  conferir((await cena(A)).tokens.length === 3, 'jogadora fica na cena dela')
  await botao('Mostrar aos jogadores').click()
  await pausa()
  conferir((await cena(A)).tokens.length === 0, 'e vai quando o mestre mostra')
  await botao('Apagar').click()
  await responder(null, 'Apagar')
  await pausa(400)
  conferir((await cena(A)).tokens.length === 3, 'apagar a cena leva de volta')
  await botao('Pausar para os jogadores').click()
  await A.getByText('O mestre pausou a mesa.').waitFor()
  await botao('Continuar').click()
  await P.getByText('Cópia de segurança').click()
  const [baixado] = await Promise.all([P.waitForEvent('download'), botao('Baixar').click()])
  await P.getByLabel('Abrir cópia da mesa').setInputFiles({ name: 'x.mesa', mimeType: 'application/octet-stream', buffer: readFileSync(await baixado.path()) })
  await esperar(P, 'cópia aberta', () => window.mesaTeste.cenas.length === 2)
})

await parte('Celular', async () => {
  const { defaultBrowserType: _, ...celular } = pw.devices['iPhone 13']
  const c = await abrirJogador(navegador, m.codigo, 'Ana', { erros, opcoes: { ...celular, viewport: { width: 360, height: 640 } } })
  const C = c.pagina
  C.setDefaultTimeout(5000)
  for (const nome of ['Dados', 'Diário', 'Desenho']) {
    await botao(nome, C).tap()
    const ruins = await C.evaluate(() =>
      [...document.querySelectorAll('.cartao-mesa, .cartao-mesa :is(button, select, input:not([type=checkbox], .sr-only))')]
        .filter((e) => {
          const r = e.getBoundingClientRect()
          return r.left < 0 || r.right > innerWidth || (!e.matches('.cartao-mesa') && r.height < 40)
        })
        .map((e) => e.ariaLabel || e.textContent),
    )
    conferir(!ruins.length, `${nome}: cabe na tela e serve para o dedo ${ruins}`)
    await botao(nome, C).tap()
  }
  const cdp = await c.contexto.newCDPSession(C)
  const toque = (type, ...pontos) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pontos.map(([x, y], id) => ({ x, y, id })) })
  const [x, y] = await naTela(C, 1155, 455)
  await toque('touchStart', [x, y])
  await toque('touchMove', [x - 40, y])
  await toque('touchStart', [x - 40, y], [x - 80, y + 90])
  const zoom = await vista(C)
  await toque('touchMove', [x - 20, y], [x - 120, y + 160])
  await toque('touchEnd')
  await pausa()
  conferir((await vista(C)) !== zoom, 'segundo dedo vira zoom')
  conferir(await C.evaluate(() => !window.mesaTeste.arrasto && !window.mesaTeste.arrastando.length), 'e solta o token')
  await botao('Desenho', C).tap()
  await toque('touchStart', [100, 300])
  await toque('touchMove', [180, 340])
  await toque('touchMove', [220, 360])
  await toque('touchCancel')
  await pausa()
  conferir((await cena()).desenhos.length === 1, 'toque interrompido não vira desenho')
})

if (erros.length) falhas.push(...erros)
console.log(falhas.length ? `interface: ${falhas.length} falha(s)\n${falhas.join('\n')}` : 'interface: ok')
await navegador.close()
process.exit(falhas.length ? 1 : 0)
