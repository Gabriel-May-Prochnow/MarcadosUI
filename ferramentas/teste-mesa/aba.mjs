// A mesa abre numa aba só dela, a campanha continua aberta, e sair fecha a aba. No computador e no celular.
import { abrirJogador, entrarNaConta, gravar, ler, playwright, SITE, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []
const confere = (oque, certo) => {
  if (!certo) throw new Error(oque)
  console.log(`ok     ${oque}`)
}

async function testar(aparelho, opcoes) {
  const contexto = await navegador.newContext(opcoes)
  const p = await contexto.newPage()
  vigiar(p, aparelho, erros)
  const n = Math.random().toString(36).slice(2, 10)
  const uid = await entrarNaConta(p, `aba-${n}@teste.com`, 'Mestre')
  const campanha = `campanha${n}`
  await gravar(`campanhas/${campanha}`, { name: 'Teste', gmUid: uid, gmName: 'Mestre', members: [], createdAt: new Date().toISOString() })
  await gravar(`mestres/${uid}`, { campanhas: [campanha], alterada: campanha })
  await p.goto(`${SITE}/#/campanha/${campanha}`)
  const abrir = p.getByRole('button', { name: 'Abrir a mesa' })
  const [mesa] = await Promise.all([contexto.waitForEvent('page'), abrir.click()])
  vigiar(mesa, `${aparelho}, mesa`, erros)
  await mesa.waitForFunction(() => window.mesaTeste?.mestre && document.querySelector('.barra.direita'))
  confere(`${aparelho}: mesa criada em outra aba, campanha continua aberta`, p.url().endsWith(`#/campanha/${campanha}`) && (await abrir.isVisible()))
  const codigo = new URL(mesa.url()).hash.split('/').pop()

  await mesa.evaluate(() => (window.marca = 'a mesma'))
  await abrir.click()
  await abrir.isEnabled()
  await p.waitForTimeout(1500)
  confere(`${aparelho}: clicar de novo volta para a mesma aba, sem recarregar`, contexto.pages().length === 2 && (await mesa.evaluate(() => window.marca)) === 'a mesma')

  const ana = await abrirJogador(navegador, codigo, 'Ana', { erros })
  // Recarregar a mesa não perde a ligação com a página da campanha; a mudança feita logo antes de sair fica.
  await mesa.reload()
  await mesa.waitForFunction(() => window.mesaTeste?.mestre && window.mesaTeste.pessoas.length === 1, null, { timeout: 25_000 })
  await mesa.evaluate(() => window.mesaTeste.adicionarToken({ nome: 'Vulto' }, 200, 200))
  await Promise.all([mesa.waitForEvent('close'), mesa.getByRole('link', { name: 'Sair da mesa' }).click()])
  confere(`${aparelho}: sair fecha a aba da mesa`, contexto.pages().length === 1)
  await ana.pagina.waitForFunction(() => window.mesaTeste.situacao === 'aguardando', null, { timeout: 5000 })
  confere(`${aparelho}: jogador avisado e mesa marcada como fechada`, 'nullValue' in (await ler(`mesas/${codigo}`)).aberta)

  const [outra] = await Promise.all([contexto.waitForEvent('page'), abrir.click()])
  await outra.waitForFunction(() => window.mesaTeste?.cena?.tokens.length === 1)
  confere(`${aparelho}: abre de novo com tudo gravado`, true)
  // Sem a página da campanha, sair leva para ela na própria aba.
  await p.close()
  await outra.getByRole('link', { name: 'Sair da mesa' }).click()
  await outra.waitForURL(`**/#/campanha/${campanha}`)
  confere(`${aparelho}: sem a outra página, sair leva para a campanha`, true)
  // Abas bloqueadas no navegador.
  await outra.evaluate(() => (window.open = () => null))
  await outra.getByRole('button', { name: 'Abrir a mesa' }).click()
  await outra.waitForURL(`**/#/mesa/${codigo}`)
  confere(`${aparelho}: com abas bloqueadas, abre na mesma página`, true)
}

try {
  await Promise.all([testar('computador', { viewport: { width: 1280, height: 800 } }), testar('celular', devices['Pixel 7'])])
  if (erros.length) throw new Error(erros.join('\n'))
} finally {
  await navegador.close()
}
