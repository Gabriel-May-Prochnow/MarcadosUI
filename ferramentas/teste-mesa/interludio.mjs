// Interlúdio (descanso, ações e bônus guardados), PE das maldições e munição por cena.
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
    confere(`${nome} cabe na largura`, await p.evaluate(() => [document.documentElement, ...document.querySelectorAll('dialog[open] .conteudo')].every((e) => e.scrollWidth <= e.clientWidth)))
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` })
  }
  await p.goto(SITE)
  const id = await p.evaluate(async () => {
    const { criarAgente } = await import('/src/lib/agentes.ts')
    const { salvarAgente } = await import('/src/lib/armazenamento.ts')
    const a = criarAgente({
      info: { name: 'Celeste', class: 'Combatente', classCalc: 'Combatente' },
      nex: 35,
      attributes: { AGI: 2, FOR: 2, VIG: 2, INT: 1, PRE: 2 },
      skills: { luta: { training: 5 }, investigacao: { training: 5 } },
      attacks: [{ name: 'Katana', skill: 'luta', damage: '1d10', itemId: 'katana' }],
      inventory: {
        items: [
          { id: 'katana', name: 'Katana', kind: 'arma', equipped: true, weapon: {}, mods: [{ name: 'Antielemento', kind: 'maldicao', catalogId: 'arma-antielemento' }, { name: 'Ritualística', kind: 'maldicao', catalogId: 'arma-ritualistica' }] },
          { id: 'colete', name: 'Colete', kind: 'protecao', mods: [{ name: 'Regenerativa', kind: 'maldicao' }] },
          { id: 'balas', name: 'Balas curtas', kind: 'municao', qty: 1 },
        ],
      },
    })
    a.resources.pv.current = 5
    a.resources.pe.current = 5
    a.resources.san.current = 5
    await salvarAgente(a)
    return a.id
  })
  await p.goto(`${SITE}/#/agente/${id}`)
  const secao = (nome) => (celular ? p.locator('.barra-partes button') : p.getByRole('tab')).filter({ hasText: nome }).click()
  const agente = async () => celular && secao('Agente')
  const recurso = async (nome) => Number(await p.getByLabel(`${nome} atual`).inputValue())
  const recursos = async () => [await recurso('Vida'), await recurso('Sanidade'), await recurso('Esforço')].join()
  const avisos = p.locator('.avisos')
  const fecharAvisos = async () => {
    while (await avisos.getByRole('button', { name: 'Fechar' }).count()) await avisos.getByRole('button', { name: 'Fechar' }).first().click()
  }
  const janela = p.locator('dialog[open]')

  // ---------- Interlúdio ----------
  await botao('Interlúdio').waitFor()
  await foto('status')
  await botao('Interlúdio').click()
  await janela.getByText('Confortável').click()
  await janela.getByRole('checkbox', { name: /^Dormir/ }).check()
  await janela.getByRole('checkbox', { name: /^Relaxar/ }).check()
  await janela.getByLabel('Quantos relaxam juntos').fill('3')
  confere('a conta das ações chega a zero', (await janela.getByText('0 ações para escolher').count()) === 1)
  await foto('interludio')
  await janela.getByRole('button', { name: 'Exercitar-se: mais uma vez' }).click()
  confere('ação a mais avisa, mas não impede', (await janela.getByText('até 2 ações por interlúdio').count()) === 1 && (await botao('Fazer interlúdio').isEnabled()))
  await janela.getByRole('button', { name: 'Exercitar-se: tirar uma vez' }).click()
  await botao('Fazer interlúdio').click()
  // NEX 35%: limite de 7 PE, dobrado no confortável; relaxar soma 3 pessoas.
  confere('recupera Vida, Sanidade e Esforço', (await recursos()) === '19,22,19')
  await avisos.getByText('+14 de Vida').waitFor()
  await foto('recuperou')
  await botao('Desfazer').click()
  confere('desfazer devolve tudo', (await recursos()) === '5,5,5')

  await botao('Interlúdio').click()
  confere('a janela abre limpa', !(await janela.getByRole('checkbox', { name: /^Dormir/ }).isChecked()))
  for (let i = 0; i < 3; i++) await janela.getByRole('button', { name: 'Exercitar-se: mais uma vez' }).click()
  await janela.getByRole('button', { name: 'Ler: mais uma vez' }).click()
  await janela.getByText('Você só guarda 2').waitFor()
  await foto('bonus')
  await botao('Fazer interlúdio').click()
  await fecharAvisos()
  const guardados = p.getByRole('group', { name: 'Bônus do interlúdio' })
  confere('guarda até o limite de Vigor', /Exercício.*2\/2/s.test(await guardados.first().textContent()) && /Leitura.*1\/1/s.test(await guardados.first().textContent()))
  await foto('guardados')

  // ---------- Gastar um bônus ----------
  await botao('Usar o bônus de Exercício').click()
  if (celular) await secao('Perícias')
  await botao(/^Rolar Investigação/).click()
  await avisos.locator('.rolagem').waitFor()
  confere('não entra num teste de outro atributo', !/1d6/.test(await avisos.textContent()) && (await botao('Não usar o bônus de Exercício').count()) === 1)
  await fecharAvisos()
  await foto('armado')
  await botao(/^Rolar Luta/).click()
  await avisos.getByText(/Exercício: \+\d\. Resta 1\./).waitFor()
  confere('o detalhe mostra o dado do bônus', /\+ Exercício 1d6 \[\d\]/.test(await avisos.locator('code').textContent()))
  await foto('usou')
  confere('entra no teste certo e sai da ficha', /1\/2/.test(await guardados.first().textContent()) && (await botao('Usar o bônus de Exercício').count()) === 1)
  await avisos.getByRole('button', { name: 'Desfazer' }).click()
  confere('desfazer devolve o bônus', /2\/2/.test(await guardados.first().textContent()))
  await fecharAvisos()

  // ---------- Revisar o caso ----------
  await agente()
  await botao('Interlúdio').click()
  await janela.getByRole('checkbox', { name: /^Alimentar-se/ }).check()
  await janela.getByLabel('Prato', { exact: true }).selectOption('rapido')
  await janela.getByRole('button', { name: 'Revisar caso: mais uma vez' }).click()
  await janela.getByText('com +5').waitFor()
  await botao('Fazer interlúdio').click()
  await avisos.getByText('Revisar caso: Investigação').waitFor()
  confere('revisar o caso rola a perícia com +5', /\+\s?10/.test(await avisos.textContent()))
  await fecharAvisos()

  // ---------- Fim da missão ----------
  await botao('Fim da missão: apagar os bônus').click()
  confere('fim da missão apaga os bônus', (await guardados.count()) === 0)
  await botao('Desfazer').click()
  confere('e desfazer devolve', (await guardados.count()) === 1)
  await fecharAvisos()

  // ---------- Maldições ----------
  await secao('Combate')
  const pe = async () => Number(celular ? (await p.locator('.faixa strong').last().textContent()).split('/')[0] : await recurso('Esforço'))
  await foto('combate')
  await abrirCartao(p, 'Katana')
  await botao('Usar Antielemento: 2 PE').click()
  confere('maldição da arma gasta o PE', (await pe()) === 3)
  await botao('Rolar 4d8 de Antielemento, sem gastar').click()
  confere('os dados rolam sem gastar', (await avisos.locator('.rolagem').count()) === 1 && (await pe()) === 3)
  await fecharAvisos()
  await p.getByLabel('PE para usar Ritualística').fill('3')
  await botao('Usar Ritualística: 3 PE').click()
  confere('custo escolhido na hora', (await pe()) === 0)
  await avisos.getByRole('button', { name: 'Desfazer' }).click()
  await fecharAvisos()

  // ---------- Munição ----------
  await botao('Gastar munição: Balas curtas').click()
  await avisos.getByText('Ainda dá para 1 cena').waitFor()
  await avisos.getByRole('button', { name: 'Desfazer' }).click()
  confere('desfazer devolve a munição', (await p.getByText('Dá para 2 cenas').count()) === 1)
  await botao('Gastar munição: Balas curtas').click()
  await botao('Gastar munição: Balas curtas').click()
  await botao('Repor Balas curtas').waitFor()
  confere('dois usos acabam o pacote', (await p.getByText('Acabou', { exact: true }).count()) === 1)
  await fecharAvisos()

  await secao(celular ? 'Itens' : 'Inventário')
  await foto('itens')
  await abrirCartao(p, 'Balas curtas')
  await botao('Repor Balas curtas').click()
  confere('repor abre um pacote', (await p.getByText('Dá para 2 cenas').count()) === 1)
  await abrirCartao(p, 'Colete')
  await botao(/^Usar Regenerativa: 1 PE e recuperar 1d12 de Vida/).click()
  await avisos.getByText(/\+\d+ de Vida, ficou com \d+/).waitFor()
  await avisos.getByText('−1 PE').waitFor()
  await foto('regenerou')
  await avisos.getByRole('button', { name: 'Desfazer' }).click()
  await agente()
  confere('desfazer devolve o PE e a Vida', (await recursos()) === '5,5,3')

  // ---------- Fica guardado ----------
  await p.waitForTimeout(700)
  await p.reload()
  await botao('Usar o bônus de Exercício').first().waitFor()
  confere('os bônus continuam depois de recarregar', /2\/2/.test(await guardados.first().textContent()))

  // ---------- Determinação ----------
  await p.getByLabel('Usar Determinação (PD)').check()
  await botao('Interlúdio').click()
  await janela.getByRole('checkbox', { name: /^Dormir/ }).check()
  confere('com Determinação, dormir só mexe na Vida', (await janela.locator('.resultado dt').allTextContents()).join() === 'Vida')
  await foto('determinacao')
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
