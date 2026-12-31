// Jogar pela ficha: perícias (busca, descrição, rolar, editar), Vida/Sanidade/Esforço no alto, botão Rolar,
// catálogo com a lista primeiro e o Escudo do Mestre. Texto de perícia inventado. Computador e dois celulares.
import { entrarNaConta, gravar, ler, playwright, SITE, trocarModo, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []
const confere = (oque, certo) => {
  if (!certo) throw new Error(oque)
  console.log(`ok     ${oque}`)
}
await gravar('descricoes/pericias', { textos: { 'pericia-tatica': 'Apresentação inventada.\n\nUso inventado (Treinado, DT 20). Texto inventado do uso.' }, alterada: '', atualizada: '' })

async function rodar(aparelho, opcoes) {
  const celular = aparelho !== 'computador'
  const n = Math.random().toString(36).slice(2, 10)
  const p = await (await navegador.newContext(opcoes)).newPage()
  p.setDefaultTimeout(10_000)
  vigiar(p, aparelho, erros)
  const botao = (name) => p.getByRole('button', { name })
  const cabe = async (nome) => {
    confere(`${aparelho}: ${nome} cabe na largura`, await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` })
  }
  const uid = await entrarNaConta(p, `ficha-${n}@teste.com`, 'Mestre')
  const campanha = `campanha${n}`
  await gravar(`campanhas/${campanha}`, { name: 'Teste', gmUid: uid, gmName: 'Mestre', members: [], createdAt: new Date().toISOString() })
  await gravar(`campanhas/${campanha}/privado/convite`, { codigo: 'c'.repeat(24) })
  await gravar(`mestres/${uid}`, { campanhas: [campanha], alterada: campanha })
  // A página cria esta lista no primeiro acesso; sem ela pronta, disputaria com a ficha gravada logo abaixo.
  await gravar(`usuarios/${uid}`, { fichas: [], alterada: '' })
  await p.reload()
  await trocarModo(p, 'Na conta')
  const id = await p.evaluate(
    async ([uid, campanha]) => {
      const { criarAgente } = await import('/src/lib/agentes.ts')
      const { criarArmazenamentoNuvem } = await import('/src/lib/armazenamentoNuvem.ts')
      const { apiCampanhas } = await import('/src/lib/conta.svelte.ts')
      const { db, vincularFicha } = await apiCampanhas()
      const a = criarAgente({ info: { name: 'Celeste', class: 'Combatente', classCalc: 'Combatente' }, nex: 30, skills: { luta: { training: 10 } }, attacks: [{ name: 'Faca', skill: 'luta', damage: '1d4' }] })
      a.ownerId = uid
      await criarArmazenamentoNuvem(db, { uid, email: 'x', nome: 'Mestre' }).salvar(a)
      await vincularFicha(db, campanha, a.id, [])
      return a.id
    },
    [uid, campanha],
  )
  const secao = (nome) => (celular ? p.locator('.barra-partes button') : p.getByRole('tab')).filter({ hasText: nome }).click()

  await p.goto(`${SITE}/#/agente/${id}`)
  if (celular) await secao('Perícias')
  await botao(/^Rolar Luta/).waitFor()
  confere(`${aparelho}: treinadas primeiro`, (await p.locator('.nome-pericia').first().textContent()).trim() === 'Luta')
  confere(`${aparelho}: as 28 perícias, com altura para o dedo`, await p.evaluate(() => { const l = [...document.querySelectorAll('.rolar-pericia')]; return l.length === 28 && l.every((e) => e.getBoundingClientRect().height >= 44) }))
  await cabe('pericias')
  await p.getByLabel('Buscar perícia').fill('tatica')
  await p.locator('.nome-pericia').click()
  await p.getByText('Uso inventado (Treinado, DT 20).', { exact: true }).waitFor()
  confere(`${aparelho}: tocar no nome mostra a descrição e não rola`, !(await p.locator('.avisos').getByText('Tática').count()))
  await cabe('descricao')
  await botao(/^Rolar Tática/).click()
  await p.locator('.avisos').getByText('Tática').first().waitFor()
  await p.getByLabel('Buscar perícia').fill('')
  await botao('Editar perícias').click()
  await p.getByLabel('Treino em Tática').selectOption('5')
  await botao('Concluir edição das perícias').click()
  confere(`${aparelho}: perícia treinada no lápis sobe para as treinadas`, (await p.locator('.nome-pericia').nth(1).textContent()).includes('Tática'))

  await secao('Combate')
  await botao('Rolar Faca').click()
  await p.locator('.avisos').getByText('Faca').first().waitFor()
  await cabe('combate')
  if (celular) {
    const faixa = p.locator('.faixa .recursos')
    const antes = await faixa.locator('strong').first().textContent()
    await botao(/^Vida: /).first().click()
    await botao('Vida: tirar 5').click()
    confere(`${aparelho}: Vida muda pela faixa (${antes})`, parseInt(await faixa.locator('strong').first().textContent()) === parseInt(antes) - 5)
    for (const [nome, tem] of [['Poderes', 1], ['Rituais', 1], ['Itens', 1], ['Notas', 0], ['Perícias', 1], ['Agente', 0]]) {
      await secao(nome)
      confere(`${aparelho}: ${nome} ${tem ? 'com' : 'sem'} a faixa`, (await faixa.count()) === tem)
      if (nome === 'Itens' || nome === 'Agente') await cabe(`faixa-${nome}`)
    }
    await secao('Combate')
    await botao(/^Esconder Vida/).click()
    await secao('Itens')
    await p.reload()
    await secao('Itens')
    await botao(/^Mostrar Vida/).waitFor()
    confere(`${aparelho}: a faixa escondida continua escondida em outra aba e depois de recarregar`, !(await faixa.count()))
    await cabe('escondida')
    await botao(/^Mostrar Vida/).click()
    confere(`${aparelho}: a faixa volta`, (await faixa.count()) === 1)
  }

  await secao(/Poderes|Habilidades/)
  await botao('Adicionar do catálogo').click()
  await p.locator('.catalogo .lista li').first().waitFor()
  confere(`${aparelho}: a lista do catálogo aparece sem rolar`, await p.evaluate(() => document.querySelector('.catalogo .lista li').getBoundingClientRect().bottom < innerHeight))
  await cabe('catalogo')
  await p.locator('.escolha-livros summary').click()
  await botao(/^Homebrews/).click()
  await p.getByText(/^(\d+) de \1 ligados/).waitFor()
  await p.keyboard.press('Escape')
  await p.waitForTimeout(700) // o salvamento automático

  await p.goto(`${SITE}/#/campanha/${campanha}`)
  const pv = p.getByLabel('PV atual de Celeste')
  await pv.waitFor()
  confere(`${aparelho}: Escudo à vista sem rolar`, await pv.evaluate((e) => e.getBoundingClientRect().bottom < innerHeight))
  await cabe('escudo')
  const antes = Number(await pv.inputValue())
  await botao('PV −5 em Celeste').click()
  await p.waitForFunction((v) => document.querySelector('input[aria-label="PV atual de Celeste"]').value === String(v), antes - 5)
  confere(`${aparelho}: −5 no Escudo grava na ficha`, JSON.parse((await ler(`agentes/${id}`)).json.stringValue).resources.pv.current === antes - 5)
  await botao('Convidar').click()
  await p.waitForFunction(() => document.querySelector('[aria-label="Link de convite"]')?.value.includes('/convite/'))
  await cabe('convite')
}

const { defaultBrowserType: _, ...pixel } = devices['Pixel 7']
await Promise.all([rodar('computador', { viewport: { width: 1280, height: 800 } }), rodar('celular', pixel), rodar('pequeno', { ...pixel, viewport: { width: 360, height: 640 } })])
if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
