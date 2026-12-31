// O que muda a ficha de um aliado pela mesa: Vida, condições, um treino, um poder ou um ritual emprestado, e
// Dissipar Ritual, em que o mestre escolhe o que acaba.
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
const ritual = (name, circle) => ({ id: name, name, circle, element: 'Medo' })
const fichas = [
  ['bia', 'Roberto', uid, { abilities: ['A Sanidade Está Lá Fora', 'Reanimação', 'Dead Man Switch', 'Reprogramação Mental', 'Sincronia Paranormal'].map(poder), rituals: { list: [ritual('Transfusão Vital', 2), ritual('Canalizar o Medo', 4), ritual('Dissipar Ritual', 3), ritual('Definhar', 1)] }, skills: { ...base.skills, medicina: { ...base.skills.medicina, training: 10 } }, resources: { ...base.resources, pv: { current: 40 }, pe: { current: 60 } } }],
  ['ana', 'Ana', m.uid, { abilities: [], rituals: { list: [] }, skills: { ...base.skills, medicina: { ...base.skills.medicina, training: 0 } }, conditions: { active: ['abalado', 'confuso', 'lento'] }, resources: { ...base.resources, pv: { current: 5, maxOverride: 50 } }, scene: { effects: ['ritual:odio-incontrolavel:0::'] }, hazards: [{ key: 'ritual:espirais-da-perdicao:0::15:', conditions: [] }] }],
  ['caio', 'Caio', m.uid, { abilities: [], conditions: { dying: true, active: ['inconsciente'], deathMarks: [true, true, true] }, resources: { ...base.resources, pv: { current: 0, maxOverride: null } } }],
]
for (const [id, name, ownerId, mais] of fichas) {
  const agente = { ...base, id: `${id}-${m.campanha}`, nex: 65, ...mais, info: { ...base.info, name } }
  await gravar(`agentes/${agente.id}`, { json: JSON.stringify(agente), name, ownerName: 'x', updatedAt: agora, version: 1, ownerId, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
}
await B.goto(`${SITE}/#/mesa/${m.codigo}`)
await B.getByLabel('Seu nome na mesa').fill('Bia')
await B.getByRole('button', { name: 'Entrar na mesa' }).click()
await B.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })
await esperar(P, 'as fichas chegaram ao mestre', () => window.mesaTeste.fichas.length === 3)
await P.evaluate(async () => {
  const s = window.mesaTeste
  s.alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0, metros: 1.5 }))
  const onde = { Roberto: 5, Ana: 6, Caio: 4 }
  for (const f of s.fichas) await s.adicionarFicha(f, 35 + 70 * onde[f.nome], 350)
})
await esperar(B, 'os tokens chegaram', () => window.mesaTeste.cena.tokens.length === 3)

