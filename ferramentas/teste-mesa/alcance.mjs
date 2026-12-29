// O alcance dos ataques no mapa e o botão que tira todos os tokens: mestre no computador, uma jogadora
// só com o link e outra com a conta, no celular. Com uma pasta como argumento, guarda as telas.
import { readFileSync } from 'node:fs'
import { abrirCartao, abrirJogador, abrirMestre, entrarNaConta, esperar, gravar, ler, mapaDeTeste, playwright, SITE, vigiar } from './apoio.mjs'

const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const pasta = process.argv[2]
const foto = (p, nome) => pasta && p.screenshot({ path: `${pasta}/${nome}.png` })
const m = await abrirMestre(navegador, { erros, opcoes: { deviceScaleFactor: 2 } })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina
const contexto = await navegador.newContext({ ...pw.devices['Pixel 7'] })
const C = await contexto.newPage()
vigiar(C, 'celular', erros)
for (const p of [P, A, C]) p.setDefaultTimeout(8000)

const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const cena = (p = P) => p.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
const pausa = (ms = 300) => P.waitForTimeout(ms)
const token = (nome, p = P) => p.locator('[data-token]').and(p.getByLabel(nome, { exact: true }))
/** Quem está destacado no mapa. */
const destacados = (p = P) => p.evaluate(() => [...document.querySelectorAll('[data-token]:has(.aro)')].map((e) => e.getAttribute('aria-label')).sort().join())
const alcance = (nome, p = P) => p.getByRole('group', { name: 'Ver o alcance no mapa' }).getByRole('button', { name: new RegExp(`^${nome}`) })

// A ficha do Roberto, com um ataque de cada alcance; a dona dela joga no celular.
const uid = await entrarNaConta(C, `bia-${m.campanha}@teste.com`, 'Bia')
const lida = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8'))
const [base] = lida.agentes
const ataque = (id, name, range, skill) => ({ id, name, range, skill, damage: '1d2+4', itemId: null })
const id = `ficha-${m.campanha}`
const ficha = { ...base, id, info: { ...base.info, name: 'Roberto' }, attacks: [ataque('r', 'Revólver', 'Médio', 'pontaria'), ataque('f', 'Faca', '-', 'luta'), ataque('x', 'Estranha', '-', 'pontaria')] }
await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [uid], createdAt: new Date().toISOString() })
await gravar(`agentes/${id}`, { json: JSON.stringify(ficha), name: 'Roberto', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
await C.goto(`${SITE}/#/mesa/${m.codigo}`)
await C.getByLabel('Seu nome na mesa').fill('Bia')
await C.getByRole('button', { name: 'Entrar na mesa' }).click()
await C.waitForFunction(() => window.mesaTeste?.situacao === 'conectado', null, { timeout: 30_000 })

await P.keyboard.press('m')
await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P, 2100, 1050))
await esperar(P, 'mapa', () => window.mesaTeste.cena.mapa)
await P.keyboard.press('Escape')
await esperar(P, 'ficha na campanha', () => window.mesaTeste.fichas.length === 1)
// Quadrados de 70 px, em linha: o Roberto na coluna 1.
await P.evaluate(async () => {
  const s = window.mesaTeste
  const em = (c, l = 7) => [35 + 70 * c, 35 + 70 * l]
  s.alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0 }))
  await s.adicionarFicha(s.fichas[0], ...em(1))
  for (const [nome, c, l] of [['Vizinho', 2, 8], ['Capanga', 7], ['Longe', 8], ['Atirador', 13], ['Fora', 14], ['Vulto', 5, 5], ['Ana', 3, 3]]) await s.adicionarToken({ nome }, ...em(c, l))
  s.alterar((c) =>
    c.tokens.forEach((t) => {
      if (!t.fichaId) t.pv = { atual: 20, max: 20 }
      if (t.nome === 'Vulto') t.oculto = true
      if (t.nome === 'Ana') t.dono = 'Ana'
      if (t.nome === 'Capanga') t.acoes = [{ id: 'g', nome: 'Garra', teste: { dados: 1, bonus: 5 }, dano: '1d2+3', alcance: 'toque' }]
    }),
  )
})
await pausa(600)
await botao('Ver o mapa inteiro').click()

