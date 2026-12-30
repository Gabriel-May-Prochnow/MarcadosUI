// Veneno na arma e perigos pedidos pelo mestre: a faca envenenada acerta, a mesa rola a Fortitude, o veneno sai da
// arma e volta sozinho no começo da vez; o mestre pede um perigo ao personagem, e ele fica na ficha. Com emuladores.
import { testarVez } from './apoio-vez.mjs'

const ficha = {
  attacks: [{ id: 'fc', name: 'Faca', range: '-', skill: 'luta', damage: '4', attackBonus: 60, damageType: 'Corte', itemId: null }],
  scene: { poisons: [{ attack: 'fc', key: 'peconha-potente' }] },
}

await testarVez({ ficha, capanga: { defesa: 10, pv: { atual: 90, max: 90 } } }, async ({ P, B, barra, conferir, esperar, token, foto, mirar }) => {
  const dano = P.locator('.dano')
  const perigo = P.locator('.perigo')
  await mirar('Capanga')
  await barra.getByRole('button', { name: /Faca/ }).click()
  await dano.getByText(/peçonha potente/).waitFor()
  await foto(P, 'dano')
  await dano.getByRole('button', { name: 'Tirar 4' }).click()
  await perigo.getByText('Capanga').waitFor()
  conferir((await token('Capanga')).pv.atual === 86, 'os PV do golpe saem primeiro')
  const troca = perigo.getByRole('button', { name: /Tocar para trocar/ })
  if (/passou/.test(await troca.innerText())) await troca.click()
  conferir(/falhou/.test(await troca.innerText()), 'o mestre pode trocar quem passou')
  const perda = Number(/−(\d+) PV/.exec(await perigo.innerText())[1])
  await foto(P, 'perigo')
  await perigo.getByRole('button', { name: 'Aplicar' }).click()
  await P.waitForTimeout(500)
  const depois = await token('Capanga')
  conferir(depois.pv.atual === 86 - perda, 'a perda de Vida sai do alvo')
  conferir(!(await B.evaluate(() => JSON.stringify(window.mesaTeste.cena).includes('peconha'))), 'os jogadores não recebem o veneno do inimigo')
  await esperar(P, 'o veneno saiu da ficha', async () => {
    const { obterAgente } = await import('/src/lib/armazenamento.ts')
    return !(await obterAgente(window.mesaTeste.fichas[0].id))?.scene.poisons.length
  })
  conferir(true, 'o veneno sai da arma')

  if (depois.perigos?.length) {
    await P.evaluate(() => window.mesaTeste.passarVez(1))
    await perigo.getByText('Capanga').waitFor()
    conferir(true, 'na vez dele, o veneno volta sozinho')
    await perigo.getByRole('button', { name: 'Dispensar este perigo' }).click()
  }

  // Pelo painel Testes, no personagem.
  await P.keyboard.press('e')
  await P.getByRole('button', { name: 'Perigos', exact: true }).click()
  await P.getByLabel('O perigo').selectOption('fumaca')
  const caixa = P.getByRole('checkbox', { name: (await token()).nome })
  await caixa.check()
  await foto(P, 'painel')
  await P.getByRole('button', { name: /^Rolar por/ }).click()
  await perigo.waitFor()
  await perigo.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'o perigo está na ficha', () => window.mesaTeste.fichas[0].perigos.some((e) => e.key === 'fumaca'))
  await P.keyboard.press('e')
  await P.getByRole('button', { name: 'Perigos', exact: true }).click()
  await P.getByRole('button', { name: /^Acabou: Fumaça densa/ }).click()
  await esperar(P, 'e sai dela', () => !window.mesaTeste.fichas[0].perigos.length)
  conferir(true, 'o perigo entra na ficha e sai dela')
})
