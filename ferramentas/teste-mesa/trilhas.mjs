// Poderes de trilha e outras habilidades na rolagem: Ataque Furtivo, Técnica Secreta, 110%, as que somam sozinhas...
// Ficha neste aparelho: basta `npm run dev`, sem emuladores. Computador, celular e tela pequena.
import { playwright, SITE, vigiar } from './apoio.mjs'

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

  // ---------- Infiltrador ----------
  const attacks = [{ name: 'Faca', skill: 'luta', damage: '1d4', damageAttr: 'FOR', damageType: 'Corte', critMargin: 19 }, { name: 'Fuzil de caça', skill: 'pontaria', damage: '2d8', critMargin: 19, critMult: 3, damageType: 'Balístico' }]
  const doCatalogo = (id) => ({ title: id })
  await abrir({ info: { name: 'Bianca', class: 'Especialista' }, nex: 65, attributes: { AGI: 3, FOR: 2 }, skills: { crime: { training: 5 } }, abilities: [doCatalogo('NEX 10% - Ataque Furtivo'), doCatalogo('NEX 40% - Gatuno'), { title: 'Assassinar', cost: 3 }, doCatalogo('Mão Pesada')], attacks })
  await secao(/Poderes|Habilidades/)
  await botao('Usar Assassinar: 3 PE').click()
  await avisos.getByText('Alvo analisado').waitFor()
  await fecharAvisos()
  await secao('Combate')
  confere('nada soma sem conferir', (await p.getByText('Dano 1d4+FOR ·').count()) === 1)
  await botao('Conferir').click()
  await foto('conferir')
  await botao('Guardar escolhas').click()
  confere('Mão Pesada entra no dano da faca, e só nela', (await p.getByText('Dano 1d4+FOR+2 ·').count()) === 1 && (await p.getByText('Dano 2d8 ·').count()) === 1)
  await botao(/em Faca$/).click()
  confere('com o alvo analisado, já vem em dobro', (await botao(/^\+6d6/).getAttribute('aria-pressed')) === 'true')
  await foto('furtivo')
  await botao('Rolar Faca gastando 1 PE').click()
  await avisos.getByText('Ataque Furtivo: +6d6 de dano').waitFor()
  confere('gasta o PE', (await pe()) === 16)
  await foto('rolou')
  await avisos.getByRole('button', { name: 'Errei: devolver 1 PE' }).click()
  confere('errou: devolve só o do furtivo', (await pe()) === 17)
  confere('o alvo analisado vale uma vez', (await botao(/^\+3d6/).count()) === 1)
  if (celular) await secao('Perícias')
  confere('Gatuno soma em Crime', (await botao('Rolar Crime: 3d20, bônus 10').count()) === 1)

  // ---------- Aniquilador ----------
  await abrir({ info: { name: 'Celeste', class: 'Combatente' }, nex: 65, abilities: [{ title: 'Técnica Secreta', automatic: true }, { title: 'Técnica Sublime' }, { title: 'Ataque Extra' }], attacks })
  await secao('Combate')
  confere('sem favorita, sem Técnica Secreta', (await botao(/Técnica Secreta/).count()) === 0)
  await p.getByLabel('Arma favorita').selectOption('Fuzil de caça')
  await foto('favorita')
  await botao('Ataque Especial ou Ataque Extra ou Técnica Secreta em Fuzil de caça').click().catch(() => botao(/em Fuzil de caça$/).click())
  await botao('Menos ataque').click()
  const tecnica = p.getByRole('group', { name: 'Técnica Secreta' })
  await tecnica.getByRole('button', { name: 'Destruidor' }).click()
  await tecnica.getByRole('button', { name: 'Letal +5' }).click()
  await foto('tecnica')
  await botao('Rolar Fuzil de caça gastando 6 PE').click()
  await avisos.getByText('Técnica Secreta: Destruidor, +1 no multiplicador').waitFor()
  confere('Técnica Secreta gasta 2 PE por efeito', (await pe()) === 14)
  await fecharAvisos()

  // ---------- Perícias ----------
  await abrir({ info: { name: 'Oliver', origin: 'Atleta' }, nex: 50, affinity: 'energia', abilities: [{ title: '110%' }, { title: 'Hacker' }, { title: 'Impostor' }] })
  if (celular) await secao('Perícias')
  await botao(/em Atletismo$/).click()
  await p.getByRole('group', { name: '110%' }).getByRole('button').click()
  await foto('pericia')
  await botao('Rolar a perícia gastando 2 PE').click()
  await avisos.getByText('110%: +5. −2 PE').waitFor()
  confere('110% soma 5', (await total()) >= 6)
  await fecharAvisos()
  await botao(/em Vontade$/).click()
  await p.getByRole('group', { name: 'Afinidade' }).getByRole('button', { name: '+2d20' }).click()
  await botao('Rolar a perícia sem gastar').click()
  await avisos.getByText('Afinidade: +2d20').waitFor()
  confere('sem custo, não gasta', (await pe()) === 18 && (await avisos.locator('code').textContent()).split(',').length === 3)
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