const lerFicha = async (id) => JSON.parse((await ler(`agentes/${id}-${m.campanha}`)).json.stringValue)
/** Espera a ficha gravada na conta ficar como se quer. */
const ate = async (id, le, valor, oque) => {
  let agora
  for (let i = 0; i < 50; i++) {
    if ((agora = le(await lerFicha(id))) === valor) return conferir(true, oque)
    await B.waitForTimeout(150)
  }
  conferir(false, `${oque}: ficou ${agora}`)
}
const limpar = async (p) => { for (let n = await p.locator('.avisos .aviso').count(); n > 0; n--) await p.locator('.avisos .aviso').first().getByRole('button', { name: /Fechar/ }).click().catch(() => {}) }
const desfazer = (texto) => P.locator('.aviso', { hasText: texto }).getByRole('button', { name: 'Desfazer' }).last().click()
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
  const usar = async (nome, quem, botao) => {
    await limpar(B)
    await abrirCartao(lado, nome)
    const grupo = lado.getByRole('group', { name: nome, exact: true })
    await grupo.getByRole('radio', { name: quem }).check()
    await grupo.getByRole('button', { name: botao }).click()
  }
  console.log('Condições')
  await usar('A Sanidade Está Lá Fora', 'Ana', /Em alguém/)
  await ate('ana', (a) => a.conditions.active.join(), 'lento', 'saíram as de medo e mentais')
  await desfazer('A Sanidade')
  await ate('ana', (a) => [...a.conditions.active].sort().join(), 'abalado,confuso,lento', 'o mestre desfaz')

  console.log('Reanimação')
  await usar('Reanimação', 'Caio', /Reanimar/)
  await ate('caio', (a) => `${a.resources.pv.current} ${a.conditions.dying} ${a.conditions.deathMarks}`, '1 false false,false,false', 'Caio voltou, sem as marcas')

  console.log('Dead Man Switch')
  await limpar(B)
  await abrirCartao(lado, 'Dead Man Switch')
  const dms = lado.getByRole('group', { name: 'Dead Man Switch', exact: true })
  await dms.getByRole('radio', { name: 'Ana' }).check()
  await dms.getByLabel(/^Perícia para/).selectOption('medicina')
  await foto(B, 'aliados-1')
  await dms.getByRole('button', { name: /Dar o treino/ }).click()
  await ate('ana', (a) => String(a.scene.effects.includes('treino:medicina:10')), 'true', 'o treino foi para a Ana')

  console.log('Sincronia Paranormal')
  await usar('Sincronia Paranormal', 'Ana', /Dar \+1d20/)
  await ate('ana', (a) => String(a.scene.effects.includes('ajuda:sincronia')), 'true', 'os dados foram para a Ana')

  console.log('Reprogramação Mental')
  await usar('Reprogramação Mental', 'Ana', /Escolher o poder/)
  const janela = B.getByRole('dialog').last()
  await janela.getByRole('searchbox').fill('Sincronia Paranormal')
  await janela.getByRole('button', { name: /Escolher Sincronia Paranormal/i }).first().click()
  await ate('ana', (a) => a.abilities.map((h) => `${h.title} ${h.temporary}`).join(), 'Sincronia Paranormal rest', 'o poder entrou até o próximo interlúdio')

  console.log('Rituais')
  await limpar(B)
  await lado.getByRole('button', { name: 'Rituais', exact: true }).or(lado.getByRole('tab', { name: 'Rituais', exact: true })).first().click()
  await abrirCartao(lado, 'Transfusão Vital')
  await lado.getByLabel(/^Em quem vai/).selectOption({ label: 'Ana' })
  await lado.getByLabel('Vida que você passa').fill('30')
  await foto(B, 'aliados-2')
  await lado.getByRole('button', { name: 'Passar a Vida' }).click()
  await ate('ana', (a) => a.resources.pv.current, 35, 'a Ana recuperou 30')
  await ate('bia', (a) => a.resources.pv.current, 10, 'e saíram 30 de quem deu')
  await limpar(B)
  await abrirCartao(lado, 'Canalizar o Medo')
  await lado.getByLabel(/^Em quem vai/).selectOption({ label: 'Ana' })
  await lado.getByLabel('Ritual que você dá').selectOption({ label: 'Definhar' })
  await lado.getByRole('button', { name: 'Dar o ritual' }).click()
  await ate('ana', (a) => a.rituals.list.map((r) => `${r.name} ${r.temporary}`).join(), 'Definhar once', 'a Ana pode conjurar uma vez')

  console.log('Dissipar Ritual')
  await limpar(B)
  await limpar(P)
  await B.evaluate(() => { const antes = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (a) => (a instanceof Uint32Array ? a.fill(4e9 | 1) : antes(a)) })
  await abrirCartao(lado, 'Dissipar Ritual')
  await lado.getByRole('button', { name: 'Testar Ocultismo' }).click()
  const cartao = P.getByRole('group', { name: 'Dissipar Ritual' })
  await cartao.waitFor()
  conferir(await cartao.getByRole('checkbox', { name: /Espirais.*DT 15/ }).isChecked(), 'o que o teste venceu já vem marcado')
  conferir(!(await cartao.getByRole('checkbox', { name: /confira a DT/ }).isChecked()), 'sem DT, o mestre decide')
  conferir(!(await B.getByRole('group', { name: 'Dissipar Ritual', exact: true }).getByRole('checkbox').count()), 'o jogador não vê a lista')
  await cartao.getByRole('checkbox', { name: /confira a DT/ }).check()
  await foto(P, 'aliados-3')
  await cartao.getByRole('button', { name: 'Acabar com 2' }).click()
  await ate('ana', (a) => `${a.hazards.length} ${a.scene.effects.some((x) => x.startsWith('ritual:'))}`, '0 false', 'os dois rituais acabaram na ficha da Ana')
} catch (e) {
  if (pasta) for (const [p, n] of [[P, 'mestre'], [B, 'bia']]) await p.screenshot({ path: `${pasta}/falha-${n}.png` })
  conferir(false, e.message.split('\n').slice(0, 5).join(' '))
}
if (erros.length) console.log('Erros no navegador:', erros)
console.log(falhas.length || erros.length ? `Falhas: ${falhas.join('; ')}` : 'Tudo certo')
await navegador.close()
process.exit(falhas.length || erros.length ? 1 : 0)
