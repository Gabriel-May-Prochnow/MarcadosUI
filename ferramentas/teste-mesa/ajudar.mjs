// Habilidades que ajudam os aliados, da ficha ao lado do mapa: o Discurso soma na ficha dos outros, o Inspirar
// Confiança rola de novo o teste do aliado, quem está longe não aparece, e o mestre pode desfazer.
import { readFileSync } from 'node:fs'
import { abrirCartao, abrirMestre, entrarNaConta, esperar, gravar, ler, playwright, SITE, vigiar } from './apoio.mjs'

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
for (const p of [P, B]) p.setDefaultTimeout(8000)
const uid = await entrarNaConta(B, `bia-${m.campanha}@teste.com`, 'Bia')
const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
const agora = new Date().toISOString()
await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [uid], createdAt: agora })
const poder = (title) => ({ id: title, title })
const fichas = [
  ['bia', 'Roberto', uid, true, ['Discurso Motivador', 'Inspirar Confiança', 'Estrategista', 'Resgate']],
  ['ana', 'Ana', m.uid, true, []],
  ['caio', 'Caio', m.uid, true, []],
  ['duda', 'Duda', m.uid, false, []],
  ['longe', 'Longe', m.uid, true, []],
]
for (const [id, name, ownerId, gmCanEdit, poderes] of fichas) {
  const agente = { ...base, id: `${id}-${m.campanha}`, nex: 65, attributes: { ...base.attributes, INT: 3 }, info: { ...base.info, name }, abilities: poderes.map(poder), resources: { ...base.resources, pe: { current: 20 } }, ...(id === 'bia' ? { skills: { ...base.skills, medicina: { ...base.skills.medicina, training: 15 }, tatica: { ...base.skills.tatica, training: 15 } } } : {}), ...(id === 'bia' ? { rituals: { list: [{ id: 'odio', name: 'Ódio Incontrolável', element: 'Sangue', circle: 1, range: 'Toque', target: '1 pessoa', extraCost: { discente: 2, verdadeiro: 5 } }] } } : {}), ...(id === 'duda' ? {} : { conditions: { dying: id === 'caio', active: id === 'caio' ? ['inconsciente'] : [] } }), ...(id === 'caio' ? { resources: { ...base.resources, pv: { current: 0, maxOverride: null } } } : {}) }
  await gravar(`agentes/${agente.id}`, { json: JSON.stringify(agente), name, ownerName: 'x', updatedAt: agora, version: 1, ownerId, campaignId: m.campanha, private: false, gmCanEdit, anyoneCanEdit: false })
}
await B.goto(`${SITE}/#/mesa/${m.codigo}`)
await B.getByLabel('Seu nome na mesa').fill('Bia')
await B.getByRole('button', { name: 'Entrar na mesa' }).click()
await B.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })
await esperar(P, 'as fichas chegaram ao mestre', () => window.mesaTeste.fichas.length === 5)
await P.evaluate(async () => {
  const s = window.mesaTeste
  s.alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0, metros: 1.5 }))
  const onde = { Roberto: 5, Ana: 7, Caio: 6, Duda: 4, Longe: 30 }
  for (const f of s.fichas) await s.adicionarFicha(f, 35 + 70 * onde[f.nome], 350)
})
await esperar(B, 'os tokens chegaram', () => window.mesaTeste.cena.tokens.length === 5)

const efeitos = async (id) => (JSON.parse((await ler(`agentes/${id}-${m.campanha}`)).json.stringValue).scene?.effects ?? []).join()
const ate = async (id, valor) => {
  for (let i = 0; i < 40; i++) {
    if ((await efeitos(id)) === valor) return true
    await B.waitForTimeout(150)
  }
  return false
}
const foto = async (p, nome) => pasta && (await p.waitForTimeout(300), await p.screenshot({ path: `${pasta}/${nome}.png` }))
const lado = B.getByRole('complementary', { name: 'Ficha' })


const ponto = await B.evaluate(() => {
  const t = window.mesaTeste.cena.tokens.find((t) => t.nome === 'Roberto')
  const m = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
  return [t.x * m.a + m.e, t.y * m.d + m.f]
})
await B.touchscreen.tap(...ponto)
await B.getByRole('button', { name: 'Abrir a minha ficha' }).click()
await lado.getByRole('button', { name: /Poderes|Habilidades/ }).or(lado.getByRole('tab', { name: /Poderes|Habilidades/ })).first().click()

