// Manobras, investida, golpe de misericórdia, fintar e assustar: na ficha (computador, celular e 360 pontos).
// Basta `npm run dev`, sem emuladores.
import { testarFicha } from './apoio-ficha.mjs'

const ataque = (id, name, range, skill, damage) => ({ id, name, range, skill, damage, attackBonus: 0, damageType: 'Corte', itemId: null })

await testarFicha(async ({ confere, avisos, naFicha, botao, foto, fecharAvisos, secao, abrir, p }) => {
  await abrir({ info: { name: 'Roberto', nex: 50 }, attacks: [ataque('fz', 'Fuzil', 'Longo', 'pontaria', '2d10'), ataque('mc', 'Machado', '-', 'luta', '1d8'), ataque('am', 'Amaldiçoar Arma Verdadeiro, Conhecimento da Lâmina Antiga', '-', 'luta', '1d8')] })
  await secao('Combate')
  const aba = (nome) => p.getByRole('tab', { name: nome, exact: true })
  confere('abre em Ataques', (await aba('Ataques').getAttribute('aria-selected')) === 'true' && !(await botao('Rolar Derrubar').count()))
  const [abas, primeiro] = [await aba('Manobras').boundingBox(), await p.locator('#expressao-livre').boundingBox()]
  confere('as abas vêm antes de tudo', abas.y + abas.height <= primeiro.y)
  await foto('ataques')
  await aba('Manobras').click()
  confere('os ataques saem da tela', !(await botao('Rolar Machado').count()))
  confere('só armas corpo a corpo e a mão livre', (await p.locator('.manobras select').locator('option').allTextContents()).join() === 'Amaldiçoar Arma Verdadeiro, Conhecimento da Lâmina Antiga,Machado,Desarmado')
  confere('soltar-se só para quem está agarrado', !(await botao('Rolar Soltar-se').count()))
  const largura = await p.evaluate(() => [...document.querySelectorAll('.manobras, .manobras *')].every((e) => e.getBoundingClientRect().right <= document.documentElement.clientWidth))
  confere('nada passa da borda', largura)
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
  await aba('Manobras').press('ArrowLeft')
  confere('as setas trocam de aba', await botao('Rolar Machado').isVisible())
})
