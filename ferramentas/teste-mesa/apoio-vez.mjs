// Mesa com o mestre e a Bia, no celular, com conta e a ficha do Roberto na campanha: Roberto na casa (6, 6), é a
// vez dele, e o Capanga ao lado. Para os roteiros da vez do jogador. Com emuladores.
import { readFileSync } from 'node:fs'
import { abrirMestre, entrarNaConta, esperar, gravar, mapaDeTeste, playwright, SITE, vigiar } from './apoio.mjs'

/** `ficha`: o que muda no agente de exemplo. `capanga`: o que muda no token do inimigo. */
export async function testarVez({ ficha: dados = {}, capanga = {} }, roteiro) {
  const pasta = process.argv[2]
  const pw = playwright()
  const navegador = await pw.chromium.launch()
  const erros = []
  const falhas = []
  const conferir = (certo, oque) => {
    if (!certo) falhas.push(oque)
    console.log(certo ? '  ok' : '  FALHOU', oque)
  }
  const m = await abrirMestre(navegador, { erros })
  const P = m.pagina
  const contexto = await navegador.newContext({ ...pw.devices['Pixel 7'] })
  await contexto.addInitScript(() => localStorage.setItem('ficha-op:dados3d', '{"ligado":false}'))
  const B = await contexto.newPage()
  vigiar(B, 'Bia', erros)
  const uid = await entrarNaConta(B, `bia-${m.campanha}@teste.com`, 'Bia')
  const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
  const ficha = `ficha-${m.campanha}`
  const agente = { ...base, id: ficha, ...dados, info: { ...base.info, name: 'Roberto' } }
  await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [uid], createdAt: new Date().toISOString() })
  await gravar(`agentes/${ficha}`, { json: JSON.stringify(agente), name: 'Roberto', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  await B.goto(`${SITE}/#/mesa/${m.codigo}`)
  await B.getByLabel('Seu nome na mesa').fill('Bia')
  await B.getByRole('button', { name: 'Entrar na mesa' }).click()
  await B.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })
  for (const p of [P, B]) p.setDefaultTimeout(8000)
  const barra = B.getByRole('region', { name: 'Sua vez' })
  try {
    await P.keyboard.press('m')
    await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
    await esperar(P, 'o mapa chegou', () => window.mesaTeste.cena.mapa)
    await P.keyboard.press('Escape')
    await esperar(P, 'a ficha chegou ao mestre', () => window.mesaTeste.fichas.length === 1)
    await P.evaluate(async (capanga) => {
      const s = window.mesaTeste
      const em = (c, l) => [35 + 70 * c, 35 + 70 * l]
      s.alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0 }))
      await s.adicionarFicha(s.fichas[0], ...em(6, 6))
      await s.adicionarToken({ nome: 'Capanga' }, ...em(7, 6))
      s.alterar((c) => {
        const ficha = c.tokens.find((t) => t.fichaId)
        const inimigo = c.tokens.find((t) => t.nome === 'Capanga')
        Object.assign(inimigo, { pv: { atual: 30, max: 30 }, ...capanga })
        c.iniciativa = { rodada: 1, vez: ficha.id, ordem: [ficha, inimigo].map((t, i) => ({ id: t.id, valor: 20 - i })) }
      })
    }, capanga)
    await barra.waitFor()
    await esperar(B, 'os tokens chegaram', () => window.mesaTeste.cena.tokens.length === 2)
    await roteiro({
      P,
      B,
      barra,
      conferir,
      esperar,
      token: (nome) => P.evaluate((nome) => { const t = window.mesaTeste.cena.tokens.find((t) => (nome ? t.nome === nome : t.fichaId)); return JSON.parse(JSON.stringify(t)) }, nome),
      foto: async (p, nome) => pasta && (await p.waitForTimeout(300), await p.screenshot({ path: `${pasta}/${nome}.png` })),
      mirar: async (nome) => {
        const ponto = await B.evaluate((nome) => {
          const t = window.mesaTeste.cena.tokens.find((t) => t.nome === nome)
          const m = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
          return [t.x * m.a + m.e, t.y * m.d + m.f]
        }, nome)
        await B.touchscreen.tap(...ponto)
        await barra.getByText(`Alvo: ${nome}`).waitFor()
      },
    })
  } catch (e) {
    for (const [p, n] of [[P, 'mestre'], [B, 'bia']]) if (pasta) await p.screenshot({ path: `${pasta}/falha-${n}.png` })
    conferir(false, e.message.split('\n').slice(0, 5).join(' '))
  }
  conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
  await navegador.close()
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
  process.exit(falhas.length ? 1 : 0)
}