console.log('Ferramenta em uso')
await P.setViewportSize({ width: 360, height: 740 })
await botao('Ferramentas').click()
await botao('Iniciativa').click()
const canto = P.locator('.barra.esquerda .atual')
conferir((await canto.innerText()).trim() === 'Iniciativa', 'o canto mostra qual está em uso')
const [e, d] = [await P.locator('.barra.esquerda').boundingBox(), await P.locator('.barra.direita').boundingBox()]
conferir(e.x + e.width <= d.x && d.x + d.width <= 360, `cabe num celular estreito (${Math.round(d.x - e.x - e.width)} px livres)`)
await foto(P, 'ferramenta-celular')
await botao('Ferramentas').click()
await foto(P, 'ferramenta-menu')
await botao('Selecionar').click()
const [e2, d2] = [await P.locator('.barra.esquerda').boundingBox(), await P.locator('.barra.direita').boundingBox()]
conferir(e2.x + e2.width <= d2.x, `o nome mais comprido cabe (${Math.round(d2.x - e2.x - e2.width)} px livres)`)
await botao('Ferramentas').click()
await botao('Selecionar').click()
conferir(!(await canto.count()), 'sem ferramenta, volta o menu')
await P.setViewportSize({ width: 1280, height: 800 })

console.log('Botões do token')
await token('Roberto').click()
for (const [nome, quem] of [['Toque', 'Vizinho'], ['Curto', 'Ana,Capanga,Vizinho,Vulto'], ['Médio', 'Ana,Atirador,Capanga,Longe,Vizinho,Vulto'], ['Longo', 'Ana,Atirador,Capanga,Fora,Longe,Vizinho,Vulto']]) {
  await alcance(nome).click()
  conferir((await destacados()) === quem, `${nome}: ${quem} (${await destacados()})`)
}
await alcance('Curto').click()
await foto(P, 'alcance-curto')
conferir(!(await destacados(A)), 'só na tela de quem olha')
await alcance('Curto').click()
conferir(!(await destacados()) && !(await P.locator('.raio-alcance').count()), 'clicar de novo desliga')
await P.keyboard.press('Escape')

console.log('Ataque da ficha')
await token('Roberto').click()
await botao('Abrir a ficha ao lado').click()
const lado = P.locator('.ao-lado')
await lado.getByRole('tab', { name: 'Rituais' }).click()
await abrirCartao(lado, 'Ritual de exemplo')
await botao('Usar Ritual de exemplo, forma Discente: 3 PE e rolar 3d6+3', lado).click()
await P.locator('.avisos').getByText('−3 PE, ficou com 37').waitFor()
await foto(P, 'ritual-na-mesa')
await pausa(2000) // o salvamento automático
conferir(JSON.parse((await ler(`agentes/${id}`)).json.stringValue).resources.pe.current === 37, 'ritual usado ao lado do mapa gasta o PE da ficha')
await lado.getByRole('tab', { name: 'Combate' }).click()
conferir((await botao('Ver o alcance: Estranha', lado).count()) === 0, 'sem alcance escrito em Pontaria: sem botão')
await botao('Ver o alcance: Faca', lado).click()
conferir((await destacados()) === 'Vizinho', 'arma corpo a corpo: só o vizinho')
await botao('Ver o alcance: Revólver', lado).click()
conferir((await destacados()) === 'Ana,Atirador,Capanga,Longe,Vizinho,Vulto', 'revólver: até 12 quadrados')
await foto(P, 'alcance-ficha')
await token('Fora').click()
conferir((await destacados()).includes('Atirador'), 'continua ao escolher outro token')
await P.locator('.preparo').getByRole('button', { name: 'Fechar' }).click()
conferir(!(await destacados()), 'fecha pelo aviso')

