// Conjuração complexa, ritual desconhecido, rituais guardados, bônus no teste de Ocultismo e aprender no interlúdio.
// Ficha neste aparelho: basta `npm run dev`, sem emuladores. O Ocultismo é enorme ou péssimo para o resultado ser certo.
import { abrirCartao, playwright, SITE, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []

async function rodar(aparelho, opcoes) {
  const contexto = await navegador.newContext({ deviceScaleFactor: 2, ...opcoes })
  await contexto.addInitScript(() => localStorage.setItem('ficha-op:dados3d', '{"ligado":false,"som":false}'))
  const p = await contexto.newPage()
  p.setDefaultTimeout(10_000)
  vigiar(p, aparelho, erros)
  const celular = aparelho !== 'computador'
  const confere = (oque, certo) => {
    if (!certo) throw new Error(`${aparelho}: ${oque}`)
    console.log(`ok     ${aparelho}: ${oque}`)
  }
  const botao = (name) => p.getByRole('button', { name })
  const janela = p.locator('dialog[open]')
  const avisos = p.locator('.avisos')
  const agente = (fn) => p.evaluate(`(async () => { const { ficha } = await import('/src/lib/estado.svelte.ts'); return (${fn})(ficha.agente, ficha.calc) })()`)
  const limpar = async () => {
    for (const b of await avisos.getByRole('button', { name: 'Fechar aviso' }).all()) await b.click().catch(() => {})
    await p.waitForFunction(() => !document.querySelector('.aviso'), null, { timeout: 12_000 })
  }
  const foto = async (nome) => {
    confere(`${nome} cabe na largura`, await p.evaluate(() => [document.documentElement, ...document.querySelectorAll('dialog[open] .conteudo')].every((e) => e.scrollWidth <= e.clientWidth)))
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` })
  }
  const secao = (nome) => (celular ? p.locator('.barra-partes button') : p.getByRole('tab')).filter({ hasText: nome }).click()
  const bonus = (v) => agente(`(a) => { a.skills.ocultismo.other = ${v} }`)

  await p.goto(SITE)
  const id = await p.evaluate(async () => {
    const { criarAgente } = await import('/src/lib/agentes.ts')
    const { salvarAgente } = await import('/src/lib/armazenamento.ts')
    const a = criarAgente({
      info: { name: 'Celeste', class: 'Ocultista', classCalc: 'Ocultista' },
      nex: 50,
      attributes: { INT: 2, PRE: 3 },
      skills: { ocultismo: { training: 5, other: 200 } },
      optionalRules: { ritualTest: true },
      abilities: [{ title: 'Valer-se do Caos' }],
      rituals: { list: [
        { name: 'Decadência inventada', element: 'Morte', circle: 1, execution: 'Padrão', resistance: 'Fortitude reduz à metade', duration: 'Instantânea', forms: { normal: '2d8+2', discente: '3d8+3' }, extraCost: { discente: 2 } },
        { name: 'Escudo inventado', element: 'Energia', circle: 1, execution: 'Reação' },
      ] },
      inventory: { items: [{ id: 'cat', name: 'Catalisador ritualístico: potencializador' }, { id: 'selo', name: 'Selo paranormal', catalogId: 'selos-paranormais' }] },
    })
    a.resources.pe.current = 30
    a.resources.san.current = 30
    await salvarAgente(a)
    return a.id
  })
  await p.goto(`${SITE}/#/agente/${id}`)
  await secao('Rituais')

  // ---------- Bônus no teste, sem a complexa ----------
  await abrirCartao(p, 'Decadência inventada')
  await botao(/Bônus no teste de Ocultismo/).click()
  confere('o Valer-se do Caos aparece no teste de conjurar', (await p.locator('.usar').getByText(/Caos/).count()) > 0)
  await p.getByLabel('Bônus', { exact: true }).fill('-7')
  await foto('bonus')
  await botao(/^Catalisador em Decadência/).click()
  await botao(/potencializador/i).first().click()
  confere('o catalisador soma um dado no efeito', (await botao(/^Usar Decadência inventada, forma Normal/).textContent()).includes('3d8+2'))
  await botao(/^Usar Decadência inventada, forma Normal/).click()
  await avisos.getByText('Ocultismo, DT 21: passou').waitFor()
  confere('o catalisador foi gasto', await agente('(a) => !a.inventory.items.some((i) => i.id === "cat")'))
  await limpar()

  // ---------- Conjuração complexa ----------
  confere('as regras opcionais começam fechadas', !(await p.getByRole('checkbox', { name: /Conjuração complexa/ }).count()))
  await botao(/^Regras opcionais/).click()
  await p.getByRole('checkbox', { name: /Conjuração complexa/ }).check()
  await foto('regras')
  await botao(/^Regras opcionais.*Teste de Ocultismo e Conjuração complexa/).click()
  await abrirCartao(p, 'Decadência inventada')
  confere('as formas simples ficam recolhidas', !(await botao(/^Usar Decadência inventada/).count()))
  await botao(/^Começar a conjurar/).click()
  await janela.waitFor()
  confere('quem conjura fica desprevenido', await agente('(a) => a.conditions.active.includes("desprevenido")'))
  await janela.locator('.grupo[aria-label]').first().waitFor()
  await foto('etapa1')
  // Morte: DT +2 para resistir.
  await janela.getByRole('button', { name: /\+2.*resist|resist.*\+2/i }).first().click()
  await janela.getByRole('button', { name: 'Próxima etapa' }).click()
  await janela.getByRole('button', { name: /^Consumir os componentes/ }).click()
  await foto('etapa2')
  await janela.getByRole('button', { name: /^Fechar/ }).first().click()
  await p.waitForTimeout(700)
  await p.reload()
  await secao('Rituais')
  await botao('Continuar').click()
  confere('continua na etapa 2 depois de recarregar', (await janela.locator('[aria-current=step]').textContent()).includes('Rodada 2'))
  await janela.getByRole('button', { name: 'Próxima etapa' }).click()
  await janela.getByRole('button', { name: /^Discente/ }).click()
  await foto('etapa3')
  confere('a DT do teste é 20 + custo', /DT 23/.test(await janela.textContent()))
  const antes = await agente('(a) => a.resources.pe.current')
  await janela.getByRole('button', { name: /^Invocar/ }).click()
  await avisos.getByText('Ocultismo, DT 23: passou').waitFor()
  await avisos.getByText('Decadência inventada (Discente)', { exact: true }).waitFor()
  confere('gasta o custo da forma', (await agente('(a) => a.resources.pe.current')) === antes - 3)
  confere('deixa de estar desprevenido', !(await agente('(a) => a.conditions.active.includes("desprevenido")')))
  confere('não sobra conjuração em andamento', !(await p.locator('.andamento').count()))
  await limpar()

  // Falhar: o ritual não acontece.
  await bonus(-200)
  await abrirCartao(p, 'Decadência inventada')
  await botao(/^Começar a conjurar/).click()
  await janela.locator('.passos button').last().click()
  await janela.getByRole('button', { name: /^Invocar/ }).click()
  await avisos.getByText('Ocultismo, DT 21: falhou').waitFor()
  confere('falhou: o ritual não rola', !(await avisos.getByText('Decadência inventada (Normal)', { exact: true }).count()))
  await foto('falhou')
  await limpar()

  // ---------- Guardar e soltar ----------
  await bonus(200)
  await abrirCartao(p, 'Escudo inventado')
  await botao(/^Começar a conjurar/).click()
  await janela.locator('.passos button').last().click()
  await janela.getByRole('checkbox').check()
  await janela.getByRole('button', { name: /^Invocar/ }).click()
  await p.getByRole('region', { name: 'Rituais guardados' }).getByText('Escudo inventado').waitFor()
  await limpar()
  await foto('guardado')
  await botao('Soltar Escudo inventado').click()
  confere('soltar tira da lista', (await agente('(a) => a.rituals.prepared.length')) === 0)
  await limpar()

  // ---------- Ritual desconhecido ----------
  await bonus(-200)
  await botao(/^Outras ações com rituais/).click()
  await foto('outras')
  await botao('Um que não está lá').click()
  await janela.getByLabel('Nome').fill('Véu inventado')
  await janela.getByRole('button', { name: 'Começar' }).click()
  await janela.getByText(/Ritual desconhecido: \+5/).waitFor()
  await janela.locator('.passos button').last().click()
  confere('a DT sobe 5', /DT 26/.test(await janela.textContent()))
  await janela.getByRole('button', { name: /^Invocar/ }).click()
  await p.getByRole('heading', { name: 'Desastre paranormal' }).waitFor()
  await foto('desastre')
  await janela.getByRole('button', { name: /Não aplicar|^Fechar$/ }).last().click()
  confere('o ritual desconhecido não entra na ficha', (await agente('(a) => a.rituals.list.length')) === 2)
  await limpar()

  // ---------- Aprender no interlúdio ----------
  const aprender = async () => {
    if (celular) await secao('Agente')
    await botao(/Interlúdio/).first().click()
    await janela.getByRole('tab', { name: /^Outros/ }).click()
    await janela.getByRole('button', { name: /Escolher o ritual/ }).click()
    await p.locator('dialog[open]').last().getByRole('button', { name: /^Estudar / }).first().click()
    await janela.getByLabel(/^De onde estudar/).waitFor()
  }
  await aprender()
  await janela.getByLabel(/^De onde estudar/).selectOption({ index: 1 })
  await foto('aprender')
  await janela.locator('.botao-primario').last().click()
  await avisos.getByText(/Aprender .*falhou/).waitFor()
  confere('falhou: não aprende, e o selo some', await agente('(a) => a.rituals.list.length === 2 && !a.inventory.items.some((i) => i.id === "selo")'))
  await avisos.getByRole('button', { name: 'Desfazer' }).click()
  await limpar()

  await bonus(200)
  await aprender()
  await janela.locator('.botao-primario').last().click()
  await avisos.getByText(/Aprender .*passou/).waitFor()
  confere('passou: o ritual entra na ficha, e o Desfazer tinha devolvido o selo', await agente('(a) => a.rituals.list.length === 3 && a.inventory.items.some((i) => i.id === "selo")'))
  await foto('aprendeu')
  await limpar()
}

const { defaultBrowserType: _, ...pixel } = devices['Pixel 7']
try {
  await Promise.all([rodar('computador', { viewport: { width: 1280, height: 860 } }), rodar('celular', { ...pixel, viewport: { width: 360, height: 700 } })])
} finally {
  if (erros.length) console.error(erros.join('\n'))
}
if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
