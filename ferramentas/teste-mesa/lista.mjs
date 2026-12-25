// Tela Agentes: criar e passar fichas à vista; arquivos e cópias nos três pontos. No computador e no celular.
import { entrarNaConta, playwright, SITE, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []
const confere = (oque, certo) => {
  if (!certo) throw new Error(oque)
  console.log(`ok     ${oque}`)
}

for (const [aparelho, opcoes] of Object.entries({ computador: { viewport: { width: 1280, height: 800 } }, celular: devices['Pixel 7'] })) {
  const p = await (await navegador.newContext(opcoes)).newPage()
  vigiar(p, aparelho, erros)
  await p.goto(SITE)
  await p.getByRole('button', { name: 'Novo agente' }).waitFor()
  confere(`${aparelho}: sem entrar, nada de conta`, !(await p.getByRole('button', { name: 'Enviar para a conta' }).count()))
  await entrarNaConta(p, `lista-${aparelho}-${Date.now()}@teste.com`, 'Lista')
  await p.evaluate(async () => {
    const { criarAgente } = await import('/src/lib/agentes.ts')
    const { armazenamentoLocal } = await import('/src/lib/armazenamento.ts')
    for (const name of ['Celeste', 'Dario']) await armazenamentoLocal.salvar(criarAgente({ info: { name } }))
  })
  await p.reload()
  await p.getByRole('button', { name: 'Enviar para a conta' }).click()
  await p.getByRole('button', { name: 'Sim, enviar para a conta' }).click()
  await p.getByText('2 ficha(s) gravada(s).').waitFor()
  await p.getByRole('button', { name: 'Na conta' }).click()
  await p.getByText('2 de 5 fichas suas').waitFor()
  await p.getByRole('heading', { name: 'Celeste' }).waitFor()
  confere(`${aparelho}: enviar para a conta num toque`, true)

  // Trocar entre conta e aparelho: a linha do alto vai direto para o texto certo.
  await p.evaluate(() => {
    window.vistos = []
    const ver = () => {
      const t = document.querySelector('.cabecalho .sub')?.textContent.replace(/\s+/g, ' ').trim()
      // Em branco só na primeira vez, até as fichas do aparelho carregarem.
      if (t && t !== window.vistos.at(-1)) window.vistos.push(t)
    }
    ver()
    new MutationObserver(ver).observe(document.body, { subtree: true, childList: true, characterData: true })
  })
  for (const lado of ['Neste aparelho', 'Na conta', 'Neste aparelho', 'Na conta']) {
    await p.getByRole('button', { name: lado, exact: true }).click()
    await p.getByRole('heading', { name: 'Celeste' }).waitFor()
    await p.waitForTimeout(700)
  }
  const vistos = await p.evaluate(() => window.vistos)
  const [naConta, noAparelho] = ['Sua conta online: 2 de 5 fichas suas', '2 fichas guardadas só neste aparelho']
  confere(`${aparelho}: textos da troca: ${vistos.join(' | ')}`, vistos.join() === [naConta, noAparelho, naConta, noAparelho, naConta].join())
  confere(`${aparelho}: baixar e copiar fora da vista`, !(await p.getByText(/Baixar|Fazer uma cópia|Abrir arquivo/).filter({ visible: true }).count()))
  if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}.png` })

  await p.getByRole('button', { name: 'Arquivos e cópias' }).click()
  const item = (name) => p.getByRole('menuitem', { name })
  await item('Abrir arquivo').waitFor()
  const caixa = await p.getByRole('menu').boundingBox()
  const tela = p.viewportSize()
  confere(`${aparelho}: menu inteiro na tela`, caixa.x >= 0 && caixa.x + caixa.width <= tela.width && caixa.y + caixa.height <= tela.height)
  if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-menu.png` })
  const [todas] = await Promise.all([p.waitForEvent('download'), item('Baixar cópia de todas').click()])
  await p.getByRole('button', { name: 'Arquivos e cópias' }).click()
  const [escolha] = await Promise.all([p.waitForEvent('filechooser'), item('Abrir arquivo').click()])
  await escolha.setFiles(await todas.path())
  await p.getByText('Prontos para importar').waitFor()
  await p.getByRole('button', { name: 'Cancelar' }).click()
  confere(`${aparelho}: baixar todas e abrir o arquivo`, true)

  const pontos = p.getByRole('button', { name: 'Mais opções de Dario' })
  await pontos.click()
  await item('Baixar arquivo').waitFor()
  if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-cartao.png` })
  await p.keyboard.press('Escape')
  await item('Baixar arquivo').waitFor({ state: 'hidden' })
  await pontos.click()
  await p.waitForFunction(() => document.activeElement?.getAttribute('role') === 'menuitem')
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  await p.getByText('3 de 5 fichas suas').waitFor()
  confere(`${aparelho}: copiar uma ficha pelo menu, só com o teclado`, true)

  // Aviso de versão: muda um lado só e confere nos dois modos.
  const cartao = p.locator('.cartao').filter({ has: p.getByRole('heading', { name: 'Celeste' }) })
  const aviso = cartao.locator('.versao')
  confere(`${aparelho}: fichas iguais, sem aviso`, !(await p.locator('.versao').count()))
  await cartao.getByRole('link', { name: 'Abrir ficha' }).click()
  await p.getByText('Salvo na conta').waitFor()
  await p.waitForTimeout(1000)
  await p.goto(`${SITE}/#/`)
  await cartao.waitFor()
  await p.waitForTimeout(1000)
  confere(`${aparelho}: só abrir a ficha não cria aviso`, !(await aviso.count()))
  const mudar = (lado) =>
    p.evaluate(async (lado) => {
      const { armazenamentoLocal } = await import('/src/lib/armazenamento.ts')
      const { armazenamentoNuvemDaConta } = await import('/src/lib/conta.svelte.ts')
      const onde = lado === 'conta' ? await armazenamentoNuvemDaConta() : armazenamentoLocal
      const id = (await onde.listar()).find((a) => a.info.name === 'Celeste').id
      const a = await onde.obter(id)
      await onde.salvar({ ...a, updatedAt: new Date().toISOString() })
    }, lado)
  await mudar('conta')
  await p.reload()
  await aviso.getByText('Mais atualizada na conta').waitFor()
  if (process.env.FOTO) await cartao.screenshot({ path: `${process.env.FOTO}-${aparelho}-aviso.png` })
  await p.getByRole('button', { name: 'Neste aparelho' }).click()
  await aviso.getByText('Mais atualizada na conta').waitFor()
  confere(`${aparelho}: aviso só na ficha diferente, nos dois modos`, (await p.locator('.versao').count()) === 1)
  await aviso.getByRole('button', { name: 'Trazer para o aparelho' }).click()
  await p.getByText('1 ficha vai ser atualizada').waitFor()
  await p.getByRole('button', { name: 'Sim, trazer para este aparelho' }).click()
  await aviso.waitFor({ state: 'detached' })
  confere(`${aparelho}: trazer só esta ficha, e o aviso some`, (await p.locator('.cartao').count()) === 2)
  await mudar('aparelho')
  await p.reload()
  await aviso.getByText('Mais atualizada neste aparelho').waitFor()
  await aviso.getByRole('button', { name: 'Enviar para a conta' }).click()
  await p.getByRole('button', { name: 'Sim, enviar para a conta' }).click()
  await aviso.waitFor({ state: 'detached' })
  confere(`${aparelho}: aviso no outro sentido`, true)
}
if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