try {
  console.log('Discurso Motivador')
  await abrirCartao(lado, 'Discurso Motivador')
  const grupo = lado.getByRole('group', { name: 'Discurso Motivador', exact: true })
  conferir((await grupo.getByRole('checkbox').count()) === 3 && !(await grupo.getByText('Longe').count()), 'só quem está em alcance curto')
  await grupo.getByRole('checkbox', { name: 'Caio' }).uncheck()
  await foto(B, 'ajudar-1')
  await grupo.getByRole('button', { name: /\+2d20/ }).click()
  conferir(await ate('ana', 'ajuda:discurso,ajuda:discurso'), 'somou duas vezes na ficha da Ana')
  conferir((await efeitos('caio')) === '' && (await efeitos('duda')) === '' && (await efeitos('longe')) === '', 'não mudou quem ficou de fora nem a ficha que não deixa')
  await P.getByText('Para somar à mão: Duda.').waitFor()
  await foto(P, 'ajudar-2')
  await P.getByRole('button', { name: 'Desfazer' }).last().click()
  conferir(await ate('ana', ''), 'o mestre desfaz')

  console.log('Resgate')
  await abrirCartao(lado, 'Resgate')
  const resgate = lado.getByRole('group', { name: 'Resgate', exact: true })
  await resgate.getByRole('radio', { name: 'Caio' }).check()
  await resgate.getByRole('button', { name: /^Resgate/ }).click()
  conferir(await ate('caio', 'ajuda:resgate'), 'vale para um só')

  console.log('Estrategista')
  await abrirCartao(lado, 'Estrategista')
  const estrategista = lado.getByRole('group', { name: 'Estrategista', exact: true })
  conferir((await estrategista.getByRole('button').allTextContents()).join().includes('3 aliados'), 'o custo segue os marcados')
  await estrategista.getByRole('checkbox', { name: 'Ana' }).uncheck()
  await estrategista.getByRole('button', { name: /2 aliados, 2 PE/ }).click()
  await P.getByText(/Caio, Duda: uma ação de movimento|Duda, Caio: uma ação de movimento/).waitFor()

  console.log('Inspirar Confiança')
  await P.evaluate(() => { const s = window.mesaTeste; const f = s.fichas.find((f) => f.nome === 'Ana'); s.rolarFicha({ ficha: f.id, pericia: 'percepcao', dados: 1, bonus: 0, rotulo: 'Percepção', secreta: false }, () => {}) })
  for (let n = await B.locator('.avisos .aviso').count(); n > 0; n--) await B.locator('.avisos .aviso').first().getByRole('button', { name: /Fechar/ }).click().catch(() => {})
  await abrirCartao(lado, 'Inspirar Confiança')
  const inspirar = lado.getByRole('group', { name: 'Inspirar Confiança', exact: true })
  await inspirar.getByRole('radio', { name: 'Ana' }).check()
  await inspirar.getByRole('button', { name: /Usar/ }).click()
  await P.getByText('Percepção, de novo').first().waitFor()
  conferir(true, 'o teste do aliado foi rolado de novo')
  await foto(P, 'ajudar-3')

  console.log('Ritual num aliado')
  const limpar = async () => { for (let n = await B.locator('.avisos .aviso').count(); n > 0; n--) await B.locator('.avisos .aviso').first().getByRole('button', { name: /Fechar/ }).click().catch(() => {}) }
  await limpar()
  await lado.getByRole('button', { name: 'Rituais', exact: true }).or(lado.getByRole('tab', { name: 'Rituais', exact: true })).first().click()
  await abrirCartao(lado, 'Ódio Incontrolável')
  conferir(!(await lado.getByRole('checkbox', { name: 'Longe' }).count()), 'quem está longe não aparece')
  await lado.getByRole('checkbox', { name: 'Eu', exact: true }).uncheck()
  await lado.getByRole('checkbox', { name: 'Ana' }).check()
  await foto(B, 'ritual-1')
  await lado.getByRole('button', { name: /Usar Ódio Incontrolável, forma Normal/ }).click()
  const antesDoRitual = (await efeitos('ana')).split(',').filter((x) => x && !x.startsWith('ritual')).join()
  conferir(await ate('ana', [antesDoRitual, 'ritual:odio-incontrolavel:0::'].filter(Boolean).join()), 'entrou na ficha da Ana')
  await foto(P, 'ritual-2')
  await P.locator('.aviso', { hasText: 'Ódio Incontrolável' }).getByRole('button', { name: 'Desfazer' }).last().click()
  conferir(await ate('ana', antesDoRitual), 'o mestre desfaz')

  console.log('Primeiros socorros')
  await limpar()
  // Só os dados: os bytes são dos nomes dos documentos, que não podem repetir.
  await B.evaluate(() => { const antes = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (a) => (a instanceof Uint32Array ? a.fill(4e9 | 1) : antes(a)) })
  const partes = lado.getByRole('button', { name: 'Perícias', exact: true }).or(lado.getByRole('tab', { name: 'Perícias', exact: true }))
  await partes.first().click()
  await lado.getByRole('button', { name: /^Medicina/ }).click()
  await lado.getByRole('button', { name: /^Primeiros socorros/ }).click()
  const socorro = lado.getByRole('group', { name: 'Primeiros socorros', exact: true })
  conferir(!(await socorro.getByRole('radio', { name: 'Ana' }).count()), 'só quem está ao lado')
  await socorro.getByRole('radio', { name: 'Caio' }).check()
  await foto(B, 'socorro-1')
  await socorro.getByRole('button', { name: /Socorrer, DT 20/ }).click()
  await P.getByText('Caio saiu de Morrendo, com 1 de Vida.').waitFor()
  const caio = async () => { const a = JSON.parse((await ler(`agentes/caio-${m.campanha}`)).json.stringValue); return `${a.resources.pv.current} ${!!a.conditions.dying} ${a.conditions.active}` }
  const fica = async (valor) => { for (let i = 0; i < 40; i++) { if ((await caio()) === valor) return true; await B.waitForTimeout(150) } return console.log(await caio()), false }
  conferir(await fica('1 false '), 'Caio acordou na ficha dele')
  await foto(P, 'socorro-2')
  await P.locator('.aviso', { hasText: 'Primeiros socorros' }).getByRole('button', { name: 'Desfazer' }).last().click()
  conferir(await fica('0 true inconsciente'), 'o mestre desfaz')

  console.log('Plano de ação')
  await P.evaluate(() => { const s = window.mesaTeste; const id = (n) => s.cena.tokens.find((t) => t.nome === n).id; s.alterar((c) => (c.iniciativa = { rodada: 1, vez: id('Roberto'), ordem: [{ id: id('Longe'), valor: 20 }, { id: id('Roberto'), valor: 15 }, { id: id('Duda'), valor: 9 }, { id: id('Ana'), valor: 8 }] })) })
  await limpar()
  await lado.getByRole('button', { name: /^Tática/ }).click()
  await lado.getByRole('button', { name: /^Plano de ação/ }).click()
  const plano = lado.getByRole('group', { name: 'Plano de ação', exact: true })
  await plano.getByRole('radio', { name: 'Ana' }).check()
  await plano.getByRole('button', { name: /Orientar, DT 20/ }).click()
  await esperar(P, 'a Ana subiu na ordem', () => { const s = window.mesaTeste; return s.cena.iniciativa.ordem.map((o) => `${s.cena.tokens.find((t) => t.id === o.id).nome} ${o.valor}`).join() === 'Longe 20,Roberto 15,Ana 13,Duda 9' })
  conferir(true, 'a ordem mudou para todos')
} catch (e) {
  if (pasta) for (const [p, n] of [[P, 'mestre'], [B, 'bia']]) await p.screenshot({ path: `${pasta}/falha-${n}.png` })
  conferir(false, e.message.split('\n').slice(0, 5).join(' '))
}
if (erros.length) console.log('Erros no navegador:', erros)
console.log(falhas.length || erros.length ? `Falhas: ${falhas.join('; ')}` : 'Tudo certo')
await navegador.close()
process.exit(falhas.length || erros.length ? 1 : 0)
