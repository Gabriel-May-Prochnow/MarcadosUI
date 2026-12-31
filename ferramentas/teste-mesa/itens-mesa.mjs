// Itens que atingem alguém, usados na ficha ao lado do mapa: a granada abre a área para o mestre, o taser pede o
// teste do alvo, a fumaça fica no mapa e um selo chega à mesa mesmo já gasto. Os jogadores não veem. Com emuladores.
import { abrirCartao } from './apoio.mjs'
import { testarVez } from './apoio-vez.mjs'

const item = (name, catalogId, mais = {}) => ({ id: catalogId, name, catalogId, qty: 1, ...mais })
const ficha = {
  nex: 99,
  attributes: { AGI: 60, FOR: 2, INT: 2, PRE: 2, VIG: 2 },
  resources: { pv: { current: 40 }, san: { current: 40 }, pe: { current: 60 } },
  rituals: { dt: 60, list: [] },
  inventory: { items: [item('Granada de fragmentação', 'granada-de-fragmentacao'), item('Taser', 'taser'), item('Fumaça', 'granada-de-fumaca'), item('Selo: Decadência', 'selos-paranormais', { seal: { supreme: true, ritual: { name: 'Decadência', catalogId: 'decadencia', element: 'Morte', circle: 1, range: 'Toque', target: '1 ser', resistance: 'Fortitude reduz à metade', forms: { normal: '2d8+2' } } } })] },
}

await testarVez({ ficha, capanga: { defesa: 10, pv: { atual: 200, max: 200 } } }, async ({ P, B, barra, conferir, esperar, token, foto, mirar }) => {
  const doItem = P.getByRole('status', { name: /^(Ritual|Habilidade): / })
  const lado = B.getByRole('complementary', { name: 'Ficha' })
  await mirar('Capanga')
  await barra.getByRole('button', { name: 'Ficha', exact: true }).click()
  await lado.getByRole('button', { name: /Itens|Inventário/ }).or(lado.getByRole('tab', { name: /Itens|Inventário/ })).first().click()
  const usar = async (nome, botao) => {
    const fechar = B.locator('.avisos').getByRole('button', { name: 'Fechar' })
    while (await fechar.count()) await fechar.first().click()
    await abrirCartao(lado, nome)
    await lado.getByRole('button', { name: botao }).click()
  }
  await usar('Granada de fragmentação', /: Explodir 8d6/)
  await doItem.getByText('Capanga').waitFor()
  await foto(P, 'granada')
  const roberto = doItem.getByRole('checkbox', { name: /Roberto/ })
  if (await roberto.count()) await roberto.uncheck()
  await doItem.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'o dano saiu', () => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').pv.atual < 200)
  conferir(!(await P.evaluate(() => window.mesaTeste.cena.efeitos.length)), 'a granada fere e não fica no mapa')

  await usar('Taser', /^Taser: Rolar 1d6/)
  await doItem.waitFor()
  await foto(P, 'taser')
  const alvo = doItem.getByRole('checkbox', { name: /Capanga/ })
  if (await alvo.count()) await alvo.check()
  await doItem.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'ficou atordoado', () => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').condicoes.includes('atordoado'))
  conferir(true, 'o taser atordoa')

  await usar('Fumaça', /: Arremessar/)
  await doItem.waitFor()
  await foto(P, 'fumaca')
  await doItem.getByRole('button', { name: /Aplicar|Deixar no mapa/ }).first().click()
  await esperar(P, 'a fumaça ficou', () => window.mesaTeste.cena.efeitos.some((e) => e.nome === 'Granada de fumaça'))
  await esperar(P, 'ficou cego', () => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').condicoes.includes('cego'))
  conferir(true, 'a fumaça fica no mapa e cega')
  conferir(!(await B.evaluate(() => JSON.stringify(window.mesaTeste.cena.efeitos).includes('esp:'))), 'os jogadores só recebem o desenho')

  const antes = (await token('Capanga')).pv.atual
  await usar('Selo: Decadência', /^Usar Selo: Decadência/)
  const cartao = P.getByRole('button', { name: /^Tirar \d+/ }).first()
  await cartao.waitFor()
  await foto(P, 'selo')
  await cartao.click()
  await esperar(P, 'o selo feriu', (antes) => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').pv.atual < antes, antes)
  conferir(true, 'o ritual do selo chega à mesa')
})
