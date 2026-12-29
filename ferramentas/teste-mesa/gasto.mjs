// Gasto automático de PE: rituais e habilidades, PE insuficiente, desfazer, modo teste e Determinação.
// Ficha neste aparelho: basta `npm run dev`, sem emuladores. Computador, celular e tela pequena.
import { abrirCartao, playwright, SITE, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []

async function rodar(aparelho, opcoes) {
  const contexto = await navegador.newContext(opcoes)
  await contexto.addInitScript(() => localStorage.setItem('ficha-op:dados3d', '{"ligado":false,"som":false}'))
  const p = await contexto.newPage()
  p.setDefaultTimeout(10_000)
  vigiar(p, aparelho, erros)
  const celular = aparelho !== 'computador'
  const confere = (oque, certo) => {
    if (!certo) throw new Error(`${aparelho}: ${oque}`)
    console.log(`ok     ${aparelho}: ${oque}`)
  }
  const botao = (name) => p.getByRole('button', { name })
  const foto = async (nome) => {
    confere(`${nome} cabe na largura`, await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` })
  }
  await p.goto(SITE)
  const id = await p.evaluate(async () => {
    const { criarAgente } = await import('/src/lib/agentes.ts')
    const { salvarAgente } = await import('/src/lib/armazenamento.ts')
    const a = criarAgente({
      info: { name: 'Celeste', class: 'Ocultista', classCalc: 'Ocultista' },
      nex: 25,
      attributes: { PRE: 3 },
      abilities: [{ title: 'NEX 5% - Ataque Especial' }, { title: 'Só passiva' }, { title: 'Inventada', description: 'Você pode gastar 3 PE para brilhar.' }],
      rituals: { list: [
        { name: 'Decadência inventada', element: 'Morte', circle: 1, forms: { normal: '2d8+2', discente: '3d8+3', verdadeiro: '8d8+8' }, extraCost: { discente: 2, verdadeiro: 5 } },
        { name: 'Sem dados', element: 'Medo', circle: 4 },
      ] },
    })
    a.resources.pe.current = 20
    a.resources.pd.current = 9
    await salvarAgente(a)
    return a.id
  })
  await p.goto(`${SITE}/#/agente/${id}`)
  const secao = (nome) => (celular ? p.locator('.barra-partes button') : p.getByRole('tab')).filter({ hasText: nome }).click()
  const pe = async () => Number(celular ? (await p.locator('.faixa strong').last().textContent()).split('/')[0] : await p.getByLabel('Esforço atual').inputValue())
  const avisos = p.locator('.avisos')

  await secao('Rituais')
  await foto('rituais')
  await abrirCartao(p, 'Decadência inventada')
  await botao('Usar Decadência inventada, forma Discente: 3 PE e rolar 3d8+3').click()
  await avisos.getByText('ficou com 17').waitFor()
  confere('o ritual rola e gasta o PE da forma', (await pe()) === 17 && (await avisos.locator('.rolagem').count()) === 1)
  await foto('gastou')
  await botao('Desfazer').click()
  confere('desfazer devolve o PE', (await pe()) === 20)
  await abrirCartao(p, 'Decadência inventada')
  await botao(/^Usar Decadência inventada, forma Verdadeiro/).click()
  await avisos.getByText('Passa do seu limite de 5 PE por turno.').waitFor()
  await abrirCartao(p, 'Sem dados')
  await botao('Usar Sem dados, forma Normal: 10 PE').click()
  confere('ritual sem dados também gasta', (await pe()) === 4)

  await abrirCartao(p, 'Sem dados')
  await botao('Usar Sem dados, forma Normal: 10 PE').click()
  await p.getByText('custa 10 PE e você tem 4').waitFor()
  await foto('insuficiente')
  await p.getByRole('button', { name: 'Cancelar' }).click()
  confere('PE insuficiente pergunta, e cancelar não gasta', (await pe()) === 4)
  await abrirCartao(p, 'Sem dados')
  await botao('Usar Sem dados, forma Normal: 10 PE').click()
  await botao('Usar assim mesmo').click()
  await avisos.getByText('ficou com 0').waitFor()
  await avisos.locator('.aviso').filter({ hasText: 'ficou com 0' }).getByRole('button', { name: 'Desfazer' }).click()
  confere('desfazer devolve só o que saiu', (await pe()) === 4)

  await botao('Mais opções').click()
  await p.getByRole('menuitem', { name: /^Modo teste/ }).click()
  await p.getByText('usar não gasta PE').waitFor()
  await foto('teste')
  await abrirCartao(p, 'Decadência inventada')
  await botao(/^Usar Decadência inventada, forma Normal/).click()
  await avisos.getByText('Modo teste: nenhum PE foi gasto').waitFor()
  confere('modo teste rola sem gastar', (await pe()) === 4 && (await avisos.getByText('(Normal) · teste').count()) === 1)

  await secao(/Poderes|Habilidades/)
  confere('o modo teste vale nas habilidades', await p.getByText('usar não gasta PE').isVisible())
  await botao('Sair', { exact: true }).last().click()
  confere('habilidade sem custo não tem botão', (await botao('Usar Só passiva').count()) === 0)
  await foto('habilidades')
  confere('Ataque Especial aponta para Combate', await p.getByText('Use em Combate').isVisible())
  await botao('Usar Inventada: 3 PE').click()
  confere('habilidade gasta o custo da descrição', (await pe()) === 1)
  if (celular) await botao(/^Esforço: .*Mudar/).click()
  await botao('Esforço: somar 5').first().click()
  await p.locator('.alternar').filter({ hasText: 'Inventada' }).click()
  await p.getByLabel('Gastar outro valor').fill('4')
  await foto('outro-valor')
  await p.locator('.outro').getByRole('button', { name: 'Usar' }).click()
  confere('dá para gastar outro valor', (await pe()) === 2)

  await p.getByRole('button', { name: 'Editar', exact: true }).click()
  await p.getByLabel('Custo para usar (PE)').fill('1')
  await foto('editar')
  await botao('Salvar').click()
  await botao('Usar Inventada: 1 PE').click()
  confere('o custo escrito na ficha vale', (await pe()) === 1)

  await p.waitForTimeout(700) // o salvamento automático
  await p.reload()
  await secao('Rituais')
  await abrirCartao(p, 'Decadência inventada')
  await botao(/^Usar Decadência inventada, forma Normal/).waitFor()
  confere('fica gravado, e o modo teste não', (await pe()) === 1 && !(await p.getByText('usar não gasta').count()))

  await p.evaluate(async () => ((await import('/src/lib/estado.svelte.ts')).ficha.agente.optionalRules.determination = true))
  await abrirCartao(p, 'Decadência inventada')
  await botao('Usar Decadência inventada, forma Normal: 1 PD e rolar 2d8+2').click()
  await avisos.getByText('ficou com 8').waitFor()
  confere('com Determinação, gasta PD', true)
  await contexto.close()
}

const { defaultBrowserType: _, ...pixel } = devices['Pixel 7']
try {
  await Promise.all([rodar('computador', { viewport: { width: 1280, height: 800 } }), rodar('celular', pixel), rodar('pequeno', { ...pixel, viewport: { width: 360, height: 640 } })])
} finally {
  if (erros.length) console.error(erros.join('\n'))
}
if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
