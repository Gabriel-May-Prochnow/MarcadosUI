// Rituais que fazem algo no alvo e as ações do turno: Definhar pela barra "Sua vez", o mestre aplica; Ferver
// Sangue é sustentado, volta no começo da vez do alvo e acaba quando a pessoa para; a contagem de ações. Com emuladores.
import { testarVez } from './apoio-vez.mjs'

const ritual = (id, name, element, resistance, normal, execution = 'Padrão') => ({ id, catalogId: id, name, element, range: 'Curto', resistance, execution, circle: 1, target: '1 ser', forms: { normal } })
const ficha = {
  nex: 99,
  attacks: [{ id: 'fc', name: 'Faca', range: '-', skill: 'luta', damage: '4', attackBonus: 60, damageType: 'Corte', itemId: null }],
  abilities: [{ id: 'ad', title: 'Surto de Adrenalina' }, { id: 'al', title: 'Sempre Alerta' }],
  resources: { pv: { current: 40 }, san: { current: 40 }, pe: { current: 40 } },
  rituals: { dt: 60, list: [ritual('definhar', 'Definhar', 'Morte', 'Fortitude parcial', ''), ritual('ferver-sangue', 'Ferver Sangue', 'Sangue', 'Fortitude parcial', '10')] },
}

await testarVez({ ficha, capanga: { defesa: 10, pv: { atual: 90, max: 90 } } }, async ({ P, B, barra, conferir, esperar, token, foto, mirar }) => {
  const doRitual = P.getByRole('status', { name: /^Ritual: / })
  const acoes = barra.getByRole('group', { name: 'Ações deste turno' })
  const conta = async () => (await acoes.innerText()).replace(/\s+/g, ' ').trim()
  const conjurar = async (nome) => {
    await barra.getByRole('button', { name: 'Rituais', exact: true }).click()
    await barra.getByRole('button', { name: new RegExp(`^${nome}`) }).first().click()
    await barra.getByRole('button', { name: new RegExp(`^Usar ${nome}, forma Normal`) }).click()
  }
  conferir(/Padrão 1 Movimento 1/.test(await conta()), 'começa com uma de cada')
  await mirar('Capanga')
  await conjurar('Definhar')
  await doRitual.getByText('Capanga').waitFor()
  conferir(/fatigado/.test(await doRitual.innerText()), 'DT 60: falha, e fica fatigado')
  await foto(P, 'definhar')
  await doRitual.getByRole('button', { name: 'Aplicar' }).click()
  await P.waitForTimeout(400)
  conferir((await token('Capanga')).condicoes.includes('fatigado'), 'a condição entra no alvo')
  conferir(/Padrão 0/.test(await conta()), 'conjurar gasta a ação padrão')

  await acoes.getByRole('button', { name: /Ação$/ }).click()
  await foto(B, 'acoes')
  await barra.getByRole('button', { name: /Surto de Adrenalina.*ação padrão/i }).click()
  await B.waitForTimeout(300)
  conferir(/Padrão 1/.test(await conta()), 'Surto de Adrenalina dá mais uma')
  await acoes.getByRole('button', { name: /Ação$/ }).click()
  await barra.getByText('já usada na rodada').first().waitFor()
  await foto(B, 'acoes-2')
  await barra.getByRole('button', { name: /Sempre Alerta/ }).click()
  await B.waitForTimeout(300)
  conferir(/Padrão 2/.test(await conta()), 'Sempre Alerta também')
  await B.locator('.avisos').getByRole('button', { name: 'Desfazer' }).last().click()
  await B.waitForTimeout(300)
  conferir(/Padrão 1/.test(await conta()), 'Desfazer devolve a ação e a marca')

  await P.evaluate(() => { const s = window.mesaTeste; s.alterar((c) => { c.tokens.find((t) => t.fichaId).y += 70 }); })
  await B.waitForTimeout(600)
  conferir(/Movimento 0/.test(await conta()), 'andar gasta a de movimento')

  await conjurar('Ferver Sangue')
  await doRitual.getByText('Capanga').waitFor()
  await foto(P, 'ferver')
  await doRitual.getByRole('button', { name: 'Aplicar' }).click()
  await P.waitForTimeout(500)
  const t = await token('Capanga')
  conferir(t.pv.atual < 90 && t.perigos?.some((e) => e.key.startsWith('ritual:ferver-sangue:')), `o dano sai e o ritual continua nele (${t.pv.atual})`)
  conferir(!(await B.evaluate(() => JSON.stringify(window.mesaTeste.cena).includes('ferver-sangue'))), 'os jogadores não recebem o que está no inimigo')
  await barra.getByRole('group', { name: 'Rituais sustentados' }).waitFor()
  await foto(B, 'sustentado')
  await P.waitForTimeout(1500)
  await P.evaluate(() => window.mesaTeste.passarVez(1))
  await P.locator('.perigo').getByText('Capanga').waitFor()
  conferir(true, 'no começo da vez dele, volta sozinho')
  await P.locator('.perigo').getByRole('button', { name: 'Aplicar' }).click()
  await P.evaluate(() => window.mesaTeste.passarVez(1))
  await barra.waitFor()
  await B.waitForTimeout(500)
  conferir(/Padrão 1 Movimento 1/.test(await conta()), `turno novo, ações novas: ${await conta()}`)
  await barra.getByRole('button', { name: 'Parar Ferver Sangue' }).click()
  await esperar(P, 'parar tira o ritual do alvo', () => !window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').perigos?.length)
  conferir(true, 'parar de sustentar acaba com ele no alvo')
})
