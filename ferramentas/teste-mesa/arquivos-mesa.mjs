// Arquivos Secretos na mesa: um poder e um item que atingem alguém chegam ao mestre com o teste certo, e a Gaiola do
// Corvo fica no mapa. Os jogadores só recebem o desenho. Com emuladores.
import { abrirCartao } from './apoio.mjs'
import { testarVez } from './apoio-vez.mjs'

const ficha = {
  nex: 99,
  attributes: { AGI: 60, FOR: 2, INT: 2, PRE: 40, VIG: 2 },
  resources: { pv: { current: 40 }, san: { current: 40 }, pe: { current: 60 } },
  abilities: [{ title: 'Causar Culpa', automatic: true }],
  inventory: { items: [
    { id: 'cranio', name: 'Crânio Dominador', catalogId: 'as03-cranio-dominador', qty: 1 },
    { id: 'gaiola', name: 'Gaiola do Corvo', catalogId: 'as03-gaiola-do-corvo', qty: 1 },
  ] },
}

await testarVez({ ficha, capanga: { defesa: 10, pv: { atual: 200, max: 200 } } }, async ({ P, B, barra, conferir, esperar, foto, mirar }) => {
  const cartao = P.getByRole('status', { name: /^(Ritual|Habilidade): / })
  const lado = B.getByRole('complementary', { name: 'Ficha' })
  const secao = (nome) => lado.getByRole('button', { name: nome }).or(lado.getByRole('tab', { name: nome })).first().click()
  const usar = async (nome, texto) => {
    const fechar = B.locator('.avisos').getByRole('button', { name: 'Fechar' })
    while (await fechar.count()) await fechar.first().click()
    await abrirCartao(lado, nome)
    await lado.locator('button:visible').filter({ hasText: texto }).first().click()
    await cartao.waitFor()
  }
  await mirar('Capanga')
  await barra.getByRole('button', { name: 'Ficha', exact: true }).click()

  await secao(/Poderes|Habilidades/)
  await usar('Causar Culpa', /^\s*Causar Culpa(?! *Editar)[^]*PE/)
  await foto(P, 'culpa')
  const alvo = cartao.getByRole('checkbox', { name: /Capanga/ })
  if (await alvo.count()) await alvo.check()
  await cartao.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'ficou indefeso', () => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').condicoes.includes('indefeso'))
  conferir(true, 'causar culpa deixa indefeso')

  await secao(/Itens|Inventário/)
  await usar('Crânio Dominador', /Invocar correntes/)
  await foto(P, 'cranio')
  if (await alvo.count()) await alvo.check()
  await cartao.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'ficou paralisado', () => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').condicoes.includes('paralisado'))
  conferir(true, 'as correntes do Crânio paralisam')

  await usar('Gaiola do Corvo', /Abrir a gaiola/)
  await foto(P, 'gaiola')
  await cartao.getByRole('button', { name: /Aplicar|Deixar no mapa/ }).first().click()
  await esperar(P, 'a gaiola ficou', () => window.mesaTeste.cena.efeitos.length === 1)
  conferir(!(await B.evaluate(() => JSON.stringify(window.mesaTeste.cena.efeitos).includes('esp:'))), 'a gaiola fica no mapa, e os jogadores só recebem o desenho')
})
