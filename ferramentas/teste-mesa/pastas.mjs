// Janela Organizar: pastas de cenas, mapas e tokens, e o tamanho do token antes de ele ir para o mapa.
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
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina
for (const p of [P, A]) p.setDefaultTimeout(5000)

const foto = async (nome, p = P) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const janela = P.locator('dialog[open]', { hasText: 'Organizar' })
const nela = (nome) => janela.getByRole('button', { name: nome, exact: true })
const cartao = (nome) => janela.locator('.itens li', { has: P.getByRole('checkbox', { name: nome, exact: true }) })
const pasta = (nome) => janela.locator('.pastas button', { hasText: nome })
const ver = (fn, arg) => P.evaluate(fn, arg)
const guardados = (tipo) => ver((t) => window.mesaTeste.guardados(t).map((g) => `${g.pasta}/${g.nome}:${g.lado}`).join(), tipo)
const responder = async (texto, nome) => {
  const d = P.locator('dialog[open]').last()
  if (texto !== null) await d.locator('input').fill(texto)
  await d.getByRole('button', { name: nome, exact: true }).click()
}
const figura = async (nome, cor) => ({
  name: `${nome}.png`,
  mimeType: 'image/png',
  buffer: Buffer.from(
    await ver((cor) => {
      const c = Object.assign(document.createElement('canvas'), { width: 90, height: 90 })
      const g = c.getContext('2d')
      g.fillStyle = cor
      g.arc(45, 45, 40, 0, 7)
      g.fill()
      return c.toDataURL('image/png').split(',')[1]
    }, cor),
    'base64',
  ),
})
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    await foto('falha')
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 4).join(' ')}`)
  }
}

await parte('Mapas', async () => {
  await P.keyboard.press('m')
  await botao('Organizar cenas e mapas').click()
  await nela('Mapas').click()
  await nela('Nova pasta').click()
  await responder('Mansão', 'Criar')
  await janela.getByText('Pasta vazia').waitFor()
  const mapas = [await mapaDeTeste(P), await mapaDeTeste(P, 700, 700), await mapaDeTeste(P, 1050, 700)]
  mapas.forEach((f, i) => (f.name = ['Porao.png', 'Sotao.png', 'Jardim.png'][i]))
  await janela.getByLabel('Abrir imagens de mapas').setInputFiles(mapas)
  await janela.getByText('3 mapas', { exact: true }).waitFor()
  conferir((await guardados('mapa')) === 'Mansão/Jardim:1,Mansão/Porao:1,Mansão/Sotao:1', 'os mapas abertos caem na pasta aberta')
  await foto('mapas')
  await nela('Criar uma cena para cada').click()
  await janela.getByText('3 cenas criadas').waitFor()
  await nela('Cenas').click()
  await pasta('Mansão').click()
  conferir((await janela.locator('.itens li').count()) === 3, 'uma cena para cada mapa, na pasta de mesmo nome')
  conferir(await ver(() => !window.mesaTeste.preparando && !window.mesaTeste.cena.mapa), 'a cena dos jogadores não mudou')
  await foto('cenas')
  await cartao('Porao').getByText('Porao').dblclick()
  await esperar(P, 'cena aberta com o mapa', () => window.mesaTeste.preparando && window.mesaTeste.cena.mapa?.largura === 1400)
  conferir((await janela.count()) === 0, 'abrir a cena fecha a janela')
})

await parte('Tokens: tamanho antes do mapa', async () => {
  await P.keyboard.press('t')
  await botao('Organizar tokens em pastas').click()
  await janela.getByLabel('Abrir imagens de tokens').setInputFiles([await figura('Zumbi', '#4a7'), await figura('Ogro', '#a54'), await figura('Rato', '#888')])
  await janela.getByText('3 tokens', { exact: true }).waitFor()
  await janela.getByLabel('Mover os escolhidos para uma pasta').selectOption({ label: 'Nova pasta…' })
  await responder('Monstros', 'Criar')
  await janela.getByText('3 tokens em "Monstros".').waitFor()
  await cartao('Ogro').locator('select').selectOption({ label: '3 × 3' })
  await esperar(P, 'ogro 3', () => window.mesaTeste.guardados('token').find((g) => g.nome === 'Ogro').lado === 3)
  await cartao('Rato').locator('select').selectOption({ label: 'Outro…' })
  await responder('0,25', 'Salvar')
  await esperar(P, 'rato 0,25', () => window.mesaTeste.guardados('token').find((g) => g.nome === 'Rato').lado === 0.25)
  await cartao('Zumbi').locator('select').selectOption({ label: 'Outro…' })
  await responder('90', 'Salvar')
  await responder(null, 'Entendi')
  conferir((await guardados('token')) === 'Monstros/Ogro:3,Monstros/Rato:0.25,Monstros/Zumbi:1', `tamanhos: ${await guardados('token')}`)
  conferir((await cartao('Zumbi').locator('select').inputValue()) === '1', 'tamanho impossível não muda nada')
  for (const n of ['Ogro', 'Zumbi']) await cartao(n).getByText(n).click()
  await foto('tokens')
  await nela('Adicionar ao mapa').click()
  await esperar(P, 'dois tokens', () => window.mesaTeste.cena.tokens.length === 2)
  conferir((await ver(() => window.mesaTeste.cena.tokens.map((t) => `${t.nome}:${t.tamanho}`).sort().join())) === 'Ogro:3,Zumbi:1', 'entram no mapa com o tamanho dado')
})

await parte('Pastas: renomear, juntar, arrastar e apagar', async () => {
  await P.keyboard.press('Escape')
  await P.keyboard.press('t')
  await botao('Organizar tokens em pastas').click()
  await nela('Nova pasta').click()
  await responder('Bichos', 'Criar')
  await pasta('Tudo').click()
  await cartao('Rato').dragTo(pasta('Bichos'))
  await esperar(P, 'rato em Bichos', () => window.mesaTeste.guardados('token').find((g) => g.nome === 'Rato').pasta === 'Bichos')
  await pasta('Bichos').click()
  await nela('Renomear pasta').click()
  await responder('monstros', 'Salvar')
  await esperar(P, 'pastas juntas', () => window.mesaTeste.pastas.token.join() === 'Monstros')
  conferir((await janela.locator('.itens li').count()) === 3, 'com o nome de outra, as pastas viram uma')
  await cartao('Rato').getByText('Rato').click()
  await nela('Renomear').click()
  await responder('Ratazana', 'Salvar')
  await cartao('Ratazana').waitFor()
  await nela('Escolher todos').click()
  await nela('Apagar').click()
  await responder(null, 'Apagar')
  await janela.getByRole('alert').getByText('Não foi possível apagar 2 tokens').waitFor()
  conferir((await guardados('token')) === 'Monstros/Ogro:3,Monstros/Zumbi:1', 'só apaga o que não está em uso, e avisa na janela')
  await foto('em-uso')
  await nela('Apagar pasta').click()
  await responder(null, 'Apagar pasta')
  await esperar(P, 'sem pastas', () => !window.mesaTeste.pastas.token.length)
  conferir((await guardados('token')) === '/Ogro:3,/Zumbi:1', 'apagar a pasta não apaga o que está nela')
  await P.keyboard.press('Escape')
})

await parte('Modelo, painel e arrastar para o mapa', async () => {
  await ver(async () => {
    const s = window.mesaTeste
    const t = s.cena.tokens.find((x) => x.nome === 'Zumbi')
    s.alterar(() => (t.pv = { atual: 5, max: 12 }))
    await s.guardarModelo(t.id)
    await s.porNaPasta('token', [s.modelos[0].id, s.biblioteca.find((b) => b.nome === 'Zumbi').hash], 'Mortos')
    await s.mudarLado([s.modelos[0].id], 2)
  })
  const painel = P.getByRole('region', { name: 'Adicionar token' })
  await painel.locator('summary', { hasText: 'Mortos' }).click()
  await foto('painel')
  await painel.locator('li', { hasText: '12 PV' }).dragTo(P.locator('.area'), { targetPosition: { x: 900, y: 600 } })
  await esperar(P, 'modelo no mapa', () => window.mesaTeste.cena.tokens.length === 3)
  const novo = await ver(() => JSON.parse(JSON.stringify(window.mesaTeste.cena.tokens.at(-1))))
  conferir(novo.tamanho === 2 && novo.pv.max === 12 && !('pasta' in novo), 'arrastado para o mapa, com tamanho e PV')
  await painel.getByLabel('Tamanho das imagens que você abrir').selectOption({ label: '2 × 2' })
  await painel.getByLabel('Escolher imagens de tokens').setInputFiles([await figura('Urso', '#630')])
  await esperar(P, 'urso', () => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Urso')?.tamanho === 2)
  conferir((await guardados('token')).includes('/Urso:2'), 'imagem aberta no painel já entra com o tamanho escolhido')
  await botao('Mostrar aos jogadores').click()
  await esperar(A, 'tokens na jogadora', () => window.mesaTeste.cena.tokens.length === 4)
  conferir(!(await A.evaluate(() => JSON.stringify(window.mesaTeste.cena))).includes('Mortos'), 'as pastas não vão para os jogadores')
})

await parte('Cópia e recarregar', async () => {
  await ver(() => window.mesaTeste.criarPasta('cena', 'Para depois'))
  await ver(() => window.mesaTeste.criarPasta('mapa', 'Cidades'))
  const antes = [await guardados('token'), await guardados('mapa'), await ver(() => JSON.stringify(window.mesaTeste.pastas))]
  await P.waitForTimeout(600)
  await P.reload()
  await esperar(P, 'mesa de volta', () => window.mesaTeste?.mestre && window.mesaTeste.pastas.cena.length)
  await esperar(P, 'biblioteca', () => window.mesaTeste.biblioteca.length)
  const depois = [await guardados('token'), await guardados('mapa'), await ver(() => JSON.stringify(window.mesaTeste.pastas))]
  conferir(JSON.stringify(antes) === JSON.stringify(depois), `tudo igual depois de recarregar: ${depois[2]}`)
  const copia = await ver(async () => {
    const bytes = new Uint8Array(await (await window.mesaTeste.copiaDeSeguranca()).arrayBuffer())
    let s = ''
    for (const b of bytes) s += String.fromCharCode(b)
    return btoa(s)
  })
  const outro = (await abrirMestre(navegador, { erros })).pagina
  await outro.evaluate(async (b64) => {
    const blob = await (await fetch(`data:application/octet-stream;base64,${b64}`)).blob()
    await window.mesaTeste.abrirCopia(blob)
  }, copia)
  const la = await outro.evaluate(() => [window.mesaTeste.guardados('token').map((g) => `${g.pasta}/${g.nome}:${g.lado}`).join(), JSON.stringify(window.mesaTeste.pastas)])
  conferir(la[0] === antes[0] && la[1] === antes[2], 'a cópia leva pastas, também as vazias, e tamanhos para outro aparelho')
})

await parte('Celular', async () => {
  await P.setViewportSize({ width: 390, height: 780 })
  await P.getByRole('button', { name: 'Ferramentas' }).click()
  await botao('Token').click()
  await foto('celular-painel')
  await botao('Organizar tokens em pastas').click()
  await cartao('Ogro').getByText('Ogro').click()
  await foto('celular')
  const largura = await janela.evaluate((d) => [d.scrollWidth, d.clientWidth])
  conferir(largura[0] <= largura[1], `nada passa da largura da tela: ${largura}`)
  const rodape = await nela('Adicionar ao mapa').boundingBox()
  conferir(rodape.y + rodape.height <= 780, 'os botões cabem na tela')
})

console.log(erros.length ? `Erros no console:\n${erros.join('\n')}` : 'Sem erros no console')
await navegador.close()
if (falhas.length || erros.length) {
  console.log(`${falhas.length} falha(s)`)
  process.exit(1)
}
console.log('Tudo certo')
process.exit(0)
