// Manobras, investida, golpe de misericórdia, fintar e assustar: na ficha (computador, celular e 360 pontos).
// Basta `npm run dev`, sem emuladores.
import { testarFicha } from './apoio-ficha.mjs'

const ataque = (id, name, range, skill, damage) => ({ id, name, range, skill, damage, attackBonus: 0, damageType: 'Corte', itemId: null })

await testarFicha(async ({ confere, avisos, naFicha, botao, abrirCartao, foto, fecharAvisos, secao, abrir, p }) => {
  await abrir({ info: { name: 'Roberto', nex: 50 }, attacks: [ataque('fz', 'Fuzil', 'Longo', 'pontaria', '2d10'), ataque('mc', 'Machado', '-', 'luta', '1d8')] })
  await secao('Combate')
  confere('fechado, não mostra as manobras', !(await botao('Rolar Derrubar').count()))
  await abrirCartao('Manobras')
  confere('só armas corpo a corpo e a mão livre', (await p.locator('.manobras select').locator('option').allTextContents()).join() === 'Machado,Desarmado')
  confere('soltar-se só para quem está agarrado', !(await botao('Rolar Soltar-se').count()))
  await foto('manobras')
  await botao('Rolar Derrubar').click()
  await avisos.getByText('Derrubar: Luta').waitFor()
  confere('o aviso diz contra o quê', (await avisos.innerText()).includes('Compare com Luta do alvo'))
  await fecharAvisos()
  await botao('Rolar Golpe de misericórdia').click()
  await avisos.getByText(/1d4 = [1-4]\. (Morre|Não morre)/).waitFor()
  confere('misericórdia é sempre crítico', /crítico/i.test(await avisos.innerText()))
  await fecharAvisos()
  const defesa = await naFicha('ficha.calc.defesa.total ?? ficha.calc.defesa')
  await botao('Rolar Investida').click()
  await p.waitForTimeout(300)
  confere('investida tira 5 da Defesa', (await naFicha('ficha.calc.defesa.total ?? ficha.calc.defesa')) === defesa - 5)
  await foto('investida')
})
