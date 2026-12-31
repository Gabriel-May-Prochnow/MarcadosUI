// Habilidades das ameaças: na vez do inimigo a lista abre ao tocar; a que pega todos já vem com os personagens do
// alcance, o mestre troca quem passou e aplica; o que volta a cada turno volta sozinho; os jogadores não recebem
// nada disso. Com emuladores.
import { testarVez } from './apoio-vez.mjs'

await testarVez({ capanga: { ameaca: 'as05-memofligico', pv: { atual: 60, max: 90 } } }, async ({ P, B, conferir, esperar, token, foto }) => {
  const perigo = P.locator('.perigo')
  const vez = P.getByRole('region', { name: 'Vez do inimigo' })
  const abrir = async (nome) => {
    if (!(await vez.locator('.todas').evaluate((d) => d.open))) await vez.getByText(/^Habilidades \(/).click()
    const linha = vez.locator('.todas > details').filter({ has: P.locator('summary', { hasText: nome }) })
    if (!(await linha.evaluate((d) => d.open))) await linha.locator('summary').click()
    return linha
  }
  const trocar = async (id) => {
    await P.evaluate(async (id) => {
      const s = window.mesaTeste
      s.alterar((c) => { c.tokens.find((t) => t.nome === 'Capanga').ameaca = id })
    }, id)
    await vez.getByText(/^Habilidades \(/).waitFor()
  }
  const falhar = async () => {
    const troca = perigo.getByRole('button', { name: /Tocar para trocar/ })
    if (/passou/.test(await troca.innerText())) await troca.click()
  }
  // A presença da criatura é pedida à parte.
  await P.addLocatorHandler(P.getByRole('button', { name: 'Agora não' }), (b) => b.click())
  await P.evaluate(() => window.mesaTeste.passarVez(1))
  await vez.waitFor()
  await foto(P, 'fechada')
  conferir(!(await vez.getByText('Causar pesadelo').isVisible()), 'as habilidades começam fechadas')

  let linha = await abrir('Afetar os sentidos')
  conferir(/Vontade DT 29/.test(await linha.innerText()), 'a habilidade diz o teste e a DT')
  await foto(P, 'aberta')
  await linha.getByRole('button', { name: 'Usar em Roberto' }).click()
  await perigo.getByText('Roberto', { exact: false }).first().waitFor()
  await falhar()
  await foto(P, 'no-alvo')
  await perigo.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'cego e surdo', () => ['cego', 'surdo'].every((c) => window.mesaTeste.cena.tokens.find((t) => t.fichaId).condicoes.includes(c)))
  conferir(true, 'quem falha fica com as condições')

  // Em todos, com dano igual e uma vez por cena.
  await trocar('as05-interflorado')
  linha = await abrir('Guincho gutural')
  await linha.getByRole('button', { name: 'Usar', exact: true }).click()
  await perigo.getByText('Conhecimento', { exact: false }).first().waitFor({ timeout: 2000 }).catch(() => {})
  conferir(await perigo.getByText('Roberto').first().isVisible(), 'a que pega todos já traz quem está no alcance')
  await perigo.getByRole('button', { name: 'Dispensar este perigo' }).click()

  // Volta sozinho no fim ou no começo da vez de quem está preso.
  await trocar('as02-felino-infernal')
  linha = await abrir(/^Boca da loucura$/)
  await linha.getByRole('button', { name: 'Usar em Roberto' }).click()
  await falhar()
  await perigo.getByRole('button', { name: 'Aplicar' }).click()
  await esperar(P, 'preso na boca', () => window.mesaTeste.fichas[0].perigos.some((e) => e.key.startsWith('esp:Boca')))
  conferir(!(await B.evaluate(() => JSON.stringify(window.mesaTeste.cena).includes('esp:'))), 'os jogadores não recebem a habilidade')
  await P.evaluate(() => window.mesaTeste.passarVez(1))
  await perigo.getByText(/Sangue|PV/).first().waitFor()
  conferir(!(await perigo.getByRole('button', { name: /Tocar para trocar/ }).count()), 'na vez dele o dano volta, sem teste')
  await foto(P, 'volta')
  await perigo.getByRole('button', { name: 'Aplicar' }).click()

  // Cura no começo da vez dela.
  await trocar('as06-hikikomori').catch(() => {})
  await P.evaluate(() => window.mesaTeste.passarVez(1))
  const antes = (await token('Capanga')).pv.atual
  await vez.getByRole('button', { name: 'Recuperar 5 PV' }).click()
  await esperar(P, 'a cura entrou', (n) => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Capanga').pv.atual === n + 5, antes)
  await foto(P, 'cura')
  conferir(true, 'a cura do começo da vez entra nos PV')
})
