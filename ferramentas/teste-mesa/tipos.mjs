// Os três tipos de token (NPCs, Players e Inimigos) com as pastas de cada um, e as pastas dos documentos.
import { abrirJogador, abrirMestre, esperar, playwright } from './apoio.mjs'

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
const pasta = (nome) => janela.locator('.pastas .pasta', { hasText: nome })
const ver = (fn, arg) => P.evaluate(fn, arg)
const guardados = (tipo) => ver((t) => window.mesaTeste.guardados(t).map((g) => `${g.pasta.replace('\u001f', '>')}/${g.nome}:${g.lado}`).join(), tipo)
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


await parte('Tipos: abrir, criar pasta e mover', async () => {
  await P.keyboard.press('t')
  await botao('Organizar tokens').click()
  await pasta('Inimigos').click()
  await janela.getByText('Nada em Inimigos').waitFor()
  await janela.getByLabel('Abrir imagens de tokens').setInputFiles([await figura('Zumbi', '#4a7'), await figura('Cultista', '#a54')])
  await janela.getByText('2 tokens', { exact: true }).waitFor()
  await nela('Nova pasta em NPCs').click()
  await responder('Sessão 1', 'Criar')
  await janela.getByLabel('Abrir imagens de tokens').setInputFiles([await figura('Delegada', '#46a')])
  await janela.getByText('1 token', { exact: true }).waitFor()
  await nela('Nova pasta em Inimigos').click()
  await responder('sessao 1', 'Criar')
  await pasta('Inimigos').click()
  conferir((await janela.locator('.itens li').count()) === 2, 'o tipo mostra só o que é dele')
  await cartao('Zumbi').dragTo(janela.locator('.pastas .pasta', { hasText: 'sessao 1' }))
  await esperar(P, 'zumbi na pasta', () => window.mesaTeste.guardados('token').find((g) => g.nome === 'Zumbi').pasta === 'inimigo\u001fsessao 1')
  conferir((await guardados('token')) === 'inimigo>/Cultista:1,npc>Sessão 1/Delegada:1,inimigo>sessao 1/Zumbi:1', `pastas de mesmo nome em tipos diferentes: ${await guardados('token')}`)
  await pasta('Tudo').click()
  await janela.getByLabel('Abrir imagens de tokens').setInputFiles([await figura('Baú', '#a83'), await figura('Ana', '#83a')])
  await janela.getByText('2 tokens', { exact: true }).waitFor()
  await cartao('Baú').getByText('Baú').first().click()
  await janela.getByLabel('Mover os escolhidos para uma pasta').selectOption({ label: 'Players, sem pasta' })
  await janela.getByText('1 token em "Players".').waitFor()
  await cartao('Baú').getByText('Baú').first().click()
  await janela.getByLabel('Mover os escolhidos para uma pasta').selectOption({ label: 'Nova pasta em Outros…' })
  await responder('Props', 'Criar')
  await janela.getByText('1 token em "Props".').waitFor()
  await foto('tipos')
})

await parte('Pasta inteira para outro tipo, renomear e apagar', async () => {
  await pasta('Props').click()
  await janela.getByLabel('Tipo da pasta').selectOption({ label: 'NPCs' })
  await esperar(P, 'props em NPCs', () => window.mesaTeste.guardados('token').find((g) => g.nome === 'Baú').pasta === 'npc\u001fProps')
  await janela.getByLabel('Tipo da pasta').selectOption({ label: 'Outros' })
  await esperar(P, 'props de volta', () => window.mesaTeste.guardados('token').find((g) => g.nome === 'Baú').pasta === 'Props')
  await pasta('sessao 1').click()
  await nela('Renomear pasta').click()
  await responder('Mortos', 'Salvar')
  await cartao('Zumbi').waitFor()
  await esperar(P, 'renomeada no tipo', () => window.mesaTeste.pastas.token.includes('inimigo\u001fMortos'))
  await nela('Nova pasta em Inimigos').click()
  await responder('Some', 'Criar')
  await pasta('Tudo').click()
  await cartao('Cultista').dragTo(pasta('Some'))
  await esperar(P, 'cultista em Some', () => window.mesaTeste.guardados('token').find((g) => g.nome === 'Cultista').pasta === 'inimigo\u001fSome')
  await pasta('Some').click()
  await nela('Apagar pasta').click()
  await responder(null, 'Apagar pasta')
  await esperar(P, 'pasta apagada', () => !window.mesaTeste.pastas.token.includes('inimigo\u001fSome'))
  conferir((await guardados('token')).includes('inimigo>/Cultista'), 'apagar a pasta deixa o token no mesmo tipo')
  await foto('pasta')
  await P.keyboard.press('Escape')
})

