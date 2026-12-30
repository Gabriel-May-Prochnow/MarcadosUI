// Cobertura, camuflagem, atacante cego e dano massivo na mesa. Com emuladores.
import { testarVez } from './apoio-vez.mjs'

const ficha = { attacks: [{ id: 'fc', name: 'Faca', range: '-', skill: 'luta', damage: '4', attackBonus: 60, damageType: 'Corte', itemId: null }] }

await testarVez({ ficha, capanga: { defesa: 10, pv: { atual: 90, max: 90 } } }, async ({ P, barra, conferir, esperar, token, foto, mirar }) => {
  const dano = P.locator('.dano')
  const botao = (nome) => dano.getByRole('button', { name: nome })
  await mirar('Capanga')
  await barra.getByRole('button', { name: /Faca/ }).click()
  await dano.getByText('Acertou').waitFor()
  conferir(!(await botao('Cobertura, +5').isVisible()), 'as proteções começam fechadas')
  await foto(P, 'fechado')
  await dano.getByText('Cobertura ou camuflagem').click()
  await botao('Cobertura, +5').click()
  await dano.getByText('contra Defesa 15').waitFor()
  await botao('Total, 50%').click()
  const linha = await dano.getByText(/Camuflagem total: \d+ no d10/).innerText()
  const d10 = Number(/: (\d+) no/.exec(linha)[1])
  conferir((await dano.locator('.veredito').innerText()).startsWith(d10 <= 5 ? 'Errou' : 'Acertou'), `o d10 decide (${d10})`)
  await foto(P, 'protegido')
  await botao('Total, 50%').click()
  await botao('Tirar 4').click()
  conferir((await token('Capanga')).pv.atual === 86, 'tira os PV')

  // Cego, quem ataca erra metade das vezes; a cobertura marcada antes continua até o alvo andar.
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.tokens.find((t) => t.nome === 'Capanga').x += 1)))
  await P.evaluate(() => window.mesaTeste.mudarCondicao([window.mesaTeste.cena.tokens.find((t) => t.fichaId).id], 'cego', true))
  await barra.getByRole('button', { name: /Faca/ }).click()
  await dano.getByText(/Camuflagem total: \d+ no d10/).waitFor()
  conferir((await botao('Cobertura, +5').getAttribute('aria-pressed')) === 'false', 'andou, saiu da cobertura; cego, camuflagem total')
  await dano.getByRole('button', { name: 'Dispensar este dano' }).click()

  // Dano massivo no personagem.
  const { id, pv } = await token()
  const golpe = Math.ceil(pv.max / 2)
  await P.evaluate(([id, max]) => window.mesaTeste.mudarPv(id, max), [id, pv.max])
  await P.evaluate(([id, n]) => window.mesaTeste.somarPv([id], -n), [id, golpe])
  const massivo = P.locator('.massivo')
  await massivo.getByText(`Fortitude DT ${15 + 2 * Math.floor(golpe / 10)}`).waitFor()
  await foto(P, 'massivo')
  const troca = massivo.getByRole('button', { name: /Tocar para trocar/ })
  if (/passou/.test(await troca.innerText())) await troca.click()
  await massivo.getByRole('button', { name: 'Cai com 0 PV' }).click()
  await esperar(P, 'caiu e está morrendo', () => { const f = window.mesaTeste.fichas[0]; return f.pv.atual === 0 && f.condicoes.includes('morrendo') })
  conferir(!(await massivo.count()), 'falhou: 0 PV e morrendo')
  await P.evaluate(([id, c]) => window.mesaTeste.somarPv([id, c], -80), [id, (await token('Capanga')).id])
  await P.waitForTimeout(400)
  conferir(!(await massivo.count()), 'inimigo e quem já caiu não fazem o teste')
})
