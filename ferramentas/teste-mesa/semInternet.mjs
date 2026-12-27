// A internet do mestre (ou do jogador) cai no meio do jogo. Precisa do site montado, porque é ele que
// guarda os arquivos no aparelho:
//   npx vite build --mode emulador --outDir <pasta>; npx vite preview --outDir <pasta> --port 4173
//   SITE=http://localhost:4173 node ferramentas/teste-mesa/semInternet.mjs [pasta para as fotos]
// O navegador de teste corta a conta e o site, mas não a ligação direta: é como os dois na mesma rede.
import { readFileSync } from 'node:fs'
import { abrirJogador, abrirMestre, esperar, gravar, ler, mapaDeTeste, playwright, SITE, vigiar } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) throw new Error(oque)
}
const foto = async (nome, p) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const FRASE = 'C.R.A.P : parece que a sua internet é horrível, melhore.'
const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes

/** Sem internet o navegador reclama no console: aqui só contam os erros da própria página. */
const semRuido = (erros) => erros.filter((e) => !/offline|ERR_INTERNET|Failed to fetch|Sem conexão|unavailable|network-request-failed|WebChannelConnection|Could not reach Cloud Firestore/i.test(e))

/** Mestre com mapa, um token solto e o da ficha do Roberto; o site já guardado no aparelho. */
async function montar(erros) {
  const m = await abrirMestre(navegador, { erros, opcoes: { deviceScaleFactor: process.argv[2] ? 2 : 1 } })
  const id = `ficha-${m.campanha}`
  const agente = { ...base, id, info: { ...base.info, name: 'Roberto' }, campaignId: m.campanha, ownerId: 'dono' }
  agente.resources = { ...agente.resources, pv: { ...agente.resources.pv, current: 20 }, san: { ...agente.resources.san, current: 12 } }
  const naConta = (a, updatedAt = new Date().toISOString()) =>
    gravar(`agentes/${id}`, { json: JSON.stringify({ ...a, updatedAt }), name: 'Roberto', ownerName: 'Bia', updatedAt, version: 1, ownerId: 'dono', campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  await naConta(agente)
  const p = m.pagina
  await p.keyboard.press('m')
  await p.locator('input[type=file][accept*=image]').first().setInputFiles(await mapaDeTeste(p))
  await esperar(p, 'mapa', () => window.mesaTeste.cena.mapa)
  await esperar(p, 'ficha na mesa', () => window.mesaTeste.fichas.length === 1)
  await p.evaluate(async (id) => {
    const s = window.mesaTeste
    await s.adicionarToken({ nome: 'Monstro' }, 300, 300)
    s.alterar((c) => c.tokens.push({ ...JSON.parse(JSON.stringify(c.tokens[0])), id: 'roberto', nome: 'Roberto', fichaId: id, x: 500, pv: { atual: 20, max: 30 } }))
  }, id)
  await esperar(p, 'site guardado', async () => (await navigator.serviceWorker.getRegistration())?.active && (await caches.keys()).length > 0)
  return { ...m, id, agente, naConta }
}
const fichaNaConta = async (id) => JSON.parse((await ler(`agentes/${id}`)).json.stringValue)
const pvDoToken = (p) => p.evaluate(() => window.mesaTeste.cena.tokens.find((t) => t.id === 'roberto')?.pv.atual)
const naMesa = () => window.mesaTeste?.mestre && document.querySelector('.barra.direita')
const aviso = (p) => p.getByText(FRASE, { exact: true })

const casos = {
  'cai, continua, recarrega, volta: nada se perde': async (erros) => {
    const { contexto, pagina: p, codigo, id, agente, naConta } = await montar(erros)
    const ana = await abrirJogador(navegador, codigo, 'Ana', { erros })
    await esperar(ana.pagina, 'Ana vê os tokens', () => window.mesaTeste.cena.tokens.length === 2)
    const sessao = (await ler(`mesas/${codigo}`)).aberta.stringValue

    await contexto.setOffline(true)
    await aviso(p).waitFor()
    await foto('mestre-sem-internet', p)
    // Quem está na mesma rede continua recebendo tudo.
    await p.evaluate(() => window.mesaTeste.passo(window.mesaTeste.cena.tokens[0].id, 1, 0))
    const x = await p.evaluate(() => window.mesaTeste.cena.tokens[0].x)
    await esperar(ana.pagina, 'Ana vê o token andar', (x) => window.mesaTeste.cena.tokens[0].x === x, x)
    conferir((await p.evaluate(() => window.mesaTeste.pessoas.join())) === 'Ana', 'Ana continua na mesa')
    await p.getByRole('button', { name: 'Continuar jogando' }).click()
    await p.getByRole('button', { name: 'Sem internet' }).waitFor()

    await p.evaluate(async () => {
      const s = window.mesaTeste
      await s.mudarPv('roberto', 7)
      await s.mudarCondicao(['roberto'], 'sangrando', true)
      await s.somarRecurso(['roberto'], 'pe', -1)
      await s.adicionarToken({ nome: 'Reforço' }, 700, 500)
    })
    await p.waitForTimeout(700)
    await p.reload()
    await esperar(p, 'a mesa abre de novo sem internet', naMesa, null, 15_000)
    await aviso(p).waitFor()
    await esperar(p, 'mapa na tela', () => Object.keys(window.mesaTeste.imagens).length)
    conferir((await p.evaluate(() => window.mesaTeste.cena.tokens.map((t) => t.nome).join())) === 'Monstro,Roberto,Reforço', 'os tokens ficaram')
    conferir((await pvDoToken(p)) === 7, `PV depois de recarregar: ${await pvDoToken(p)}`)

    // A ficha ao lado do mapa também abre, e o que muda nela aparece no token.
    await p.evaluate(() => window.mesaTeste.mudarPv('roberto', 6))
    await p.locator('[data-token]').filter({ hasText: 'Roberto' }).or(p.locator('[data-token][aria-label^="Roberto"]')).first().click()
    await p.getByRole('button', { name: /ficha/i }).first().click()
    const lado = p.getByRole('complementary', { name: 'Ficha' })
    await lado.getByText('Roberto').waitFor()
    await foto('ficha-sem-internet', p)
    const campo = lado.getByRole('spinbutton', { name: /PV|vida/i }).first()
    await campo.fill('5')
    await campo.blur()
    await esperar(p, 'token com o PV da ficha', () => window.mesaTeste.cena.tokens.find((t) => t.id === 'roberto').pv.atual === 5)
    await p.waitForTimeout(500)

    // Enquanto isso, o jogador gastou SAN na ficha dele.
    await naConta({ ...agente, resources: { ...agente.resources, san: { ...agente.resources.san, current: 3 } } })
    conferir((await fichaNaConta(id)).resources.pv.current === 20, 'nada foi para a conta ainda')
    await contexto.setOffline(false)
    await aviso(p).waitFor({ state: 'detached' })
    await p.getByText('A internet voltou').waitFor({ timeout: 20_000 })
    const f = await fichaNaConta(id)
    conferir(f.resources.pv.current === 5, `PV na conta: ${f.resources.pv.current}`)
    conferir(f.resources.san.current === 3, `SAN do jogador: ${f.resources.san.current}`)
    conferir(f.resources.pe.current === agente.resources.pe.current - 1, `PE na conta: ${f.resources.pe.current}`)
    conferir(f.conditions.active.includes('sangrando'), 'condição na conta')
    conferir((await ler(`mesas/${codigo}`)).aberta.stringValue !== sessao, 'mesa aberta de novo para os jogadores')
    await esperar(ana.pagina, 'Ana de volta, com o token novo', () => window.mesaTeste.situacao === 'conectado' && window.mesaTeste.cena.tokens.length === 3, null, 30_000)
    await p.evaluate(() => window.mesaTeste.mudarPv('roberto', 11))
    await p.waitForTimeout(1500)
    conferir((await fichaNaConta(id)).resources.pv.current === 11, 'depois da volta, grava direto na conta')
  },

  'queda curta: quem continuou ligado não reconecta': async (erros) => {
    const { contexto, pagina: p, codigo } = await montar(erros)
    const ana = await abrirJogador(navegador, codigo, 'Ana', { erros })
    await ana.pagina.evaluate(() => (window.ligacaoAntes = window.mesaTeste.ligacao))
    await contexto.setOffline(true)
    await aviso(p).waitFor()
    await contexto.setOffline(false)
    await esperar(ana.pagina, 'sessão nova', () => window.mesaTeste.sessao.includes('.'), null, 20_000)
    await ana.pagina.waitForTimeout(500)
    conferir(await ana.pagina.evaluate(() => window.mesaTeste.ligacao === window.ligacaoAntes && window.mesaTeste.situacao === 'conectado'), 'a mesma ligação')
    const bia = await abrirJogador(navegador, codigo, 'Bia', { erros })
    await bia.contexto.close()
    conferir(!(await p.evaluate(() => window.mesaTeste.substituida)), 'o mestre continua dono da mesa')
  },

  'abre o site do zero, sem internet, pela campanha': async (erros) => {
    const { contexto, pagina, campanha } = await montar(erros)
    await pagina.waitForTimeout(600)
    await pagina.close()
    await contexto.setOffline(true)
    const p = await contexto.newPage()
    vigiar(p, 'mestre de novo', erros)
    await p.goto(SITE)
    await p.getByRole('link', { name: 'Campanhas' }).click()
    await p.locator(`a[href="#/campanha/${campanha}"]`).click()
    await aviso(p).waitFor()
    await foto('campanha-sem-internet', p)
    const nova = contexto.waitForEvent('page')
    await p.getByRole('button', { name: 'Abrir a mesa' }).click()
    const mesa = await nova
    await esperar(mesa, 'mesa aberta', naMesa, null, 15_000)
    conferir((await mesa.evaluate(() => window.mesaTeste.cena.tokens.length)) === 2, 'os tokens estão lá')
    await contexto.setOffline(false)
    await esperar(p, 'a campanha abre sozinha', () => document.body.innerText.includes('Escudo do Mestre'), null, 20_000)
    await esperar(mesa, 'a mesa não recarregou nem fechou', naMesa)
  },

  'Wi-Fi ligado, internet morta': async (erros) => {
    const { contexto, pagina: p } = await montar(erros)
    await contexto.route('**', (r) => r.abort())
    await aviso(p).waitFor({ timeout: 45_000 })
    await p.evaluate(() => window.mesaTeste.mudarPv('roberto', 4))
    conferir((await pvDoToken(p)) === 4, 'PV mudou')
    await contexto.unroute('**')
    await aviso(p).waitFor({ state: 'detached', timeout: 20_000 })
    await p.getByText('A internet voltou').waitFor({ timeout: 30_000 })
  },

  'a internet do jogador cai': async (erros) => {
    const { codigo } = await montar(erros)
    const ana = await abrirJogador(navegador, codigo, 'Ana', { erros, opcoes: { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 } })
    await ana.contexto.setOffline(true)
    await aviso(ana.pagina).waitFor()
    await foto('jogador-sem-internet', ana.pagina)
    await ana.pagina.reload()
    await aviso(ana.pagina).waitFor()
    await foto('jogador-abrindo-sem-internet', ana.pagina)
    await ana.contexto.setOffline(false)
    await ana.pagina.getByLabel('Seu nome na mesa').waitFor({ timeout: 15_000 })
  },
}

await Promise.all(
  Object.entries(casos)
    .filter(([nome]) => nome.includes(process.env.CASO ?? ''))
    .map(async ([nome, fazer]) => {
      const erros = []
      try {
        await fazer(erros)
        const meus = semRuido(erros)
        conferir(!meus.length, `erros no console:\n${meus.join('\n')}`)
        console.log(`ok     ${nome}`)
      } catch (e) {
        falhas.push(nome)
        console.log(`FALHOU ${nome}: ${e.message.slice(0, 500)}`)
      }
    }),
)
await navegador.close()
process.exit(falhas.length ? 1 : 0)
