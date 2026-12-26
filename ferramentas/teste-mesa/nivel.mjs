// "Passar de nível" na ficha: escolher o NEX, fazer as escolhas e conferir o que entrou.
// Ficha neste aparelho: basta `npm run dev`, sem emuladores. Computador, celular e tela pequena.
import { playwright, SITE, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []

async function rodar(aparelho, opcoes) {
  const contexto = await navegador.newContext(opcoes)
  const p = await contexto.newPage()
  p.setDefaultTimeout(8000)
  vigiar(p, aparelho, erros)
  const confere = (oque, certo) => {
    if (!certo) throw new Error(`${aparelho}: ${oque}`)
    console.log(`ok     ${aparelho}: ${oque}`)
  }
  const botao = (name) => p.getByRole('button', { name, exact: typeof name === 'string' })
  const foto = async (nome) => {
    confere(`${nome} cabe na largura`, await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` })
  }
  const lerFicha = (id) => p.evaluate(async (id) => (await import('/src/lib/armazenamento.ts')).obterAgente(id), id)
  const abrir = async (dados) => {
    await p.goto(SITE)
    const id = await p.evaluate(async (dados) => {
      const { criarAgente } = await import('/src/lib/agentes.ts')
      const { salvarAgente } = await import('/src/lib/armazenamento.ts')
      const a = criarAgente(dados)
      await salvarAgente(a)
      return a.id
    }, dados)
    await p.goto(`${SITE}/#/agente/${id}`)
    await mostrarSubir()
    return id
  }
  const subir = p.getByRole('link', { name: 'Passar de nível' })
  /** No celular o botão fica guardado com os dados do agente (Jogador, Trilha...). */
  const mostrarSubir = async () => {
    const dados = p.locator('.ver-dados')
    await p.locator('.identificacao').waitFor()
    if (await dados.isVisible() && (await dados.getAttribute('aria-expanded')) === 'false') {
      confere('fechado, o botão fica escondido', !(await subir.isVisible()))
      await dados.click()
    }
    await subir.waitFor()
  }
  const seguir = async (passo) => {
    await p.locator('footer a.botao-primario').click()
    await p.waitForURL(`**/${passo}`)
  }
  const usarDoCatalogo = async (nome) => {
    const janela = p.locator('dialog[open]')
    await janela.getByLabel('Buscar no catálogo').fill(nome)
    await janela.getByRole('button', { name: `Adicionar ${nome}`, exact: true }).first().click()
  }

  // ---------- Ficha como as do C.R.I.S.: números à mão e trilha fora do catálogo ----------
  let id = await abrir({
    info: { name: 'Celso Prado', class: 'Arcano Guardião', classCalc: 'Combatente' },
    nex: 65,
    affinity: 'conhecimento',
    theme: 'conhecimento',
    attributes: { AGI: 2, FOR: 1, INT: 1, PRE: 4, VIG: 3 },
    resources: { pv: { maxOverride: 140 }, san: { maxOverride: 44 } },
    abilities: [{ title: 'Ataque Especial' }, { title: 'Marcado pelo Outro Lado' }],
    skills: { ocultismo: { training: 10 }, vontade: { training: 10 }, luta: { training: 5 }, fortitude: { training: 5 } },
    rituals: { list: [{ name: 'Decadência', element: 'Morte', circle: 1 }] },
  })
  // Uma mudança de última hora na ficha não pode se perder.
  await botao('Vida: tirar 5').click()
  await subir.scrollIntoViewIfNeeded()
  await foto('ficha')
  await subir.click()
  await p.getByRole('radio', { name: /^70%/ }).waitFor()
  confere('já vem no próximo NEX', (await p.getByRole('radio', { name: /^70%/ }).getAttribute('aria-checked')) === 'true')
  confere('a classe vem da ficha', (await p.getByLabel('Classe para as contas').inputValue()) === 'Arcano')
  await p.getByText('Parece faltar de antes').waitFor()
  confere('mostra o que parece faltar de antes', true)
  await foto('nivel')
  await seguir('pericias')
  await p.getByText(/^\s*3\s+para subir de grau no NEX 70%/).waitFor()
  for (const nome of ['Ocultismo', 'Vontade', 'Luta']) await botao(`NEX 70%: ${nome}`).click()
  confere('sem mais escolhas, as outras fecham', await botao('NEX 70%: Fortitude').isDisabled())
  await foto('pericias')
  await seguir('poderes')
  await botao(/Escolher rituais/).click()
  await usarDoCatalogo('Compreensão Paranormal')
  await p.locator('dialog[open]').getByRole('button', { name: 'Fechar' }).first().click()
  await foto('poderes')
  await p.reload()
  await p.getByText('Compreensão Paranormal').first().waitFor()
  confere('recarregar guarda as escolhas', true)
  await seguir('revisao')
  confere('nada falta', (await p.getByText('Falta para o NEX').count()) === 0)
  await foto('revisao')
  await botao('Subir para 70%').click()
  await p.waitForURL(`**/agente/${id}`)
  await mostrarSubir()
  let a = await lerFicha(id)
  confere('NEX, números e escolhas entraram', a.nex === 70 && a.resources.pv.maxOverride === 147 && a.resources.san.maxOverride === 48 && a.skills.ocultismo.training === 15 && a.skills.luta.training === 10 && a.rituals.list.length === 2)
  confere('a Vida de última hora contou', a.resources.pv.current === 142)
  confere('nada da ficha sumiu', a.info.class === 'Arcano Guardião' && a.info.classCalc === 'Arcano' && a.abilities.length === 2)
  await botao('Desfazer').click()
  await p.waitForTimeout(900)
  a = await lerFicha(id)
  confere('Desfazer volta a ficha', a.nex === 65 && a.info.classCalc === 'Combatente' && a.rituals.list.length === 1 && a.resources.pv.maxOverride === 140)

  // ---------- Vários NEX de uma vez, com tudo para escolher ----------
  id = await abrir({ info: { name: 'Duda', class: 'Combatente' }, nex: 5, attributes: { AGI: 2, FOR: 3, INT: 1, PRE: 1, VIG: 2 }, skills: { luta: { training: 5 } }, abilities: [{ title: 'Ataque Especial' }] })
  await subir.click()
  await p.getByRole('radio', { name: /^50%/ }).click()
  await p.getByLabel('Escolher isso também agora').check()
  await foto('varios')
  await seguir('atributos')
  await botao('Aumentar Intelecto').click()
  await botao('Aumentar Vigor').click()
  confere('acabaram os aumentos', await botao('Aumentar Agilidade').isDisabled())
  await foto('atributos')
  await seguir('pericias')
  await botao('Treinar: Fortitude').click()
  await botao('NEX 35%: Fortitude').click()
  await seguir('poderes')
  await botao(/^Aniquilador/).click()
  await p.getByRole('radio', { name: 'Morte' }).click()
  await botao('Escolher: Poder de Combatente, NEX 15%').click()
  await usarDoCatalogo('Golpe Pesado')
  await foto('escolhas')
  await seguir('revisao')
  await p.getByText('Escolher: Poder de Combatente, NEX 30%').waitFor()
  confere('a revisão diz o que falta', true)
  await foto('faltam')
  await botao('Subir para 50%').click()
  await p.waitForURL(`**/agente/${id}`)
  await p.waitForTimeout(300)
  a = await lerFicha(id)
  confere('sobe mesmo com coisa faltando', a.nex === 50 && a.attributes.VIG === 3 && a.skills.fortitude.training === 10 && a.affinity === 'morte' && a.theme === 'morte')
  confere('trilha e poderes entraram', a.info.track === 'Aniquilador' && ['A Favorita', 'Técnica Secreta', 'Golpe Pesado'].every((t) => a.abilities.some((h) => h.title === t)))
  confere('o rascunho acabou', await p.evaluate((id) => !localStorage.getItem(`ficha-op:nivel:${id}`), id))

  await p.goto(`${SITE}/#/nivel/nao-existe`)
  await p.getByText('Esta ficha não foi encontrada.').waitFor()
  await contexto.close()
}

try {
  await Promise.all([
    rodar('computador', { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 }),
    rodar('celular', devices['Pixel 7']),
    rodar('pequeno', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }),
  ])
  if (erros.length) throw new Error(`Erros na página:\n${erros.join('\n')}`)
  console.log('Tudo certo.')
} finally {
  await navegador.close()
}
