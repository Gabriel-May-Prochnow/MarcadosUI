// Vida temporária na ficha: Tela de Ruído (os dois modos), Consumir Manancial, escrita à mão, dano e fim da cena.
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
  const botao = (name) => p.getByRole('button', { name, exact: typeof name === 'string' })
  const foto = async (nome) => {
    confere(`${nome} cabe na largura`, await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` })
  }
  const avisos = p.locator('.avisos')
  const fecharAvisos = async () => {
    while (await avisos.getByRole('button', { name: 'Fechar' }).count()) await avisos.getByRole('button', { name: 'Fechar' }).first().click()
  }
  const secao = (nome) => (celular ? p.locator('.barra-partes button') : p.getByRole('tab')).filter({ hasText: nome }).click()
  const naFicha = (ler) => p.evaluate(async (ler) => new Function('ficha', `return ${ler}`)((await import('/src/lib/estado.svelte.ts')).ficha), ler)
  const pe = () => naFicha('ficha.agente.resources.pe.current')
  const abrir = async (dados) => {
    await p.goto(SITE)
    const id = await p.evaluate(async (dados) => {
      const { criarAgente } = await import('/src/lib/agentes.ts')
      const { salvarAgente } = await import('/src/lib/armazenamento.ts')
      const a = criarAgente(dados)
      a.resources.pe.current = 20
      await salvarAgente(a)
      return a.id
    }, dados)
    await p.goto(`${SITE}/#/agente/${id}`)
    await p.locator(celular ? '.barra-partes' : '[role=tab]').first().waitFor()
  }
  const pv = () => naFicha('ficha.agente.resources.pv.current')
  const temporaria = () => naFicha('ficha.agente.scene.tempPv.reduce((t, v) => t + v.amount, 0)')
  const vida = celular ? p.locator('.faixa') : p.locator('.recurso').filter({ hasText: 'Vida' }).first()
  const list = [
    { name: 'Tela de Ruído', element: 'Energia', circle: 2, extraCost: { discente: 3, verdadeiro: 7 } },
    { name: 'Consumir Manancial', element: 'Morte', circle: 1, forms: { normal: '3d6', discente: '6d6', verdadeiro: '3d6' }, extraCost: { discente: 2, verdadeiro: 5 } },
  ]
  await abrir({ info: { name: 'Dalila', class: 'Ocultista' }, nex: 65, attributes: { VIG: 3 }, rituals: { list } })
  await secao('Rituais')
  await abrirCartao(p, 'Tela de Ruído')
  await foto('tela-de-ruido')
  const pv0 = await pv()
  await botao(/^Usar Tela de Ruído, forma Normal: 3 PE, \+30 de Vida temporária/).click()
  await avisos.getByText('+30 de Vida temporária, só contra dano físico').waitFor()
  confere('dá 30 de Vida temporária e gasta o PE', (await temporaria()) === 30 && (await pe()) === 17)
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  confere('Desfazer tira', (await temporaria()) === 0 && (await pe()) === 20)
  await fecharAvisos()
  await botao(/^Usar Tela de Ruído, forma Normal/).click()
  await botao(/^Usar Tela de Ruído, forma Discente: 6 PE/).click()
  confere('usar de novo não soma: fica a maior', (await temporaria()) === 60)
  await fecharAvisos()
  await botao('Reação ao dano').click()
  await p.getByLabel('Dano sofrido, para Tela de Ruído').fill('22')
  await botao(/^Usar Tela de Ruído, forma Normal: 3 PE, −15 do dano/).click()
  await avisos.getByText('De 22 para 7 de dano').waitFor()
  confere('a reação tira 15 e o resto sai da temporária', (await temporaria()) === 53 && (await pv()) === pv0)
  await fecharAvisos()
  if (celular) await vida.getByRole('button', { name: /^Vida:/ }).click()
  await foto('vida')
  await botao('Vida: tirar 5').first().click()
  confere('o dano gasta a temporária antes', (await temporaria()) === 48 && (await pv()) === pv0)
  await p.getByLabel('O dano que vou tirar é físico').first().uncheck()
  await botao('Vida: tirar 5').first().click()
  confere('dano que não é físico passa direto', (await temporaria()) === 48 && (await pv()) === pv0 - 5)
  await p.getByRole('button', { name: 'Temporária' }).first().click()
  await p.getByRole('spinbutton', { name: 'Vida temporária' }).first().fill('4')
  await foto('escrever')
  await p.getByRole('button', { name: 'Adicionar', exact: true }).first().click()
  await botao('Vida: tirar 5').first().click()
  confere('escrita à mão segura qualquer dano', (await temporaria()) === 48 && (await pv()) === pv0 - 6)
  await abrirCartao(p, 'Consumir Manancial')
  await botao(/^Usar Consumir Manancial, forma Normal/).click()
  await avisos.getByText(/de Vida temporária, até o fim da cena/).waitFor()
  confere('Consumir Manancial dá o que saiu nos dados', (await temporaria()) >= 51 && (await temporaria()) <= 66)
  await fecharAvisos()
  await foto('cena')
  await botao('Fim da cena').first().click()
  confere('no fim da cena, acaba', (await temporaria()) === 0)
  await contexto.close()
}

const casos = [
  ['computador', { viewport: { width: 1366, height: 860 } }],
  ['celular', { ...devices['Pixel 7'] }],
  ['pequeno', { ...devices['Pixel 7'], viewport: { width: 360, height: 640 } }],
]
const saidas = await Promise.allSettled(casos.map((c) => rodar(...c)))
await navegador.close()
const falhas = [...saidas.filter((s) => s.status === 'rejected').map((s) => s.reason?.message ?? String(s.reason)), ...erros]
console.log(falhas.length ? `FALHOU\n${falhas.join('\n')}` : 'Tudo certo')
process.exit(falhas.length ? 1 : 0)