await parte('Painel Token', async () => {
  const painel = P.getByRole('region', { name: 'Adicionar token' })
  if (!(await painel.count())) await P.keyboard.press('t')
  await painel.locator('summary', { hasText: 'Inimigos' }).click()
  await painel.locator('summary', { hasText: 'Mortos' }).click()
  await foto('painel')
  await painel.locator('li', { hasText: 'Zumbi' }).dragTo(P.locator('.area'), { targetPosition: { x: 900, y: 600 } })
  await esperar(P, 'zumbi no mapa', () => window.mesaTeste.cena.tokens.some((t) => t.nome === 'Zumbi'))
  await painel.getByLabel('Guardar em').selectOption({ label: 'NPCs' })
  await painel.getByLabel('Escolher imagens de tokens').setInputFiles([await figura('Padre', '#630')])
  await esperar(P, 'padre', () => window.mesaTeste.cena.tokens.some((t) => t.nome === 'Padre'))
  conferir((await guardados('token')).includes('npc>/Padre'), 'a imagem aberta no painel vai para o tipo escolhido')
  await ver(async () => {
    const s = window.mesaTeste
    for (const [nome, mais] of [['Zumbi', {}], ['Padre', { dono: 'Ana' }]]) {
      const t = s.cena.tokens.find((x) => x.nome === nome)
      s.alterar(() => Object.assign(t, mais))
      await s.guardarModelo(t.id)
    }
  })
  conferir((await ver(() => window.mesaTeste.modelos.map((m) => `${m.nome}:${m.pasta.slice(0, -1)}`).join())) === 'Padre:player,Zumbi:inimigo', 'o modelo já nasce no tipo certo')
  await botao('Mostrar aos jogadores').or(P.locator('.area')).first().waitFor()
  await esperar(A, 'tokens na jogadora', () => window.mesaTeste.cena.tokens.length >= 2)
  conferir(!(await A.evaluate(() => JSON.stringify(window.mesaTeste.cena))).match(/inimigo|Mortos/), 'tipo e pasta não vão para os jogadores')
})

await parte('Documentos', async () => {
  await P.keyboard.press('v')
  await botao('Organizar documentos em pastas').click()
  await nela('Nova pasta').click()
  await responder('Cartas', 'Criar')
  await janela.getByLabel('Abrir imagens de documentos').setInputFiles([await figura('Carta rasgada', '#ccb')])
  await janela.getByText('1 documento', { exact: true }).waitFor()
  conferir((await guardados('imagem')) === 'Cartas/Carta rasgada:1', 'documento na pasta')
  await foto('documentos')
  await nela('Mostrar a todos').click()
  await esperar(A, 'carta na jogadora', () => window.mesaTeste.imagemMostrada ?? document.querySelector('.ver-imagem, dialog[open] img, .mostrada img'))
})

await parte('Recarregar e cópia', async () => {
  const tudo = () => ver(() => JSON.stringify([window.mesaTeste.pastas, ...['token', 'imagem'].map((t) => window.mesaTeste.guardados(t).map((g) => g.pasta + g.nome))]))
  const antes = await tudo()
  await P.waitForTimeout(600)
  await P.reload()
  await esperar(P, 'biblioteca', () => window.mesaTeste?.mestre && window.mesaTeste.biblioteca.length && window.mesaTeste.pastas.token.length)
  conferir((await tudo()) === antes, 'tudo igual depois de recarregar')
  const copia = await ver(async () => btoa([...new Uint8Array(await (await window.mesaTeste.copiaDeSeguranca()).arrayBuffer())].map((b) => String.fromCharCode(b)).join('')))
  const outro = (await abrirMestre(navegador, { erros })).pagina
  await outro.evaluate(async (b64) => window.mesaTeste.abrirCopia(await (await fetch(`data:application/octet-stream;base64,${b64}`)).blob()), copia)
  const la = await outro.evaluate(() => JSON.stringify([window.mesaTeste.pastas, ...['token', 'imagem'].map((t) => window.mesaTeste.guardados(t).map((g) => g.pasta + g.nome))]))
  conferir(la === antes, 'a cópia leva tipos e pastas para outro aparelho')
})

await parte('Celular', async () => {
  await P.setViewportSize({ width: 390, height: 780 })
  await P.getByRole('button', { name: 'Ferramentas' }).click()
  await botao('Token').click()
  await botao('Organizar tokens').click()
  await pasta('Inimigos').click()
  await foto('celular-tipos')
  await pasta('Mortos').click()
  await cartao('Zumbi').first().getByText('Zumbi').first().click()
  await foto('celular-pasta')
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
