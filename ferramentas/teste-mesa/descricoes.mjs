// Descrições dos livros (aqui, texto inventado): tocar no nome abre o texto inteiro, sem outro "Ler mais".
// No fim, a ficha feita no passo a passo é criada na conta. No computador e no celular.
import { entrarNaConta, gravar, ler, playwright, SITE, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []
const confere = (oque, certo) => {
  if (!certo) throw new Error(oque)
  console.log(`ok     ${oque}`)
}
const FIM = 'aqui acaba o texto inventado.'
const texto = `${'Texto inventado para o teste, comprido o bastante para ser cortado na lista. '.repeat(6)}\n\nOutro parágrafo, ${FIM}`

for (const [aparelho, opcoes] of Object.entries({ computador: { viewport: { width: 1280, height: 860 } }, celular: devices['Pixel 7'] })) {
  const p = await (await navegador.newContext(opcoes)).newPage()
  vigiar(p, aparelho, erros)
  const foto = async (nome) => process.env.FOTO && (await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` }))
  const fim = () => p.getByText(FIM).filter({ visible: true }).count()
  const lerMais = () => p.getByRole('button', { name: /^Ler (mais|menos)/ }).filter({ visible: true }).count()
  const passo = (nome) => p.goto(`${SITE}/#/criar/${nome}`)

  const uid = await entrarNaConta(p, `descricoes-${aparelho}-${Date.now()}@teste.com`, 'Descrições')
  const ids = await p.evaluate(async () => {
    const { PODERES } = await import('/src/lib/catalogo/index.ts')
    return PODERES.filter((x) => x.fonte[0] === 'base').map((x) => x.id)
  })
  confere(`${aparelho}: há poderes do livro básico`, ids.length > 50)
  await gravar('descricoes/base', { textos: Object.fromEntries(ids.map((id) => [id, texto])), alterada: ids[0], atualizada: '2026-12-25T12:00:00Z' })
  await p.getByRole('button', { name: 'Na conta' }).click()

  await passo('origem')
  await p.getByRole('button', { name: /^Militar/ }).click()
  await p.getByText(FIM).waitFor()
  confere(`${aparelho}: origem tocada mostra o texto inteiro`, (await fim()) === 1 && !(await lerMais()))
  await foto('origem')

  await passo('classe')
  await p.getByRole('button', { name: /^Combatente/ }).first().click()
  await p.getByText(FIM).first().waitFor()
  confere(`${aparelho}: classe tocada mostra o texto inteiro`, !(await lerMais()))
  await foto('classe')
  // Trocar por uma de baixo: a aberta fecha, e a nova abre no próprio lugar, com o nome à vista.
  await p.getByRole('button', { name: /^Ocultista/ }).click()
  await p.waitForTimeout(200)
  const nova = p.locator('article.escolhida')
  const caixaNova = await nova.boundingBox()
  confere(
    `${aparelho}: detalhes dentro da classe escolhida, com o nome uma vez só`,
    (await nova.getByText('A cada NEX').count()) === 1 && (await p.getByText('A cada NEX').count()) === 1 && (await p.getByText('Ocultista', { exact: true }).count()) === 1,
  )
  confere(`${aparelho}: a classe trocada continua à vista`, caixaNova.y >= 50 && caixaNova.y < p.viewportSize().height * 0.6)
  await foto('classe-trocada')

  await p.evaluate(() => localStorage.setItem('ficha-op:criacao', JSON.stringify({ ate: 8, e: { nome: 'Teo', nex: 15, classe: 'Combatente', origem: 'Militar', trilha: '' } })))
  await p.goto(SITE)
  await passo('poderes')
  await p.reload()
  await p.getByRole('heading', { name: 'Você já recebe' }).waitFor()
  await p.getByRole('button', { name: /^Ler mais/ }).first().waitFor()
  confere(`${aparelho}: lista de poderes começa resumida`, !(await fim()))
  await p.getByRole('button', { name: /^Guerreiro/ }).click()
  const trilha = p.locator('.trilhas .escolhida')
  await trilha.getByText(FIM).first().waitFor()
  confere(
    `${aparelho}: trilha tocada mostra dentro dela os quatro poderes inteiros`,
    (await trilha.getByText(FIM).count()) === 4 && (await trilha.getByText(/^Só no NEX (40|65|99)%/).count()) === 3 && !(await p.locator('.recebidos').getByText(/Guerreiro/).count()),
  )
  await p.waitForTimeout(200)
  await foto('trilha')
  await p.getByRole('button', { name: /^Tropa de Choque/ }).click()
  await p.waitForTimeout(200)
  const caixaTrilha = await trilha.boundingBox()
  confere(`${aparelho}: a trilha trocada continua à vista`, caixaTrilha.y >= 50 && caixaTrilha.y < p.viewportSize().height * 0.6)
  // Sem trilha, para o resto do teste contar só os outros textos.
  await p.evaluate(() => {
    const r = JSON.parse(localStorage.getItem('ficha-op:criacao'))
    localStorage.setItem('ficha-op:criacao', JSON.stringify({ ...r, e: { ...r.e, trilha: '' } }))
  })
  await p.reload()
  await p.getByRole('button', { name: /^Ler mais/ }).first().waitFor()
  const nome = p.locator('.recebidos button[aria-expanded]').first()
  await nome.click()
  confere(`${aparelho}: tocar no nome abre o texto inteiro`, (await fim()) === 1)
  await foto('poderes')
  await nome.click()
  confere(`${aparelho}: tocar de novo fecha`, !(await fim()))
  await p.locator('.recebidos').getByRole('button', { name: /^Ler mais/ }).first().click()
  confere(`${aparelho}: "Ler mais" também abre`, (await fim()) === 1)
  await nome.click()

  await p.getByRole('button', { name: /^Escolher/ }).first().click()
  const janela = p.getByRole('dialog')
  // A primeira da lista que tem descrição (os suplementos não têm neste teste).
  const entrada = janela.locator('li', { has: p.locator('.descricao') }).first().locator('.alternar')
  await janela.getByRole('button', { name: /^Ler mais/ }).first().waitFor()
  const antes = await lerMais()
  await entrada.click()
  confere(`${aparelho}: catálogo, tocar no nome abre o texto inteiro`, (await fim()) === 1 && (await lerMais()) === antes - 1)
  await foto('catalogo')
  await entrada.click()
  confere(`${aparelho}: catálogo, tocar de novo fecha`, !(await fim()))
  await janela.getByRole('button', { name: /^Ler mais/ }).first().click()
  confere(`${aparelho}: catálogo, "Ler mais" abre a entrada`, (await fim()) === 1 && (await entrada.getAttribute('aria-expanded')) === 'true')
  await p.keyboard.press('Escape')

  await passo('revisao')
  await p.getByRole('button', { name: 'Criar ficha' }).last().click()
  await p.waitForFunction(() => location.hash.startsWith('#/agente/'))
  const id = (await p.evaluate(() => location.hash)).split('/')[2]
  let doc = null
  for (let i = 0; i < 20 && !doc; i++) {
    doc = await ler(`agentes/${id}`).catch(() => null)
    if (!doc) await p.waitForTimeout(250)
  }
  confere(`${aparelho}: ficha criada na conta, com as descrições`, doc?.ownerId.stringValue === uid && doc.json.stringValue.includes(FIM))
  await p.context().close()
}

if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
