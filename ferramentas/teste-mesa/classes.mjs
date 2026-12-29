// Habilidades de classe na rolagem: Ataque Especial, Perito, Eclético e Estudo Individual.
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

  // ---------- Combatente ----------
  const attacks = [{ name: 'Katana', skill: 'luta', damage: '1d10', damageAttr: 'FOR' }, { name: 'Fuzil de assalto', skill: 'pontaria', damage: '2d10', critMargin: 19 }]
  await abrir({ info: { name: 'Celeste', class: 'Combatente' }, nex: 55, attributes: { AGI: 2, FOR: 3 }, skills: { luta: { training: 10 } }, attacks })
  await secao('Combate')
  await foto('combate')
  confere('fechado, o cartão esconde o Ataque Especial', (await p.getByRole('group', { name: 'Ataque Especial' }).count()) === 0)
  await abrirCartao(p, 'Katana')
  confere('abre no menor custo', (await botao('Rolar Katana gastando 2 PE').count()) === 1)
  await botao('Mais dano').click()
  await botao('Mais dano').click()
  confere('no limite, não soma mais que +15', (await botao('Rolar Katana gastando 4 PE').count()) === 1)
  await foto('ataque-especial')
  await botao('Rolar Katana gastando 4 PE').click()
  await avisos.getByText('Ataque Especial: +5 no ataque e +10 no dano. −4 PE, ficou com 16.').waitFor()
  confere('gasta o PE', (await pe()) === 16)
  await foto('rolou')
  await avisos.getByRole('button', { name: 'Desfazer' }).click()
  confere('desfazer devolve o PE', (await pe()) === 20)
  await fecharAvisos()
  await botao('Rolar Katana').click()
  await avisos.locator('.rolagem').waitFor()
  confere('o botão de sempre rola sem gastar', (await pe()) === 20)
  await fecharAvisos()
  await abrirCartao(p, 'Fuzil de assalto')
  confere('um cartão aberto por vez', (await p.locator('.card.aberto').count()) === 1)
  confere('lembra como foi usado', (await botao('Rolar Fuzil de assalto gastando 4 PE').count()) === 1)
  await p.evaluate(async () => ((await import('/src/lib/estado.svelte.ts')).ficha.agente.resources.pe.current = 1))
  await botao('Rolar Fuzil de assalto gastando 4 PE').click()
  await p.locator('dialog[open]').getByRole('button', { name: 'Cancelar' }).click()
  confere('sem PE, pergunta, e desistir não rola', (await avisos.locator('.rolagem').count()) === 0 && (await pe()) === 1)

  // ---------- Arcano ----------
  await abrir({ info: { name: 'Roberto', class: 'Arcano Égide Paranormal' }, nex: 65, attacks })
  await secao('Combate')
  await abrirCartao(p, 'Katana')
  await botao('Mais ataque').click()
  await botao('Mais dano').click()
  await foto('arcano')
  await botao('Rolar Katana gastando 2 PE').click()
  await avisos.getByText('Ataque Especial: +5 no dano. −2 PE').waitFor()
  confere('Arcano: tudo num lado só', true)
  await fecharAvisos()

  // ---------- Especialista ----------
  await abrir({ info: { name: 'Bianca', class: 'Especialista' }, nex: 40, attributes: { INT: 3 }, skills: { investigacao: { training: 5 }, crime: { training: 5 } }, abilities: [{ title: 'Eclético' }, { title: 'Perito' }], attacks })
  if (celular) await secao('Perícias')
  await foto('escolher')
  await botao('Escolher para Perito').click()
  const grupo = p.getByRole('group', { name: 'Perito' })
  await grupo.getByRole('button', { name: 'Investigação' }).click()
  await grupo.getByRole('button', { name: 'Crime' }).click()
  await foto('escolhendo')
  await botao('Concluir edição das perícias').click()
  confere('escolhidas, o aviso some', (await botao('Escolher para Perito').count()) === 0)
  await foto('pericias')
  await botao('Usar Perito ou Eclético em Investigação').click()
  await grupo.getByRole('button', { name: '+1d8' }).click()
  await foto('perito')
  await botao('Rolar a perícia gastando 3 PE').click()
  await avisos.getByText(/Perito \(1d8\): \+[1-8]\. −3 PE, ficou com 17\./).waitFor()
  const conta = await avisos.locator('code').textContent()
  const saiu = Number((await avisos.locator('p').textContent()).match(/\(1d8\): \+(\d)/)[1])
  const d20 = Math.max(...conta.match(/^\[([^\]]+)/)[1].split(', ').map((n) => parseInt(n)))
  confere('mostra quanto saiu no dado de Perito, e a soma fecha', conta.includes(`+ Perito 1d8 [${saiu}]`) && (await total()) === d20 + 5 + saiu)
  confere('Perito soma o dado', (await total()) >= 7 && (await total()) <= 33)
  await foto('perito-rolou')
  await avisos.getByRole('button', { name: 'Desfazer' }).click()
  await fecharAvisos()
  await botao('Usar Eclético em Artes').click()
  await p.getByRole('group', { name: 'Eclético' }).getByRole('button', { name: 'Veterano' }).click()
  await botao('Rolar a perícia gastando 4 PE').click()
  await avisos.getByText('Eclético: Artes como veterano').waitFor()
  confere('Eclético empresta o grau', (await pe()) === 16 && (await total()) >= 11)
  await fecharAvisos()
  await secao(/Poderes|Habilidades/)
  confere('a habilidade diz onde se usa', (await p.getByText('Use em Perícias').count()) === 2)
  await foto('habilidades')
  await p.waitForTimeout(700)
  await p.reload()
  await p.locator(celular ? '.barra-partes' : '[role=tab]').first().waitFor()
  confere('as perícias de Perito ficam gravadas', (await naFicha('ficha.agente.classChoices.expertSkills.join()')) === 'investigacao,crime')

  // ---------- Holista ----------
  await abrir({ info: { name: 'Oliver', class: 'Holista' }, nex: 60 })
  if (celular) await secao('Perícias')
  await botao('Escolher para Estudo Individual').click()
  const estudo = p.getByRole('group', { name: 'Estudo Individual' })
  for (const a of ['INT', 'AGI', 'PRE']) await estudo.getByRole('button', { name: a }).click()
  await botao('Concluir edição das perícias').click()
  confere('só nas perícias dos atributos escolhidos', (await botao('Usar Estudo Individual em Furtividade').count()) === 1 && (await botao('Usar Estudo Individual em Fortitude').count()) === 0)
  await botao('Usar Estudo Individual em Furtividade').click()
  await foto('holista')
  await botao('Rolar a perícia gastando 2 PE').click()
  await avisos.getByText('Estudo Individual: Furtividade como treinado').waitFor()
  confere('Estudo Individual gasta e rola', (await pe()) === 18)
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
