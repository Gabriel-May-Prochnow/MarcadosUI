// Rituais de área: Poeira da Podridão entra no mapa em volta do alvo, fere quem está dentro e volta sozinha no
// começo da vez dele; parar de sustentar tira a área; Capturar Momento explode pelo painel Área; Apagar as Luzes e
// Invólucro de Carne. Os jogadores só recebem o desenho. Com emuladores.
import { testarVez } from './apoio-vez.mjs'

const ritual = (id, name, element, normal, mais = {}) => ({ id, catalogId: id, name, element, range: 'Médio', resistance: '', execution: 'Padrão', circle: 1, target: '', area: '6 m', forms: { normal }, ...mais })
const ficha = {
  nex: 99,
  resources: { pv: { current: 40 }, san: { current: 40 }, pe: { current: 90 } },
  rituals: { dt: 60, list: [
    ritual('poeira-da-podridao', 'Poeira da Podridão', 'Morte', '4d8'),
    ritual('as02-capturar-momento', 'Capturar Momento', 'Morte', '', { forms: { normal: '', discente: '4d8' }, extraCost: { discente: 3 } }),
    ritual('apagar-as-luzes', 'Apagar as Luzes', 'Morte', ''),
    ritual('involucro-de-carne', 'Invólucro de Carne', 'Sangue', ''),
  ] },
}

await testarVez({ ficha, capanga: { defesa: 10, pv: { atual: 90, max: 90 } } }, async ({ P, B, barra, conferir, esperar, token, foto, mirar }) => {
  const doRitual = P.getByRole('status', { name: /^(Ritual|Habilidade): / })
  const conjurar = async (nome, forma = 'Normal') => {
    if (!(await barra.getByRole('button', { name: new RegExp(`^${nome}`) }).count())) await barra.getByRole('button', { name: 'Rituais', exact: true }).click()
    const botao = barra.getByRole('button', { name: new RegExp(`^Usar ${nome}, forma ${forma}`) })
    if (!(await botao.count())) await barra.getByRole('button', { name: new RegExp(`^${nome}`) }).first().click()
    await botao.click()
  }
  const areas = () => P.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena.efeitos)))
  await mirar('Capanga')
  await conjurar('Poeira da Podridão')
  await doRitual.getByText('Capanga').waitFor()
  conferir((await areas()).length === 1, 'a área entra no mapa')
  await foto(P, 'poeira')
  await foto(B, 'poeira-jogador')
  const roberto = doRitual.getByRole('checkbox', { name: /Roberto/ })
  if (await roberto.count()) await roberto.uncheck()
  await doRitual.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'o dano saiu', () => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').pv.atual < 90)
  const [area] = await areas()
  conferir(area?.ritual.quando === 'comeco' && area.nome === 'Poeira da Podridão', 'aplicada, a área fica no mapa')
  conferir(!(await B.evaluate(() => JSON.stringify(window.mesaTeste.cena.efeitos).includes('esp:'))), 'os jogadores só recebem o desenho')
  await P.evaluate(() => window.mesaTeste.passarVez(1))
  await P.locator('.perigo').getByText('Capanga').waitFor()
  conferir(true, 'no começo da vez de quem está dentro, volta sozinha')
  await foto(P, 'volta')
  await P.locator('.perigo').getByRole('button', { name: 'Dispensar este perigo' }).click()

  await P.evaluate(() => window.mesaTeste.passarVez(1))
  await barra.waitFor()
  await P.waitForTimeout(400)
  const outro = P.locator('.perigo').getByRole('button', { name: 'Dispensar este perigo' })
  if (await outro.count()) await outro.first().click()
  await barra.getByRole('group', { name: 'Rituais sustentados' }).getByRole('button', { name: /Parar/ }).click()
  await esperar(P, 'a área saiu', () => !window.mesaTeste.cena.efeitos.length)
  conferir(true, 'parar de sustentar tira a área')

  await conjurar('Capturar Momento', 'Discente')
  await doRitual.getByRole('button', { name: 'Deixar no mapa' }).click()
  await P.getByRole('button', { name: 'Área', exact: true }).click()
  await P.getByText('Sobre Capturar Momento').click()
  await foto(P, 'painel')
  await P.getByRole('button', { name: 'Explodir' }).click()
  await P.locator('.perigo').getByText('Capanga').waitFor()
  conferir(!(await areas()).length, 'o símbolo explode e some')
  await P.locator('.perigo').getByRole('button', { name: 'Dispensar este perigo' }).click()
  await P.keyboard.press('Escape')

  await P.evaluate(() => { const s = window.mesaTeste; s.alterar((c) => { Object.assign(c.tokens.find((t) => t.nome === 'Capanga'), { luz: 9 }) }) })
  await conjurar('Apagar as Luzes')
  await doRitual.getByRole('button', { name: /^Apagar as luzes/ }).click()
  await doRitual.getByText('Uma luz apagada.').waitFor()
  conferir((await token('Capanga')).luz === null, 'a luz em volta apaga')
  await doRitual.getByRole('button', { name: 'Pronto' }).click()
  await conjurar('Invólucro de Carne')
  await doRitual.getByRole('button', { name: 'Adicionar a cópia' }).click()
  await esperar(P, 'a cópia entrou', () => window.mesaTeste.cena.tokens.some((t) => t.nome === 'Cópia de Roberto' && !t.fichaId && t.pv.atual === t.pv.max))
  conferir(true, 'Invólucro de Carne adiciona a cópia')
})
