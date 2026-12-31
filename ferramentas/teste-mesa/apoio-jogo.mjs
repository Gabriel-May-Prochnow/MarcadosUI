// Uma mesa pronta para os roteiros de fora do combate: o mestre com um mapa e duas jogadoras com conta e ficha
// (a Bia no celular). O bônus alto nas perícias deixa o resultado certo.
import { readFileSync } from 'node:fs'
import { abrirMestre, entrarNaConta, esperar, gravar, mapaDeTeste, playwright, SITE, vigiar } from './apoio.mjs'

export async function prepararJogo({ pericias = [], /** Muda a ficha antes de gravar. */ mudar = () => {} } = {}) {
  const pasta = process.argv[2]
  const pw = playwright()
  const navegador = await pw.chromium.launch()
  const erros = []
  const falhas = []
  const conferir = (certo, oque) => {
    if (!certo) falhas.push(oque)
    console.log(certo ? '  ok' : '  FALHOU', oque)
  }
  const m = await abrirMestre(navegador, { erros, opcoes: pasta ? { deviceScaleFactor: 2 } : {} })
  const P = m.pagina
  const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
  const agora = () => new Date().toISOString()

  async function jogadora(nome, personagem, bonus, opcoes) {
    const contexto = await navegador.newContext(opcoes)
    await contexto.addInitScript(() => localStorage.setItem('ficha-op:dados3d', '{"ligado":false}'))
    const p = await contexto.newPage()
    vigiar(p, nome, erros)
    const uid = await entrarNaConta(p, `${nome.toLowerCase()}-${m.campanha}@teste.com`, nome)
    const id = `${nome}-${m.campanha}`
    const agente = structuredClone(base)
    agente.id = id
    agente.info.name = personagem
    // O bônus deixa o resultado certo (menos no 20 natural).
    for (const c of ['percepcao', 'investigacao', 'intuicao', ...pericias]) agente.skills[c] = { ...agente.skills[c], other: bonus }
    mudar(agente, nome)
    await gravar(`agentes/${id}`, { json: JSON.stringify(agente), name: personagem, ownerName: nome, updatedAt: agora(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
    p.setDefaultTimeout(8000)
    return { p, uid, id, nome }
  }
  const bia = await jogadora('Bia', 'Roberto', 60, { ...pw.devices['Pixel 7'] })
  const lia = await jogadora('Lia', 'Celeste', 60, { viewport: { width: 1280, height: 800 } })
  await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [bia.uid, lia.uid], createdAt: agora() })
  for (const j of [bia, lia]) {
    await j.p.goto(`${SITE}/#/mesa/${m.codigo}`)
    await j.p.getByLabel('Seu nome na mesa').fill(j.nome)
    await j.p.getByRole('button', { name: 'Entrar na mesa' }).click()
    await j.p.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })
  }
  P.setDefaultTimeout(8000)
  const [B, L] = [bia.p, lia.p]
  const regiao = (p, name) => p.getByRole('region', { name, exact: true })
  const botao = (onde, name) => onde.getByRole('button', { name })
  const foto = async (p, nome) => pasta && (await p.waitForTimeout(400), await p.screenshot({ path: `${pasta}/${nome}.png` }))
  async function parte(nome, fazer) {
    if (process.env.SO && !new RegExp(process.env.SO, 'i').test(nome)) return
    console.log(nome)
    try {
      await fazer()
    } catch (e) {
      for (const [p, n] of [[P, 'mestre'], [B, 'bia'], [L, 'lia']]) await foto(p, `falha-${n}`)
      conferir(false, `${nome}: ${e.message.split('\n').slice(0, 5).join(' ')}`)
    }
  }
  const cabe = async (p, alvo, oque) => {
    const [c, t] = [await alvo.boundingBox(), p.viewportSize()]
    conferir(c.x >= 0 && c.x + c.width <= t.width + 1 && c.y + c.height <= t.height + 1 && !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), oque)
  }
  await P.keyboard.press('m')
  await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
  await esperar(P, 'o mapa chegou', () => window.mesaTeste.cena.mapa)
  await P.keyboard.press('Escape')
  await esperar(P, 'as fichas chegaram', () => window.mesaTeste.fichas.length === 2)
  async function acabar() {
    conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
    await navegador.close()
    console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
    process.exit(falhas.length ? 1 : 0)
  }
  return { P, B, L, m, bia, lia, agora, regiao, botao, foto, parte, cabe, conferir, acabar }
}
