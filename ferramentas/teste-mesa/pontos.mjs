// PE e PD temporários: escritos à mão, das habilidades e do Pergaminho da Pertinácia, gastos primeiro, e o fim da cena.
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
  const temporarios = () => naFicha('[ficha.agente.scene.tempPe, ficha.agente.scene.lastingPe].join()')
  const abilities = [{ title: 'Leitura Fria' }, { title: 'Minha Teoria Absurda' }, { title: 'Truque', cost: 3 }]
  const items = [{ name: 'Pergaminho da Pertinácia', catalogId: 'pergaminho-da-pertinacia', kind: 'amaldicoado' }]

  for (const [nome, sigla, chave, determination] of [['Esforço', 'PE', 'pe', false], ['Determinação', 'PD', 'pd', true]]) {
    await abrir({ info: { name: 'Dalila', class: 'Especialista' }, nex: 65, attributes: { PRE: 3 }, abilities, inventory: { items }, optionalRules: { determination }, resources: { pd: { current: 20 } } })
    const pontos = () => naFicha(`ficha.agente.resources.${chave}.current`)
    const antes = await pontos()
    if (celular) await secao('Rituais')
    if (celular) await p.locator('.faixa').getByRole('button', { name: new RegExp(`^${nome}:`) }).click()
    const adicionar = async (n, ficam) => {
      await botao('Temporário').first().click()
      await p.getByRole('spinbutton', { name: `${nome}: pontos temporários` }).first().fill(String(n))
      if (ficam) await p.getByLabel('Além da cena').first().check()
      if (ficam) await foto(`escrever-${sigla}`)
      await botao('Adicionar').first().click()
    }
    await adicionar(3, false)
    await adicionar(4, true)
    confere(`${sigla}: os dois tipos entram`, (await temporarios()) === '3,4')
    await foto(`barra-${sigla}`)
    await botao(`${nome}: tirar 1`).first().click()
    await botao(`${nome}: tirar 5`).first().click()
    confere(`${sigla}: saem antes, primeiro os da cena`, (await temporarios()) === '0,1' && (await pontos()) === antes)
    await secao(/Poderes|Habilidades/)
    await botao(`Usar Truque: 3 ${sigla}`).click()
    confere(`${sigla}: habilidade paga com o temporário e completa com o da ficha`, (await temporarios()) === '0,0' && (await pontos()) === antes - 2)
    await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
    confere(`${sigla}: Desfazer devolve cada um ao lugar`, (await temporarios()) === '0,1' && (await pontos()) === antes)
    await fecharAvisos()
    await abrirCartao(p, 'Leitura Fria')
    await botao(`Leitura Fria: +4 ${sigla}`).click()
    await fecharAvisos()
    await abrirCartao(p, 'Minha Teoria Absurda')
    await p.getByRole('group', { name: 'Minha Teoria Absurda' }).getByRole('button').first().click()
    await avisos.getByText(/temporários, até gastar/).waitFor()
    const [, ficam] = (await temporarios()).split(',').map(Number)
    confere(`${sigla}: Leitura Fria e Minha Teoria Absurda dão os que ficam`, ficam >= 7 && ficam <= 10)
    await fecharAvisos()
    await secao(/Itens|Inventário/)
    await abrirCartao(p, 'Pergaminho da Pertinácia')
    await foto(`item-${sigla}`)
    await botao(`Usar Pergaminho da Pertinácia: +5 ${sigla} temporários`).click()
    await avisos.getByRole('button', { name: 'Rolar Ocultismo' }).waitFor()
    confere(`${sigla}: o pergaminho dá 5 e pede Ocultismo`, (await temporarios()) === `5,${ficam}`)
    await fecharAvisos()
    await secao(/Poderes|Habilidades/)
    await foto(`cena-${sigla}`)
    await botao('Fim da cena').filter({ visible: true }).first().click()
    confere(`${sigla}: no fim da cena, só os que ficam continuam`, (await temporarios()) === `0,${ficam}`)
    await botao(`Tirar os ${sigla} temporários, até gastar`).filter({ visible: true }).first().click()
    confere(`${sigla}: dá para tirar à mão`, (await temporarios()) === '0,0')
    await fecharAvisos()
  }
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
