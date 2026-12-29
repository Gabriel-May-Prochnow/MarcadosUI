// Quem tenta passar por outra pessoa na mesa, nome repetido, tirar alguém, foto de fora na ficha, e tirar
// um jogador ou apagar a campanha. Com os emuladores e `npm run dev:emulador` (o teste troca o código da
// página do intruso, o que só dá no site de desenvolvimento).
import { createServer } from 'node:http'
import { abrirJogador, abrirMestre, entrarNaConta, esperar, gravar, ler, playwright, SITE } from './apoio.mjs'

const conferir = (certo, oque) => {
  if (!certo) throw new Error(oque)
  console.log(`ok: ${oque}`)
}
const visitas = []
const deFora = createServer((q, r) => (visitas.push(q.url), r.end())).listen(0)
const navegador = await playwright().chromium.launch()
let saida = 0
try {
  const erros = []
  const m = await abrirMestre(navegador, { erros })
  const P = m.pagina
  const cB = await navegador.newContext()
  await cB.addInitScript(() => localStorage.setItem('ficha-op:dados3d', '{"ligado":false}'))
  const B = await cB.newPage()
  const uid = await entrarNaConta(B, `bia-${m.campanha}@teste.com`, 'Bia')
  await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [uid], createdAt: new Date().toISOString() })
  await gravar(`campanhas/${m.campanha}/membros/${uid}`, { name: 'Bia', convite: 'convite-antigo-0123456789', joinedAt: new Date().toISOString() })
  await gravar(`campanhas/${m.campanha}/privado/convite`, { codigo: 'convite-antigo-0123456789' })
  const id = `ficha-${m.campanha}`
  const photoUrl = `http://127.0.0.1:${deFora.address().port}/rastreador.png`
  await gravar(`agentes/${id}`, { json: JSON.stringify({ id, info: { name: 'Roberto', photoUrl }, resources: { pv: { current: 15 } } }), name: 'Roberto', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  const pv = async () => JSON.parse((await ler(`agentes/${id}`)).json.stringValue).resources.pv.current
  await esperar(P, 'a ficha chegou ao mestre', () => window.mesaTeste.fichas.length === 1)
  await P.evaluate(() => window.mesaTeste.adicionarFicha(window.mesaTeste.fichas[0], 300, 200))

  /** Uma página sem conta com o código trocado, como faria quem quer enganar a mesa. */
  async function intruso(arquivo, de, para) {
    const c = await navegador.newContext()
    const g = await c.newPage()
    let trocou = false
    await g.route(`**/${arquivo}*`, async (r) => {
      const resposta = await r.fetch()
      const texto = await resposta.text()
      trocou ||= texto.includes(de)
      await r.fulfill({ response: resposta, body: texto.replace(de, para) })
    })
    await g.goto(`${SITE}/#/mesa/${m.codigo}`)
    await g.getByLabel('Seu nome na mesa').fill('Fantasma')
    await g.getByRole('button', { name: 'Entrar na mesa' }).click()
    await g.waitForTimeout(2500)
    conferir(trocou, `o teste trocou o código em ${arquivo}`)
    return { c, g }
  }
  const a = await intruso('sinal.ts', 'uid ? { uid } : {}', `{ uid: ${JSON.stringify(uid)} }`)
  conferir((await a.g.evaluate(() => window.mesaTeste.situacao)) !== 'conectado', 'o banco recusa quem pede entrada com a conta de outra pessoa')
  await a.c.close()
  const b = await intruso('sala.svelte.ts', 'nome: this.nome, janela', `uid: ${JSON.stringify(uid)}, nome: this.nome, janela`)
  await esperar(b.g, 'o intruso entrou só como visitante', () => window.mesaTeste.situacao === 'conectado')
  conferir((await b.g.evaluate(() => window.mesaTeste.pvs.length)) === 0, 'dizer que é outra conta não dá os PV dela')
  await b.g.evaluate(() => window.mesaTeste.ligacao.enviar({ t: 'pv', id: window.mesaTeste.cena.tokens[0].id, atual: 1 }))
  await b.g.waitForTimeout(800)
  conferir((await pv()) === 15, 'nem deixa mudar a ficha')
  await b.c.close()

  await B.goto(`${SITE}/#/mesa/${m.codigo}`)
  await B.getByLabel('Seu nome na mesa').fill('Bia')
  await B.getByRole('button', { name: 'Entrar na mesa' }).click()
  await esperar(B, 'a dona controla os PV', () => window.mesaTeste?.pvs?.length === 1, null, 30_000)
  await B.evaluate(() => window.mesaTeste.ligacao.enviar({ t: 'pv', id: window.mesaTeste.pvs[0], atual: 12 }))
  await B.waitForTimeout(1000)
  conferir((await pv()) === 12, 'a dona da ficha, com a conta, continua mudando os PV')

  const c = await abrirJogador(navegador, m.codigo, 'Bia')
  await P.getByText('Há duas pessoas com o nome Bia').waitFor({ timeout: 16_000 })
  conferir(true, 'o mestre é avisado do nome repetido')
  await c.contexto.close()
  const d = await abrirJogador(navegador, m.codigo, 'Curioso')
  await P.getByRole('button', { name: /Quem está na mesa|na mesa/ }).first().click()
  await P.getByRole('button', { name: 'Tirar Curioso da mesa' }).click()
  await P.getByRole('button', { name: 'Tirar da mesa', exact: true }).click()
  await d.pagina.getByText('O mestre tirou você da mesa').waitFor()
  await d.pagina.waitForTimeout(2500)
  conferir(!(await P.evaluate(() => window.mesaTeste.pessoas.includes('Curioso'))), 'quem foi tirado sai e não volta sozinho')

  await P.goto(`${SITE}/#/campanha/${m.campanha}`)
  await P.getByRole('button', { name: 'Tirar da campanha' }).waitFor()
  await P.waitForTimeout(1500)
  conferir(!visitas.length, 'abrir o Escudo não busca a foto em outro site')
  await esperar(P, 'mesa fechada', () => true)
  await P.getByRole('button', { name: 'Tirar da campanha' }).click()
  await P.getByRole('dialog').getByRole('button', { name: 'Tirar da campanha' }).click()
  await P.getByText('Bia saiu da campanha').waitFor()
  conferir('nullValue' in (await ler(`agentes/${id}`)).campaignId, 'a ficha sai junto com o jogador')
  conferir((await ler(`campanhas/${m.campanha}/privado/convite`)).codigo.stringValue !== 'convite-antigo-0123456789', 'o convite antigo deixa de valer')
  conferir(await ler(`mesas/${m.codigo}`).then(() => false, () => true), 'o link antigo da mesa deixa de valer')

  // Uma ficha ligada à campanha na hora de apagar.
  await gravar(`agentes/${id}`, { json: JSON.stringify({ id, info: { name: 'Roberto' } }), name: 'Roberto', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  await P.getByRole('button', { name: 'Apagar campanha' }).click()
  await P.getByRole('dialog').getByRole('button', { name: 'Apagar campanha' }).click()
  await P.waitForURL(/#\/campanhas$/)
  conferir('nullValue' in (await ler(`agentes/${id}`)).campaignId, 'apagar a campanha desliga as fichas')
  conferir((await ler(`campanhasApagadas/${m.campanha}`)).gmUid.stringValue === m.uid, 'o id dela não pode ser usado de novo')
  const serios = erros.filter((e) => !/duas pessoas|mesmos tokens/.test(e))
  conferir(!serios.length, `sem erros na página do mestre ${serios.join(' | ')}`)
} catch (e) {
  console.error('FALHOU:', e.message)
  saida = 1
}
await navegador.close()
deFora.close()
process.exit(saida)