console.log('Dano só em quem está no alcance')
await lado.getByTitle('Rolar ataque e dano').nth(2).click()
await P.locator('.dano').waitFor()
conferir(/Revólver/.test(await P.locator('.dano').innerText()), 'rolou o revólver')
conferir((await destacados()) === 'Ana,Atirador,Capanga,Longe,Vizinho,Vulto', 'quem pode levar o dano aparece destacado')
await pausa()
conferir((await P.locator('.dano').getByText('Fora do alcance').count()) === 1 && !(await P.locator('.dano').getByRole('button', { name: /^Tirar/ }).count()), 'fora do alcance não leva o dano')
await foto(P, 'dano-fora')
await token('Atirador').click()
await P.locator('.dano').getByRole('button', { name: /^Tirar/ }).click()
await pausa()
const pv = async (nome) => (await cena()).tokens.find((t) => t.nome === nome).pv.atual
conferir((await pv('Atirador')) < 20 && (await pv('Fora')) === 20, 'quem está no alcance leva')
conferir(!(await destacados()), 'o destaque sai depois do dano')
await botao('Fechar a ficha').click()

console.log('Ataque da criatura')
await token('Capanga').click()
await botao('Ver o alcance: Garra').click()
conferir((await destacados()) === 'Longe', 'garra alcança só o quadrado vizinho')
await foto(P, 'alcance-criatura')
await P.keyboard.press('Escape')
conferir(!(await destacados()), 'Esc desliga')

console.log('Jogadora')
await token('Ana', A).click()
await alcance('Curto', A).click()
conferir((await destacados(A)) === 'Capanga,Longe,Roberto,Vizinho', `sem o escondido (${await destacados(A)})`)
await token('Atirador', A).click()
conferir(await botao('Fora do alcance', A).isDisabled(), 'não mira em quem está fora')
await token('Capanga', A).click()
await botao('Mirar', A).click()
await esperar(P, 'mira', () => window.mesaTeste.alvos.length === 1)
conferir(true, 'mira em quem está dentro')

console.log('Celular')
await token('Roberto', C).tap()
await alcance('Médio', C).tap()
await pausa()
await foto(C, 'celular-token')
conferir((await destacados(C)) === 'Ana,Atirador,Capanga,Longe,Vizinho', 'botões do token')
await botao('Abrir a minha ficha', C).tap()
await C.locator('.ao-lado').getByRole('button', { name: 'Combate' }).or(C.locator('.ao-lado').getByRole('tab', { name: 'Combate' })).first().tap()
await botao('Ver o alcance: Revólver', C).tap()
await pausa()
conferir((await C.locator('.ao-lado').count()) === 0 && (await destacados(C)) === 'Ana,Atirador,Capanga,Longe,Vizinho', 'o botão do ataque fecha a ficha e mostra no mapa')
await foto(C, 'celular-ataque')

console.log('Tirar todos os tokens')
const antes = (await cena()).tokens.length
const abrirMais = async () => {
  await botao('Mais').click()
  await botao('Tirar todos os tokens').click()
}
await botao('Mais').click()
await foto(P, 'limpar-menu')
await botao('Mais').click()
await abrirMais()
await foto(P, 'limpar-confirmar')
await botao('Cancelar').click()
conferir((await cena()).tokens.length === antes, 'cancelar não tira ninguém')
await abrirMais()
await botao('Tirar todos').click()
await pausa(500)
conferir(!(await cena()).tokens.length && !(await cena(A)).tokens.length, 'tira de todos, também na tela da jogadora')
conferir((await cena()).mapa, 'o mapa continua')
await P.getByTitle('Desfazer (Ctrl+Z)').click() // o aviso do gasto de PE também tem um "Desfazer"
await pausa(500)
conferir((await cena()).tokens.length === antes, 'Desfazer devolve')

conferir(!erros.length, `sem erros na página ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `${falhas.length} falhas` : 'Tudo certo')
process.exit(falhas.length ? 1 : 0)
