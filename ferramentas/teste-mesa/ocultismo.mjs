// Teste de Ocultismo ao conjurar: opção da ficha, exigência do mestre na campanha (ao vivo) e perda de Sanidade.
// O bônus de Ocultismo é enorme ou péssimo para o resultado ser certo. Computador e celular.
import { abrirCartao, entrarNaConta, gravar, ler, playwright, SITE, trocarModo, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []

async function rodar(aparelho, opcoes) {
  const confere = (oque, certo) => {
    if (!certo) throw new Error(`${aparelho}: ${oque}`)
    console.log(`ok     ${aparelho}: ${oque}`)
  }
  const celular = aparelho !== 'computador'
  const n = Math.random().toString(36).slice(2, 10)
  const abrir = async (papel) => {
    const contexto = await navegador.newContext({ deviceScaleFactor: 2, ...opcoes })
    await contexto.addInitScript(() => localStorage.setItem('ficha-op:dados3d', '{"ligado":false,"som":false}'))
    const p = await contexto.newPage()
    p.setDefaultTimeout(10_000)
    vigiar(p, `${aparelho} ${papel}`, erros)
    return { p, uid: await entrarNaConta(p, `${papel.toLowerCase()}-${n}@teste.com`, papel) }
  }
  const [{ p: mestre, uid }, { p, uid: uidJogador }] = await Promise.all([abrir('Mestre'), abrir('Jogador')])
  const id = `campanha${n}`
  await gravar(`campanhas/${id}`, { name: 'A Vila', gmUid: uid, gmName: 'Mestre', members: [uidJogador], createdAt: new Date().toISOString() })
  await gravar(`campanhas/${id}/privado/convite`, { codigo: 'c'.repeat(24) })
  await gravar(`campanhas/${id}/membros/${uidJogador}`, { name: 'Jogador', convite: 'c'.repeat(24), joinedAt: new Date().toISOString() })
  await gravar(`mestres/${uid}`, { campanhas: [id], alterada: id })
  await p.reload()
  await trocarModo(p, 'Na conta')
  const ficha = await p.evaluate(
    async ([uid, id]) => {
      const { criarAgente } = await import('/src/lib/agentes.ts')
      const { criarArmazenamentoNuvem } = await import('/src/lib/armazenamentoNuvem.ts')
      const { apiCampanhas } = await import('/src/lib/conta.svelte.ts')
      const { db, vincularFicha } = await apiCampanhas()
      const a = criarAgente({
        info: { name: 'Celeste', class: 'Ocultista', classCalc: 'Ocultista' },
        nex: 50,
        skills: { ocultismo: { training: 5, other: 100 } },
        rituals: { list: [{ name: 'Decadência inventada', element: 'Morte', circle: 1, forms: { normal: '2d8+2' }, extraCost: { discente: 2 } }, { name: 'Pavor inventado', element: 'Medo', circle: 1 }] },
      })
      a.ownerId = uid
      await criarArmazenamentoNuvem(db, { uid, email: 'x', nome: 'Jogador' }).salvar(a)
      await vincularFicha(db, id, a.id, [])
      return a.id
    },
    [uidJogador, id],
  )
  const botao = (name) => p.getByRole('button', { name })
  const avisos = p.locator('.avisos')
  const agente = (fn) => p.evaluate(`(async () => { const { ficha } = await import('/src/lib/estado.svelte.ts'); const a = ficha.agente, c = ficha.calc; return (${fn})(a, c) })()`)
  const numeros = () => agente('(a, c) => [a.resources.pe.current, a.resources.san.current, c.san.max]')
  const bonus = (v) => agente(`(a) => { a.skills.ocultismo.other = ${v} }`)
  const limpar = async () => {
    for (const b of await avisos.getByRole('button', { name: 'Fechar aviso' }).all()) await b.click().catch(() => {})
    await p.waitForFunction(() => !document.querySelector('.aviso'), null, { timeout: 12_000 })
  }
  const foto = async (pagina, nome) => {
    confere(`${nome} cabe na largura`, await pagina.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    if (process.env.FOTO) await pagina.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` })
  }

  await p.goto(`${SITE}/#/agente/${ficha}`)
  await (celular ? p.locator('.barra-partes button') : p.getByRole('tab')).filter({ hasText: 'Rituais' }).click()
  await botao(/^Regras opcionais/).click()
  const opcao = p.getByRole('checkbox', { name: /Teste de Ocultismo ao conjurar/ })
  const [pe, san, max] = await numeros()
  const igual = async (oque, ...quer) => confere(oque, JSON.stringify(await numeros()) === JSON.stringify(quer))

  await abrirCartao(p, 'Decadência inventada')
  await botao(/^Usar Decadência inventada, forma Normal/).click()
  await avisos.getByText('−1 PE').waitFor()
  confere('a opção começa desligada, sem teste', !(await opcao.isChecked()) && !(await avisos.getByText('Ocultismo, DT').count()))
  await limpar()

  // O mestre exige: vale na ficha que já está aberta.
  await mestre.goto(`${SITE}/#/campanha/${id}`)
  await mestre.getByRole('button', { name: 'Mudar a campanha' }).click()
  await foto(mestre, 'mestre')
  await mestre.getByRole('menuitem', { name: /^Exigir teste de Ocultismo/ }).click()
  await mestre.getByText('Teste de Ocultismo obrigatório ao conjurar.').waitFor()
  await p.getByText('O mestre exige nesta campanha.').waitFor()
  confere('exigido pelo mestre: ligado e travado na ficha aberta', (await opcao.isChecked()) && (await opcao.isDisabled()))
  confere('a escolha do mestre fica gravada', (await ler(`campanhas/${id}`)).ritualTest.booleanValue === true)

  await abrirCartao(p, 'Decadência inventada')
  await botao(/^Usar Decadência inventada, forma Normal/).click()
  await avisos.getByText('Ocultismo, DT 21: passou').waitFor()
  await avisos.getByText('Decadência inventada (Normal)', { exact: true }).waitFor()
  await igual('passar gasta só o PE, e o ritual rola depois', pe - 2, san, max)
  await limpar()

  await bonus(-100)
  await abrirCartao(p, 'Decadência inventada')
  await botao(/^Usar Decadência inventada, forma Discente/).click()
  await avisos.getByText('Ocultismo, DT 23: falhou').waitFor()
  await foto(p, 'falhou')
  await igual('falhar por 5 ou mais tira 3 de Sanidade e 1 do máximo', pe - 5, san - 3 , max - 1)
  await botao('Desfazer').click()
  await igual('desfazer devolve PE, Sanidade e máximo', pe - 2, san, max)
  await limpar()

  await abrirCartao(p, 'Pavor inventado')
  await botao(/^Usar Pavor inventado/).click()
  await avisos.getByText('−1 de Sanidade').waitFor()
  confere('Medo não rola teste', !(await avisos.getByText('Ocultismo, DT').count()))
  await igual('Medo tira a Sanidade sempre', pe - 3, Math.min(san - 1, max - 1), max - 1)
  await p.waitForTimeout(2000) // o salvamento automático
  confere('a perda fica gravada na conta', JSON.parse((await ler(`agentes/${ficha}`)).json.stringValue).sanityLost === 1)
  await limpar()

  await botao('Mais opções').click()
  await p.getByRole('menuitem', { name: /^Modo teste/ }).click()
  await abrirCartao(p, 'Decadência inventada')
  await botao(/^Usar Decadência inventada, forma Normal/).click()
  await avisos.getByText('Perderia 1 de Sanidade e 1 do máximo para sempre.').waitFor()
  await igual('modo teste rola e não tira nada', pe - 3, san - 1, max - 1)
  await botao('Sair', { exact: true }).last().click()
  await limpar()

  // O mestre deixa de exigir: volta a escolha da ficha.
  await mestre.getByRole('button', { name: 'Mudar a campanha' }).click()
  await mestre.getByRole('menuitem', { name: /^Não exigir/ }).click()
  await p.getByText('Falhar custa Sanidade.').waitFor()
  confere('sem a exigência, a ficha volta à escolha dela', !(await opcao.isChecked()) && !(await opcao.isDisabled()))
  await opcao.check()
  await abrirCartao(p, 'Decadência inventada')
  await botao(/^Usar Decadência inventada, forma Normal/).click()
  await avisos.getByText('Ocultismo, DT 21: falhou').waitFor()
  confere('ligada só na ficha, também vale', true)
  await limpar()

  if (celular) await p.locator('.barra-partes button').filter({ hasText: 'Agente' }).click()
  await botao(/^−2 para sempre/).click()
  await botao('Devolver').click()
  confere('dá para devolver o máximo perdido', (await numeros())[2] === max)
}

const { defaultBrowserType: _, ...pixel } = devices['Pixel 7']
try {
  await Promise.all([rodar('computador', { viewport: { width: 1280, height: 860 } }), rodar('celular', { ...pixel, viewport: { width: 360, height: 700 } })])
} finally {
  if (erros.length) console.error(erros.join('\n'))
}
if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
