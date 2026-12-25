// Temas: o do site fica no aparelho, o da ficha vai com ela, e a ficha ao lado do mapa usa o dela.
import { abrirMestre, playwright, SITE } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const erros = []
const igual = (oque, a, b) => {
  if (a !== b) throw new Error(`${oque}: ${JSON.stringify(a)} em vez de ${JSON.stringify(b)}`)
  console.log(`ok     ${oque}`)
}
const { pagina: p, campanha } = await abrirMestre(navegador, { erros })
const mesa = p.url()
const temaDaTela = () => p.evaluate(() => document.documentElement.dataset.tema)
const id = await p.evaluate(async (campaignId) => {
  const { criarAgente } = await import('/src/lib/agentes.ts')
  const { armazenamentoAtual } = await import('/src/lib/armazenamento.ts')
  const a = criarAgente({ campaignId, info: { name: 'Celeste' } })
  await armazenamentoAtual().salvar(a)
  return a.id
}, campanha)

igual('começa no tema padrão', await temaDaTela(), 'sangue')
await p.goto(`${SITE}/#/campanhas`)
await p.getByRole('button', { name: /^Tema do site/ }).click()
await p.getByRole('radio', { name: /^Energia/ }).click()
await p.getByRole('button', { name: 'Pronto' }).click()
igual('site muda na hora', await temaDaTela(), 'energia')
await p.reload()
igual('site continua depois de recarregar', await temaDaTela(), 'energia')

await p.goto(`${SITE}/#/agente/${id}`)
await p.getByRole('button', { name: 'Tema da ficha: igual ao site' }).click()
igual('ficha sem tema segue o site', await temaDaTela(), 'energia')
await p.getByRole('radio', { name: /^Medo/ }).click()
await p.getByRole('button', { name: 'Pronto' }).click()
igual('ficha com tema próprio', await temaDaTela(), 'medo')
await p.getByText('Salvo na conta').waitFor()
await p.waitForTimeout(600)
await p.goto(`${SITE}/#/campanhas`)
await p.waitForFunction(() => document.documentElement.dataset.tema === 'energia')
igual('fora da ficha volta o do site', await temaDaTela(), 'energia')
await p.goto(`${SITE}/#/agente/${id}`)
await p.reload()
await p.waitForFunction(() => document.documentElement.dataset.tema === 'medo')
igual('tema gravado com a ficha', await temaDaTela(), 'medo')

await p.goto(mesa)
await p.waitForFunction(() => window.mesaTeste?.mestre && document.querySelector('.barra.direita'))
await p.getByRole('button', { name: /^Token/ }).first().click()
await p.locator('.cartao-mesa .ficha').first().click()
await p.waitForFunction(() => window.mesaTeste.cena.tokens.length === 1)
await p.keyboard.press('Escape')
await p.locator('.token').first().click()
await p.getByRole('button', { name: 'Abrir a ficha ao lado' }).click({ timeout: 8000 })
await p.locator('.ao-lado .barras').waitFor()
igual('ficha ao lado do mapa usa o tema dela', await p.locator('.ao-lado').getAttribute('data-tema'), 'medo')
igual('a mesa continua no do site', await temaDaTela(), 'energia')
if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO })
if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
