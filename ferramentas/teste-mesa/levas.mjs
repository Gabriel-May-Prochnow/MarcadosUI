// Levas 1 a 3 das automações: bônus que somam sozinhos, condições nos testes, Vida temporária e "rolar de novo".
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
  const pericias = () => secao(celular ? 'Perícias' : 'Combate')

  // ---------- Leva 1: somam sozinhas ----------
  await abrir({
    info: { name: 'Helena', class: 'Especialista' }, nex: 50, attributes: { PRE: 3, FOR: 2, INT: 2 },
    skills: { acrobacia: { training: 5 } },
    abilities: [{ title: 'Acrobático' }, { title: 'Detector de Mentiras' }, { title: 'Foco em Perícia' }, { title: 'O Sorriso' }, { title: 'Saúde Sobrenatural' }, { title: 'Escapar da Morte' }, { title: 'Sangue Corrosivo' }, { title: 'Pancada Forte' }],
    attacks: [{ name: 'Faca', skill: 'luta', damage: '1d4', critMargin: 19 }],
  })
  const bonus = (c) => naFicha(`ficha.calc.pericias.${c}.bonus`)
  confere('sem conferir, nada soma', (await bonus('intuicao')) === 0 && (await bonus('diplomacia')) === 0)
  await pericias()
  await p.getByRole('button', { name: 'Conferir' }).filter({ visible: true }).last().click()
  const janela = p.locator('dialog[open]')
  await janela.getByText('Acrobacia já está com treino na ficha', { exact: false }).waitFor()
  await foto('conferir')
  await botao('Guardar escolhas').click()
  confere('treinou Intuição, somou O Sorriso e deixou Acrobacia como estava', (await bonus('intuicao')) === 5 && (await bonus('diplomacia')) === 2 && (await bonus('acrobacia')) === 5)
  await secao(/Poderes|Habilidades/)
  await abrirCartao(p, 'Foco em Perícia')
  await p.getByLabel('Perícia de Foco em Perícia').selectOption('Diplomacia')
  confere('Foco em Perícia dá um dado', (await naFicha('ficha.calc.pericias.diplomacia.dados')) === 1)
  await foto('escolha')

  // ---------- Leva 3: rolar de novo ----------
  await pericias()
  const antes = await pe()
  await botao('Rolar Diplomacia: 4d20, bônus 2').click()
  await avisos.getByRole('button', { name: 'O Sorriso: rolar de novo (2 PE)' }).waitFor()
  await p.waitForTimeout(400)
  await foto('de-novo')
  await avisos.getByRole('button', { name: 'O Sorriso: rolar de novo (2 PE)' }).click()
  await avisos.getByText('O Sorriso: rolado de novo. Antes', { exact: false }).waitFor()
  confere('o segundo teste gasta 2 PE e não deixa um terceiro', (await pe()) === antes - 2 && (await avisos.getByRole('button', { name: /rolar de novo/ }).count()) === 0)
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  confere('Desfazer devolve os PE', (await pe()) === antes)
  await fecharAvisos()

  // ---------- Leva 2: condições ----------
  await naFicha("ficha.agente.conditions.active.push('abalado', 'caido')")
  const chips = p.getByRole('group', { name: 'Condições que mudam os testes' }).filter({ visible: true }).first()
  await botao('Rolar Diplomacia: 3d20, bônus 2').waitFor()
  await foto('condicoes')
  await botao('Rolar Diplomacia: 3d20, bônus 2').click()
  await avisos.getByText('Abalado: −1d20', { exact: false }).waitFor()
  await p.waitForTimeout(400)
  await foto('motivo')
  await fecharAvisos()
  await chips.getByRole('button', { name: /Abalado/ }).click()
  confere('tocar na condição deixa de descontar', (await botao('Rolar Diplomacia: 4d20, bônus 2').count()) === 1)
  await chips.getByRole('button', { name: /Abalado/ }).click()

  // ---------- Leva 2: Vida ----------
  await secao(/Poderes|Habilidades/)
  await abrirCartao(p, 'Saúde Sobrenatural')
  await botao('Saúde Sobrenatural: +30 de Vida temporária, 3 PE').click()
  confere('Saúde Sobrenatural dá 30 de Vida temporária', (await naFicha('ficha.agente.scene.tempPv[0].amount')) === 30)
  await fecharAvisos()
  await naFicha('(ficha.agente.resources.pv.current = 0, ficha.agente.conditions.dying = true)')
  await abrirCartao(p, 'Escapar da Morte')
  await botao('Escapar da Morte: Ficar com 1 de Vida').click()
  confere('Escapar da Morte deixa com 1 e tira Morrendo', (await pv()) === 1 && !(await naFicha('ficha.agente.conditions.dying')))
  await fecharAvisos()
  await abrirCartao(p, 'Sangue Corrosivo')
  await foto('poder')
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
