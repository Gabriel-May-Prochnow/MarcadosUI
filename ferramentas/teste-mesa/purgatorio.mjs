// "Alvo" e "inimigos" são escolha de quem conjurou: em Tentáculos de Lodo e Purgatório, ele e o lado dele começam de
// fora, e um toque muda. No Purgatório, o dano físico vale em dobro e quem tenta sair é segurado até o teste. Com emuladores.
import { testarVez } from './apoio-vez.mjs'

const ritual = (id, name, element, normal) => ({ id, catalogId: id, name, element, range: 'Médio', resistance: '', execution: 'Padrão', circle: 3, target: '', area: '6 m', forms: { normal } })
const ficha = {
  nex: 99,
  resources: { pv: { current: 40 }, san: { current: 40 }, pe: { current: 90 } },
  rituals: { dt: 60, list: [ritual('tentaculos-de-lodo', 'Tentáculos de Lodo', 'Morte', '4d6'), ritual('purgatorio', 'Purgatório', 'Sangue', '6d6')] },
}

await testarVez({ ficha, capanga: { defesa: 1, pv: { atual: 300, max: 300 }, dono: null } }, async ({ P, B, barra, conferir, esperar, token, foto, mirar }) => {
  const doRitual = P.getByRole('status', { name: /^(Ritual|Habilidade): / })
  const conjurar = async (nome) => {
    if (!(await barra.getByRole('button', { name: new RegExp(`^${nome}`) }).count())) await barra.getByRole('button', { name: 'Rituais', exact: true }).click()
    const botao = barra.getByRole('button', { name: new RegExp(`^Usar ${nome}, forma Normal`) })
    if (!(await botao.count())) await barra.getByRole('button', { name: new RegExp(`^${nome}`) }).first().click()
    await botao.click()
  }
  const marcas = async (onde) => [await onde.getByRole('checkbox', { name: /Roberto/ }).isChecked(), await onde.getByRole('checkbox', { name: /Capanga/ }).isChecked()].join()
  const arrastar = (nome, x) => P.evaluate(([nome, x]) => {
    const s = window.mesaTeste
    const t = s.cena.tokens.find((k) => k.nome === nome)
    s.arrastar(t.id, x, t.y)
    s.soltar(t.id, false)
  }, [nome, x])

  await mirar('Capanga')
  await conjurar('Tentáculos de Lodo')
  await doRitual.getByText('Capanga').waitFor()
  conferir((await marcas(doRitual)) === 'false,true', 'Tentáculos: quem conjurou começa de fora')
  await foto(P, 'purgatorio-tentaculos')
  await doRitual.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'o capanga foi agarrado ou resistiu', () => window.mesaTeste.cena.efeitos[0]?.ritual.quando === 'autor')
  await P.waitForTimeout(500)
  conferir(!(await token('Roberto')).condicoes.includes('agarrado'), 'e não é agarrado')
  await P.evaluate(() => window.mesaTeste.alterar((c) => { c.efeitos = []; c.tokens.find((t) => t.nome === 'Capanga').condicoes = [] }))

  await conjurar('Purgatório')
  await doRitual.getByText('Quem é afetado').waitFor()
  conferir((await marcas(doRitual)) === 'false,true', 'Purgatório: só o inimigo é afetado')
  await foto(P, 'purgatorio-conjurar')
  await doRitual.getByRole('button', { name: 'Deixar no mapa' }).click()
  const vulneravel = (nome) => P.evaluate((n) => { const s = window.mesaTeste; return s.descontosDe(s.cena.tokens.find((t) => t.nome === n), null)?.vulnerabilidades.includes('Impacto') ?? false }, nome)
  conferir((await vulneravel('Capanga')) && !(await vulneravel('Roberto')), 'vulnerável só quem é afetado')
  conferir(!(await B.evaluate(() => JSON.stringify(window.mesaTeste.cena.efeitos).includes('escolhas'))), 'os jogadores só recebem o desenho')

  const { x } = await token('Capanga')
  await arrastar('Capanga', x + 420)
  const cartao = P.locator('.perigo')
  await cartao.getByText('tentou sair').waitFor()
  conferir((await token('Capanga')).x === x, 'quem tenta sair volta para onde estava')
  await foto(P, 'purgatorio-sair')
  const troca = cartao.getByRole('button', { name: /contra DT/ })
  if (/passou/.test(await troca.innerText())) await troca.click()
  await cartao.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'o dano de sair', () => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').pv.atual < 300)
  conferir((await token('Capanga')).x === x, 'quem falha leva o dano e fica')
  const { atual } = (await token('Capanga')).pv
  await arrastar('Capanga', x + 420)
  await cartao.getByText('tentou sair').waitFor()
  if (/falhou/.test(await troca.innerText())) await troca.click()
  await cartao.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'o dano de quem passou', (n) => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').pv.atual < n, atual)
  conferir((await token('Capanga')).x === x + 420, 'quem passa leva o dano e sai')
  conferir(!(await vulneravel('Capanga')), 'fora da área, deixa de ser vulnerável')

  const r = await token('Roberto')
  await arrastar('Roberto', r.x - 420)
  await P.waitForTimeout(600)
  conferir(!(await cartao.count()) && (await token('Roberto')).x !== r.x, 'quem conjurou sai à vontade')
  await arrastar('Roberto', r.x)

  // Quem conjurou quis se incluir; agora o jogador arrasta o próprio token.
  await P.getByRole('button', { name: 'Área', exact: true }).click()
  await P.getByText('Sobre Purgatório').click()
  await P.getByRole('checkbox', { name: /Roberto/ }).check()
  await foto(P, 'purgatorio-painel')
  conferir(await vulneravel('Roberto'), 'marcado no painel Área, passa a ser afetado')
  await P.keyboard.press('Escape')
  await B.evaluate((x) => {
    const s = window.mesaTeste
    const t = s.cena.tokens.find((k) => k.nome === 'Roberto')
    s.arrastar(t.id, x, t.y)
    s.soltar(t.id, false)
  }, r.x - 420)
  await cartao.getByText('tentou sair').waitFor()
  await P.waitForTimeout(700)
  conferir((await token('Roberto')).x === r.x && (await cartao.count()) === 1, 'o token do jogador também é segurado, com um teste só')
  await esperar(B, 'a tela do jogador acompanha', (x) => Math.abs(window.mesaTeste.cena.tokens.find((t) => t.nome === 'Roberto').x - x) < 1, r.x)
  await cartao.getByRole('button', { name: 'Dispensar este perigo' }).click()
  await esperar(P, 'fechar deixa sair', (x) => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Roberto').x !== x, r.x)
  conferir(true, 'fechar o cartão deixa sair sem teste')
})
