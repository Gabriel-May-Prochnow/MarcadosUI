// Veneno na arma, na ficha: entra pelos detalhes do ataque, vai na rolagem, sai ao acertar ou no fim da cena.
// Basta `npm run dev`, sem emuladores.
import { testarFicha } from './apoio-ficha.mjs'

const venenos = 'ficha.agente.scene.poisons.length'
await testarFicha(async ({ p, confere, avisos, naFicha, botao, abrirCartao, foto, secao, abrir }) => {
  await abrir({ info: { name: 'Roberto', nex: 50 }, attacks: [{ id: 'fc', name: 'Faca', range: '-', skill: 'luta', damage: '1d4', attackBonus: 0, damageType: 'Corte', itemId: null }] })
  await secao('Combate')
  await abrirCartao('Faca')
  await p.getByLabel('Veneno na arma').selectOption('beladona')
  confere('o cartão diz o veneno', await p.getByText('Veneno: Beladona').first().isVisible())
  await p.getByLabel('Veneno na arma').scrollIntoViewIfNeeded()
  await foto('veneno')
  await botao('Rolar Faca').click()
  await avisos.getByRole('button', { name: /Acertou: Beladona/ }).click()
  confere('ao acertar, sai da arma', (await naFicha(venenos)) === 0)
  await p.getByLabel('Veneno na arma').selectOption('curare')
  await p.evaluate(async () => (await import('/src/lib/rolagens.ts')).acabarCena())
  confere('o fim da cena também tira', (await naFicha(venenos)) === 0)
})
