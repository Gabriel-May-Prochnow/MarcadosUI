// Criação de ficha passo a passo, no computador e no celular. Não precisa dos emuladores: `npm run dev` basta.
// Refaz a personagem de exemplo do livro básico e depois uma Ocultista de NEX 30%.
import { playwright, SITE, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []
const confere = (oque, certo) => {
  if (!certo) throw new Error(oque)
  console.log(`ok     ${oque}`)
}

for (const [aparelho, opcoes] of Object.entries({ computador: { viewport: { width: 1280, height: 860 } }, celular: devices['Pixel 7'] })) {
  const contexto = await navegador.newContext({ deviceScaleFactor: 2, ...opcoes })
  const p = await contexto.newPage()
  p.setDefaultTimeout(8000)
  vigiar(p, aparelho, erros)
  const foto = async (nome) => {
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    confere(`${aparelho}: ${nome} cabe na largura`, sobra <= 0)
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` })
  }
  const botao = (nome) => p.getByRole('button', { name: nome, exact: true })
  const seguir = async (passo) => {
    await p.locator('footer a.botao-primario').click()
    await p.waitForURL(`**/#/criar/${passo}`)
  }

  await p.goto(SITE)
  await p.getByRole('button', { name: 'Novo agente' }).click()
  await foto('escolher')
  await p.getByRole('button', { name: /^Passo a passo/ }).click()
  await p.getByLabel('Nome do agente').fill('Bianca')
  await foto('inicio')

  await seguir('origem')
  await p.getByLabel('Buscar origem').fill('investigador')
  await p.getByRole('button', { name: /^Investigador/ }).click()
  await p.getByLabel('Buscar origem').fill('')
  await foto('origem')

  await seguir('classe')
  await p.getByRole('button', { name: /^Especialista/ }).click()
  await foto('classe')

  await seguir('atributos')
  await botao('Diminuir Força').click()
  await botao('Aumentar Agilidade').click()
  for (const a of ['Intelecto', 'Intelecto', 'Presença', 'Presença']) await botao(`Aumentar ${a}`).click()
  confere(`${aparelho}: acabaram os pontos`, await botao('Aumentar Vigor').isDisabled())
  await foto('atributos')

  await seguir('pericias')
  const faltam = () => p.getByText(/^\d+ perícias? para escolher$/).innerText()
  confere(`${aparelho}: perícias começam no total`, (await faltam()) === '10 perícias para escolher')
  await p.getByRole('checkbox', { name: /^Ciências/ }).check()
  confere(`${aparelho}: cada perícia marcada diminui a conta`, (await faltam()) === '9 perícias para escolher')
  await p.getByRole('button', { name: 'Completar com sugestões' }).click()
  await botao('Perito: Ciências').click()
  await botao('Perito: Investigação').click()
  confere(`${aparelho}: conta chega a zero`, (await faltam()) === '0 perícias para escolher')
  await foto('pericias')

  await seguir('poderes')
  await p.getByText('Eclético').waitFor()
  await seguir('equipamento')
  await p.getByRole('button', { name: 'Adicionar itens' }).click()
  for (const item of ['Pistola', 'Balas curtas', 'Proteção leve']) {
    await p.getByLabel('Buscar no catálogo').fill(item)
    await botao(`Adicionar ${item}`).click()
  }
  await p.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click()
  await foto('equipamento')

  // Fechar e voltar: continua de onde parou.
  await p.reload()
  await botao('Um a mais: Balas curtas').waitFor()
  confere(`${aparelho}: rascunho continua depois de recarregar`, true)
  await seguir('detalhes')
  await p.getByLabel('Objetivo').fill('Descobrir a verdade')
  await foto('detalhes')
  await seguir('revisao')
  await foto('revisao')
  await p.getByRole('link', { name: 'Atributos' }).waitFor()
  await botao('Criar ficha').click()
  await p.waitForURL('**/#/agente/*')
  const ler = () =>
    p.evaluate(async () => {
      const { obterAgente } = await import('/src/lib/armazenamento.ts')
      const { calcular } = await import('/src/lib/calculos.ts')
      const a = await obterAgente(decodeURIComponent(location.hash.split('/').pop()))
      const c = calcular(a)
      return { a, pv: c.pv.max, pe: c.pe.max, san: c.san.max, defesa: c.defesa }
    })
  let f = await ler()
  confere(`${aparelho}: números da Bianca (${f.pv}/${f.pe}/${f.san}, defesa ${f.defesa})`, f.pv === 17 && f.pe === 6 && f.san === 16 && f.defesa === 17)
  confere(`${aparelho}: pistola virou ataque`, f.a.attacks.length === 1 && f.a.attacks[0].name === 'Pistola')
  await foto('ficha')

  // Ocultista de NEX 30%, com origem de suplemento, trilha, poderes e rituais.
  await p.goto(`${SITE}/#/criar/inicio`)
  confere(`${aparelho}: começa do zero depois de criar`, (await p.getByLabel('Nome do agente').inputValue()) === '')
  await p.getByLabel('Nome do agente').fill('Celeste')
  await p.getByLabel('NEX inicial').selectOption('30')
  await seguir('origem')
  await p.getByLabel('Buscar origem').fill('Astronauta')
  await p.getByRole('button', { name: /^Astronauta/ }).click()
  await p.getByLabel('Perícia 1 da origem').selectOption('ciencias')
  await p.getByLabel('Perícia 2 da origem').selectOption('fortitude')
  await foto('origem-suplemento')
  await seguir('classe')
  await p.getByRole('button', { name: /^Ocultista/ }).click()
  await seguir('atributos')
  await p.getByRole('button', { name: /^Usar sugestão/ }).click()
  await botao('Pôr aumento em Presença').click()
  await foto('atributos-nex')
  await seguir('pericias')
  await p.getByRole('button', { name: 'Completar com sugestões' }).click()
  await seguir('poderes')
  await p.locator('.trilhas button').first().click()
  await botao('Escolher: Poder de Ocultista, NEX 15%').click()
  await foto('catalogo-poder')
  await p.getByLabel('Buscar no catálogo').fill('Sangue de Ferro')
  await botao('Adicionar Sangue de Ferro').click()
  await botao('Escolher: Poder de Ocultista, NEX 30%').click()
  await p.getByLabel('Buscar no catálogo').fill('Ritual Potente')
  await botao('Adicionar Ritual Potente').click()
  await p.getByRole('button', { name: 'Escolher rituais' }).click()
  for (let i = 0; i < 8; i++) await p.getByRole('dialog').locator('.adicionar').nth(i).click()
  await p.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click()
  await p.getByText(/^0 para escolher/).waitFor()
  await foto('poderes')
  await p.goto(`${SITE}/#/criar/revisao`)
  await foto('revisao-nex')
  await botao('Criar ficha').click()
  await p.waitForURL('**/#/agente/*')
  f = await ler()
  confere(`${aparelho}: números da Celeste (${f.pv}/${f.pe}/${f.san})`, f.pv === 14 + 5 * 4 + 6 * 2 && f.pe === 8 + 5 * 8 && f.san === 20 + 5 * 5 - 5)
  confere(`${aparelho}: oito rituais e a trilha`, f.a.rituals.list.length === 8 && !!f.a.info.track)

  // Arcano (não oficial) de NEX 50%: perícias, graus e rituais com número certo, contando para baixo.
  await p.goto(`${SITE}/#/criar/pericias`)
  await p.getByRole('heading', { name: 'O que sabe fazer?' }).waitFor()
  await p.waitForTimeout(600) // o rascunho aberto já foi gravado
  await p.evaluate(() =>
    localStorage.setItem('ficha-op:criacao', JSON.stringify({ ate: 8, e: { nome: 'Rui', nex: 50, classe: 'Arcano', origem: 'Cultista Arrependido', naoOficial: true, base: { AGI: 2, FOR: 2, INT: 1, PRE: 2, VIG: 2 } } })),
  )
  await p.reload()
  await p.getByText('4 perícias para escolher').waitFor()
  confere(`${aparelho}: Arcano, 2 da classe, 1 de Intelecto e 1 pelo Ocultismo repetido`, (await p.getByText('Ganhou uma perícia a mais para escolher').count()) === 1)
  confere(`${aparelho}: Arcano, 3 sobem de grau`, (await p.getByText('3 para subir de grau no NEX 35%').count()) === 1)
  await foto('arcano-pericias')
  await p.getByRole('radio', { name: 'Luta' }).check()
  await p.getByRole('button', { name: 'Completar com sugestões' }).click()
  await p.getByText('0 perícias para escolher').waitFor()
  await p.goto(`${SITE}/#/criar/poderes`)
  await p.getByText(/^6 para escolher, no máximo 3 de 2º círculo/).waitFor()
  await botao('Escolher: Versatilidade, NEX 50%').click()
  confere(`${aparelho}: Versatilidade do Arcano traz os poderes de Combatente`, (await p.getByRole('dialog').getByRole('button', { name: /^Poderes de Combatente/ }).count()) === 1)
  await foto('arcano-versatilidade')
  await p.goto(`${SITE}/#/`)
  await p.getByRole('heading', { name: 'Celeste' }).waitFor()
  await contexto.close()
}
if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
