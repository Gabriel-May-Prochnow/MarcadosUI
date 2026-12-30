// As condições em cada token (um selo para cada, sem nomes à vista) e a colinha dentro do
// cartão do token. Uso: SITE=... PLAYWRIGHT=... node ferramentas/teste-mesa/condicoes.mjs [pasta das fotos]
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const pasta = process.argv[2]
const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const m = await abrirMestre(navegador, { erros, opcoes: { deviceScaleFactor: pasta ? 2 : 1 } })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros, opcoes: { ...pw.devices['Pixel 7'] } })).pagina
for (const p of [P, A]) p.setDefaultTimeout(6000)
const foto = async (p, nome) => pasta && (await p.waitForTimeout(400), await p.screenshot({ path: `${pasta}/${nome}.png` }))
const naTela = (p, id) =>
  p.evaluate((id) => {
    const r = document.querySelector(`[data-token=${id}]`).getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  }, id)
const selos = (p, id) => p.locator(`[data-token=${id}] [data-condicao]`).evaluateAll((l) => l.map((x) => x.dataset.condicao).join())

await P.keyboard.press('m')
await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
await esperar(P, 'o mapa chegou', () => window.mesaTeste.cena.mapa)
await P.keyboard.press('Escape')
await P.evaluate(async () => {
  const s = window.mesaTeste
  s.alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0 }))
  await s.adicionarToken({ nome: 'Modelo' }, 385, 525)
  const modelo = JSON.parse(JSON.stringify(s.cena.tokens[0]))
  const token = (id, nome, col, mais) => ({ ...modelo, id, nome, x: 35 + 70 * col, y: 525, ...mais })
  s.alterar((c) => {
    c.tokens = [
      token('ana', 'Ana', 6, { dono: 'Ana', condicoes: ['caido', 'abalado', 'sangrando', 'lento', 'cego', 'fatigado'], cor: '#4f9dde' }),
      token('beto', 'Beto', 8, { condicoes: ['agarrado'], cor: '#52b788' }),
      token('z1', 'Zumbi', 10, { condicoes: ['em-chamas', 'Marcado pelo culto'], cor: '#c77dff', pv: { atual: 4, max: 20 } }),
      token('vulto', 'Vulto', 12, { condicoes: ['petrificado'], oculto: true }),
      token('livre', 'Dora', 14, {}),
    ]
  })
})
await esperar(A, 'os tokens chegaram', () => window.mesaTeste.cena.tokens.length === 4)

console.log('Selos nos tokens')
conferir((await selos(P, 'ana')) === 'caido,abalado,sangrando,lento,cego,fatigado', 'todas as condições, cada uma com o selo dela')
conferir((await selos(A, 'ana')) === (await selos(P, 'ana')), 'o jogador vê os mesmos')
conferir((await selos(P, 'livre')) === '', 'quem não tem condição fica limpo')
conferir(!(await P.locator('[data-token=ana] .por-extenso').isVisible()), 'os nomes ficam guardados')
await foto(P, '1-tokens')
await P.mouse.move(...(await naTela(P, 'ana')))
conferir(await P.locator('[data-token=ana] .por-extenso').isVisible(), 'e aparecem ao passar o mouse')
conferir((await P.locator('[data-token=z1] .machucado').count()) === 1 && (await selos(P, 'z1')) === 'em-chamas,Marcado pelo culto', 'machucado continua só como a gota')
await P.mouse.move(5, 700)

for (let i = 0; i < 12; i++) await P.mouse.wheel(0, 300)
await esperar(P, 'o mapa ficou longe', () => document.querySelector('.mapa.de-longe'))
conferir((await P.locator('[data-token=ana] .quantas').innerText()) === '6' && !(await P.locator('[data-token=ana] .selos').isVisible()), 'de longe, fica só quantas são')
await foto(P, '7-de-longe')
await P.getByRole('button', { name: 'Ver o mapa inteiro' }).click()
await esperar(P, 'o mapa voltou', () => !document.querySelector('.mapa.de-longe'))

