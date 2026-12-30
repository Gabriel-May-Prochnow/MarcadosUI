// Manobras na mesa: a jogadora derruba pela barra "Sua vez", a mesa rola pelo inimigo e o mestre aplica; o
// inimigo empurra o personagem; ninguém além do mestre vê o teste de quem resiste. Com emuladores.
import { testarVez } from './apoio-vez.mjs'

// O bônus deixa o resultado certo: a faca sempre vence, e o Capanga começa com Luta fraca.
const ficha = { attacks: [{ id: 'fc', name: 'Faca', range: '-', skill: 'luta', damage: '1d4+2', attackBonus: 60, damageType: 'Corte', itemId: null }] }
const capanga = { acoes: [{ nome: 'Soco', teste: { dados: 1, bonus: -50 }, dano: '1d3', alcance: 'toque' }] }

await testarVez({ ficha, capanga }, async ({ P, B, barra, conferir, token, foto, mirar }) => {
  const cartao = P.locator('.confronto')
  await mirar('Capanga')
  await barra.getByRole('button', { name: 'Manobras' }).click()
  await foto(B, 'barra')
  await barra.getByRole('button', { name: 'Rolar Derrubar' }).click()
  await cartao.getByText('Venceu').waitFor()
  await foto(P, 'mestre')
  conferir(!(await B.locator('.confronto').count()), 'só o mestre vê o confronto')
  conferir(!(await barra.getByRole('button', { name: 'Rolar Derrubar' }).count()), 'a barra volta aos ataques')
  const antes = await token('Capanga')
  await cartao.getByRole('button', { name: 'Caído e empurrar 1,5 m' }).click()
  await cartao.waitFor({ state: 'detached' })
  const depois = await token('Capanga')
  conferir(depois.condicoes.includes('caido'), 'o alvo cai')
  conferir(depois.x === antes.x + 70 && depois.y === antes.y, 'e anda um quadrado para longe')

  // O inimigo empurra o personagem; a parede segura.
  await P.evaluate(() => {
    const s = window.mesaTeste
    s.alterar((c) => {
      const t = c.tokens.find((t) => t.nome === 'Capanga')
      t.x -= 70
      t.acoes[0].teste.bonus = 200
      c.paredes.push({ id: 'pa', x1: 70 * 4, y1: 0, x2: 70 * 4, y2: 700, porta: null })
    })
    s.passarVez(1)
  })
  await P.getByText('Manobras', { exact: true }).click()
  await foto(P, 'inimigo')
  await P.getByRole('button', { name: 'Empurrar', exact: true }).click()
  await cartao.getByText('Venceu').waitFor()
  const nome = await P.evaluate(() => window.mesaTeste.cena.tokens.find((t) => t.fichaId).nome)
  const roberto = await token(nome)
  await cartao.getByRole('button', { name: /^Empurrar/ }).click()
  await P.waitForTimeout(400)
  conferir((await token(nome)).x === roberto.x - 140, 'empurrado até a parede, sem passar')
})
