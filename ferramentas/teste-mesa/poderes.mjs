// Poderes nos rituais e efeitos na própria ficha: Ampliar, Poder do Flagelo, descontos, Paramédico, Sentido Tático, Duro de Matar...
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
  const total = async () => Number(await avisos.locator('.total').last().textContent())

  const pv = () => naFicha('ficha.agente.resources.pv.current')
  // ---------- Rituais ----------
  const rituals = { list: [{ name: 'Decadência', element: 'Morte', circle: 2, forms: { normal: '2d8' } }, { name: 'Luz', element: 'Energia', circle: 1 }] }
  await abrir({ info: { name: 'Dalila', class: 'Ocultista' }, nex: 65, attributes: { INT: 3 }, abilities: [{ title: 'Ampliar Ritual' }, { title: 'Poder do Flagelo' }, { title: 'Camuflar Ocultismo' }, { title: 'Mestre em Elemento (Morte)' }, { title: 'Ritual Potente' }, { title: 'Especialista em Elemento' }], rituals })
  await secao('Rituais')
  confere('fechado, o cartão esconde as formas', (await botao(/, forma /).count()) === 0)
  await abrirCartao(p, 'Decadência')
  confere('sem conferir, o custo é o do ritual', (await botao('Usar Decadência, forma Normal: 3 PE e rolar 2d8').count()) === 1)
  await p.getByRole('button', { name: 'Conferir' }).last().click()
  await botao('Guardar escolhas').click()
  confere('desconto e Intelecto entram', (await botao('Usar Decadência, forma Normal: 2 PE e rolar 2d8+3').count()) === 1)
  await botao(/em Decadência$/).click()
  const lista = p.getByRole('group', { name: 'Ao conjurar Decadência' })
  await lista.getByRole('button', { name: /^Ampliar/ }).click()
  await lista.getByRole('button', { name: /^Pagar com Vida/ }).click()
  await foto('ritual')
  const [peAntes, pvAntes] = [await pe(), await pv()]
  await botao('Usar Decadência, forma Normal: 8 PV e rolar 2d8+3').click()
  await avisos.getByText('Ampliar Ritual').waitFor()
  confere('Poder do Flagelo paga com Vida', (await pe()) === peAntes && (await pv()) === pvAntes - 8)
  confere('as opções valem para uma conjuração', (await lista.locator('[aria-pressed=true]').count()) === 0)
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  confere('Desfazer devolve a Vida', (await pv()) === pvAntes)
  await fecharAvisos()
  await secao(/Poderes|Habilidades/)
  await abrirCartao(p, 'Especialista em Elemento')
  await p.getByLabel('Elemento de Especialista em Elemento').selectOption('Morte')

  // ---------- Cura e efeitos de cena ----------
  await abrir({ info: { name: 'Elisa', class: 'Especialista' }, nex: 65, attributes: { INT: 2 }, abilities: [{ title: 'Paramédico' }, { title: 'Técnica Medicinal' }, { title: 'Sentido Tático' }, { title: 'Duro de Matar' }, { title: 'Gladiador Paranormal' }, { title: 'Discurso Motivador' }] })
  await secao(/Poderes|Habilidades/)
  await foto('acoes')
  const [pe0, pv0] = [await pe(), await pv()]
  confere('fechados, os cartões escondem os botões', (await botao(/^Paramédico: /).count()) === 0)
  await abrirCartao(p, 'Duro de Matar')
  await p.getByLabel('Dano sofrido, para Duro de Matar').fill('21')
  await botao(/^Tirar metade/).click()
  await avisos.getByText('De 21 para 10 de dano').waitFor()
  confere('Duro de Matar tira metade e gasta 2 PE', (await pe()) === pe0 - 2 && (await pv()) === pv0 - 10)
  await fecharAvisos()
  await abrirCartao(p, 'Paramédico')
  await botao('Paramédico: 4d10+2, 4 PE').click()
  await avisos.getByRole('button', { name: 'Curar em mim' }).click()
  await avisos.getByText(/de Vida, ficou com/).waitFor()
  confere('Paramédico cura quem usa, sem passar do máximo', (await pv()) > pv0 - 10 && (await pv()) <= pv0 && (await pe()) === pe0 - 6)
  await fecharAvisos()
  await abrirCartao(p, 'Gladiador Paranormal')
  await botao('Gladiador Paranormal: +2 PE').click()
  await avisos.getByText('+2 PE temporários').waitFor()
  await fecharAvisos()
  await abrirCartao(p, 'Sentido Tático')
  await botao('Sentido Tático: Usar, 2 PE').click()
  await avisos.getByText('(2 temporários)').waitFor()
  confere('os temporários saem primeiro', (await pe()) === pe0 - 6)
  await fecharAvisos()
  await abrirCartao(p, 'Discurso Motivador')
  await botao('Discurso Motivador: +1d20, 4 PE').click()
  await fecharAvisos()
  if (celular) await secao('Perícias')
  confere('Discurso Motivador soma um dado', (await botao('Rolar Crime: 2d20, bônus 0').count()) === 1)
  confere('Sentido Tático soma em Vontade', (await botao('Rolar Vontade: 2d20, bônus 2').count()) === 1)
  await secao(/Poderes|Habilidades/)
  await foto('cena')
  await botao('Fim da cena').first().click()
  await avisos.getByText('Os efeitos, a Vida e os PE temporários acabaram.').waitFor()
  confere('no fim da cena, tudo some', (await p.getByRole('group', { name: 'Nesta cena' }).count()) === 0)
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