console.log('Cartão do token, no computador')
const cartao = P.getByRole('region', { name: 'Token selecionado' })
const aba = (c, nome) => c.getByRole('button', { name: new RegExp(`^${nome}`) })
const doToken = cartao.getByRole('list', { name: 'Condições deste token' })
conferir(!(await P.locator('.barra').getByText('Condições').count()), 'o menu da mesa não tem botão de condições')
await P.mouse.click(...(await naTela(P, 'beto')))
conferir((await aba(cartao, 'Condições').textContent()) === 'Condições (1)', 'a aba diz quantas são')
await foto(P, '2-cartao-token')
await aba(cartao, 'Condições').click()
conferir((await doToken.locator('strong').allTextContents()).join() === 'Agarrado' && (await doToken.locator('li li').count()) > 0, 'a condição do token já vem explicada')
await P.mouse.click(...(await naTela(P, 'ana')))
conferir((await doToken.locator('strong').count()) === 6, 'ao tocar em outro token, continua nas condições')
await foto(P, '3-condicoes-mestre')
const busca = cartao.getByLabel('Procurar condição')
await busca.fill('caido')
conferir(!(await cartao.locator('.colinha strong').allTextContents()).includes('Caído'), 'a colinha não repete as que ele já tem')
await busca.fill('')
await cartao.getByRole('button', { name: 'Medo' }).click()
conferir((await cartao.locator('.colinha li strong').allTextContents()).join() === 'Apavorado', 'e filtra por tipo')
await P.mouse.click(...(await naTela(P, 'beto')))
await cartao.getByRole('button', { name: 'Tirar Agarrado' }).click()
conferir((await selos(P, 'beto')) === '', 'o X tira')
await cartao.getByLabel('Rodadas').fill('2')
await cartao.getByRole('button', { name: 'Adicionar Pasmo' }).click()
await cartao.getByText('Pasmo').first().waitFor()
conferir((await selos(P, 'beto')) === 'pasmo', 'o + adiciona')
await busca.fill('Amaldiçoado pela vila')
await cartao.getByRole('button', { name: 'Adicionar “Amaldiçoado pela vila”' }).click()
conferir((await selos(P, 'beto')) === 'pasmo,Amaldiçoado pela vila', 'e aceita uma escrita na hora')
await P.keyboard.press('Escape')
await P.mouse.click(...(await naTela(P, 'livre')))
conferir((await aba(cartao, 'Token').getAttribute('aria-pressed')) === 'true', 'depois de fechar, o cartão volta a abrir no token')
await P.keyboard.press('Escape')

console.log('No celular do jogador')
await foto(A, '4-celular')
conferir(!(await A.locator('.barra').getByText('Condições').count()), 'sem botão no menu')
await A.touchscreen.tap(...(await naTela(A, 'ana')))
const dele = A.getByRole('region', { name: 'Token selecionado' })
await aba(dele, 'Condições').tap()
conferir((await dele.getByRole('list', { name: 'Condições deste token' }).locator('strong').count()) === 6, 'as seis condições, explicadas')
conferir(!(await dele.getByRole('button', { name: /^(Tirar|Adicionar)/ }).count()), 'o jogador só lê')
await foto(A, '5-condicoes-celular')
await dele.getByText('O que as outras condições fazem').tap()
await dele.getByText('Vulnerável', { exact: true }).waitFor()
conferir(true, 'e a colinha das outras está logo embaixo')
conferir(!(await A.locator('[data-token=ana] .por-extenso').isVisible()), 'com o cartão aberto, os nomes não se repetem no mapa')
conferir(!(await A.evaluate(() => JSON.stringify(window.mesaTeste.cena).includes('petrificado'))), 'o jogador não fica sabendo do escondido')

conferir(!erros.length, `sem erros na página ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
