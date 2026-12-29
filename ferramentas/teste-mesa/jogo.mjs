// Fora do combate: testes pedidos, investigação, contadores, quadro do caso. O mestre e duas
// jogadoras com conta e ficha (a Bia no celular).
import { readFileSync } from 'node:fs'
import { abrirMestre, entrarNaConta, esperar, gravar, ler, mapaDeTeste, playwright, SITE, vigiar } from './apoio.mjs'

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
  for (const c of ['percepcao', 'investigacao', 'intuicao']) agente.skills[c] = { ...agente.skills[c], other: bonus }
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
const secreto = (p) => p.evaluate(() => JSON.stringify([window.mesaTeste.jogo, window.mesaTeste.caso]))

await P.keyboard.press('m')
await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
await esperar(P, 'o mapa chegou', () => window.mesaTeste.cena.mapa)
await P.keyboard.press('Escape')
await esperar(P, 'as fichas chegaram', () => window.mesaTeste.fichas.length === 2)

const painel = regiao(P, 'Testes')
const teste = (p) => regiao(p, 'Teste pedido')

await parte('Teste para cada um', async () => {
  await P.keyboard.press('e')
  await painel.getByLabel('O que está em jogo').fill('Ouvir atrás da porta')
  await painel.getByRole('group', { name: 'Dificuldade' }).getByRole('button', { name: '20' }).click()
  await foto(P, 'jogo-1-pedir')
  await botao(painel, 'Pedir aos jogadores').click()
  await botao(teste(B), /Rolar Percepção/).waitFor()
  await foto(B, 'jogo-2-teste-celular')
  await cabe(B, teste(B), 'o cartão cabe no celular')
  conferir(!/"dt":20/.test(await secreto(B)), 'com a DT escondida, ela não chega ao jogador')
  // Não adianta rolar pela ficha da outra.
  await L.evaluate((f) => { const s = window.mesaTeste; s.rolarTeste(s.jogo.testes[0].id, f, 'percepcao') }, bia.id)
  await botao(teste(B), /Rolar Percepção/).dblclick()
  await teste(B).getByText(/^Roberto: \d+$/).waitFor()
  await painel.getByText(/passou/).first().waitFor()
  await P.waitForTimeout(500)
  conferir((await P.evaluate(() => window.mesaTeste.jogo.testes[0].jogadas.length)) === 1, 'rola uma vez só, e só o dono')
  conferir((await L.getByRole('list', { name: 'Rolagens' }).getByRole('listitem').count()) === 1, 'todos veem a rolagem, sem repetir')
  conferir((await P.getByRole('list', { name: 'Rolagens' }).getByRole('listitem').count()) === 1, 'o mestre também, uma vez')
  const [registro] = await P.evaluate(() => window.mesaTeste.jogo.testes[0].jogadas)
  conferir(registro.total > 60, 'com o bônus da ficha')
  await botao(painel, 'Rolar por Celeste').click()
  await painel.getByText('Todos rolaram.').waitFor()
  await botao(painel, 'Pronto').click()
  await teste(B).waitFor({ state: 'detached' })
  conferir(true, 'encerrar fecha para todos')
})

await parte('Teste rolado na ficha', async () => {
  await painel.getByLabel('Mostrar a DT e quem passou').check()
  await botao(painel, 'Pedir aos jogadores').click()
  await teste(L).getByText('DT 20').waitFor()
  await P.evaluate((f) => window.mesaTeste.jogo.receberRolagem({ kind: 'skill', sheetId: f, label: 'Percepção · Perito', total: 12, dice: [{ value: 3, sides: 20, kept: true }] }), lia.id)
  await teste(L).getByText('12, falhou').waitFor()
  conferir(true, 'a perícia rolada na ficha, com habilidade, vale no teste')
  await botao(painel, 'Encerrar o teste').click()
})

const abrirPainel = async () => (await painel.count()) || (await P.keyboard.press('e'))
await parte('Em segredo e em grupo', async () => {
  await abrirPainel()
  await botao(painel, 'Rolar por todos em segredo').click()
  await painel.getByText('Todos rolaram.').waitFor()
  await foto(P, 'jogo-3-segredo')
  conferir(!/percepcao/.test(await secreto(L)) && !(await teste(L).count()), 'os jogadores não sabem do teste em segredo')
  await P.waitForTimeout(500)
  const deles = await L.getByRole('list', { name: 'Rolagens' }).textContent().catch(() => '')
  conferir(!/só você vê/.test(deles), 'nem veem as rolagens')
  await P.reload()
  await P.waitForFunction(() => window.mesaTeste?.mestre && document.querySelector('.barra.direita') && window.mesaTeste.fichas.length === 2)
  await esperar(L, 'a Lia voltou', () => window.mesaTeste.situacao === 'conectado', null, 40_000)
  await esperar(B, 'a Bia voltou', () => window.mesaTeste.situacao === 'conectado', null, 40_000)
  await botao(P, 'Ver o resultado do teste').click()
  conferir(!(await teste(L).count()), 'recarregar guarda o teste e o segredo')
  await botao(painel, 'Pronto').click()
  await painel.getByLabel(/^Perícia/).selectOption({ label: 'Cada um escolhe a sua' })
  await painel.getByLabel('Tipo').selectOption({ label: 'Em grupo: 3 sucessos' })
  await botao(painel, 'Pedir aos jogadores').click()
  await teste(L).getByLabel('Com qual perícia').selectOption('percepcao')
  await botao(teste(L), /Rolar Percepção/).click()
  await teste(L).getByText('Esperando os outros…').waitFor()
  await teste(B).getByText('1 de 3').waitFor()
  conferir(!(await teste(B).locator('option[value=percepcao]').count()), 'perícia usada sai da lista')
  await teste(B).getByLabel('Com qual perícia').selectOption('investigacao')
  await foto(B, 'jogo-4-grupo-celular')
  await botao(teste(B), /Rolar Investigação/).click()
  await teste(L).getByLabel('Com qual perícia').selectOption('intuicao')
  await botao(teste(L), /Rolar Intuição/).click()
  await teste(B).getByText('O grupo conseguiu!').waitFor()
  conferir(true, 'três sucessos encerram')
  await botao(painel, 'Pronto').click()
})

const minha = (p) => regiao(p, 'Investigação')
await parte('Investigação', async () => {
  await abrirPainel()
  await botao(painel, 'Investigação').click()
  await painel.getByLabel('Lugar ou assunto').fill('Casa abandonada')
  await painel.getByLabel('Urgência').selectOption({ label: 'Muito alta: 2 rodadas' })
  await painel.getByLabel('O que acontece quando').fill('A polícia cerca a casa')
  await botao(painel, 'Começar a investigação').click()
  await minha(L).getByText('Rodada 1 de 2').waitFor()
  conferir(!/pol[ií]cia/.test(await secreto(L)), 'o evento final não vai para os jogadores')
  await foto(B, 'jogo-5-investigar-celular')
  await cabe(B, minha(B), 'o cartão da investigação cabe no celular')
  await botao(minha(L), 'Facilitar').click()
  await minha(L).getByLabel('Com qual perícia').selectOption('percepcao')
  await botao(minha(L), 'Mandar ao mestre').click()
  await botao(painel.getByRole('region', { name: 'Celeste: Facilitar' }), 'Rolar contra DT 20').click()
  await minha(B).getByText('Com +2 do que os outros prepararam.').waitFor()
  conferir(true, 'facilitar dá +2 ao aliado')
  await minha(B).getByLabel('Com qual perícia').selectOption('investigacao')
  await minha(B).getByLabel('Como').fill('Olho embaixo do tapete')
  await botao(minha(B), 'Mandar ao mestre').click()
  const pedido = painel.getByRole('region', { name: 'Roberto: Procurar pistas' })
  await pedido.getByText('Olho embaixo do tapete').waitFor()
  await foto(P, 'jogo-6-investigar-mestre')
  await botao(pedido, 'Rolar contra DT 25').click()
  await minha(L).getByText(/Roberto: procurar pistas/).waitFor()
  await botao(painel, 'Dar uma pista').click()
  await painel.getByLabel('A pista').fill('Um alçapão, com arranhões por dentro.')
  await botao(painel, 'Colocar no quadro do caso').click()
  await esperar(L, 'a pista chegou ao quadro', () => window.mesaTeste.caso?.cartoes[0]?.texto.startsWith('Um alçapão'))
  conferir(true, 'a pista vai para o quadro do caso')
  await botao(painel, 'Próxima rodada').click()
  await minha(L).getByText('Rodada 2 de 2').waitFor()
  await botao(painel, 'Acabou o tempo').click()
  await painel.getByText('A polícia cerca a casa').waitFor()
  await botao(painel, 'Encerrar a investigação').click()
  await P.getByRole('dialog').getByRole('button', { name: 'Encerrar' }).click()
  await minha(L).waitFor({ state: 'detached' })
  conferir(true, 'encerra para todos')
})

await parte('Contadores', async () => {
  await abrirPainel()
  await botao(painel, 'Contadores').click()
  await painel.getByLabel('Nome').fill('O ritual se completa')
  await botao(painel, 'Adicionar').click()
  await painel.getByLabel('Nome').fill('A polícia chega')
  await painel.getByLabel('Tipo').selectOption('tempo')
  await painel.getByLabel('Minutos').fill('5')
  await botao(painel, 'Adicionar').click()
  await botao(P, 'Encher uma parte de O ritual se completa').click()
  await botao(P, 'Correr A polícia chega').click()
  await L.getByText('1/6').waitFor()
  await L.getByText(/^4:5\d$/).waitFor()
  await foto(P, 'jogo-7-contadores')
  await foto(B, 'jogo-8-contadores-celular')
  await botao(painel, 'Esconder O ritual se completa aos jogadores').click()
  await L.getByText('1/6').waitFor({ state: 'detached' })
  conferir(!/ritual/.test(await secreto(L)), 'contador escondido não vai para os jogadores')
  await botao(P, 'Parar A polícia chega').click()
  await P.keyboard.press('Escape')
})

const quadro = (p) => regiao(p, 'Quadro do caso')
const caso = (p) => p.evaluate(() => (window.mesaTeste.mestre ? window.mesaTeste.jogo.caso : window.mesaTeste.caso))
await parte('Quadro do caso', async () => {
  await P.keyboard.press('q')
  if (await botao(quadro(P), 'Começar um caso').count()) {
    await botao(quadro(P), 'Começar um caso').click()
    await P.getByRole('dialog').getByRole('textbox').fill('A casa abandonada')
    await P.keyboard.press('Enter')
  }
  const cartao = (p) => regiao(p, 'Cartão do quadro')
  await botao(quadro(P), 'Adicionar pessoa').click()
  // Um nome com letras de atalho não troca de ferramenta.
  await cartao(P).getByLabel('Nome').pressSequentially('Dr. Mateus Fontk')
  await cartao(P).getByLabel('Anotação').fill('Sumiu em 1998.')
  await cartao(P).getByText('Adicionar imagem').click()
  await cartao(P).getByLabel('Abrir uma imagem').setInputFiles(await mapaDeTeste(P, 420, 280, 70))
  await quadro(P).locator('.cartao img').waitFor()
  await botao(cartao(P), 'Fechar o painel').click()
  await botao(quadro(P), 'Adicionar pergunta').click()
  await cartao(P).getByLabel('Pergunta').last().fill('Quem é o culpado?')
  await cartao(P).getByLabel('Só você vê').check()
  await P.keyboard.press('Escape')
  await B.keyboard.press('Escape')
  await botao(B, 'Diário').click()
  await botao(regiao(B, 'Diário'), 'Quadro do caso').click()
  await quadro(B).getByText('Dr. Mateus Fontk').waitFor()
  await quadro(B).locator('.cartao img').waitFor({ timeout: 15_000 })
  conferir(!/culpado/.test(await secreto(B)), 'cartão escondido não vai para os jogadores')
  await botao(quadro(B), 'Adicionar pista').click()
  await cartao(B).getByLabel('Anotação').fill('Um recibo de hotel no nome dele.')
  await botao(cartao(B), 'Fechar o painel').click()
  await quadro(P).getByText('Um recibo de hotel').waitFor()
  conferir((await caso(P)).cartoes.at(-1).autor === 'Bia', 'a pista da jogadora chega ao mestre, com o nome dela')
  await botao(quadro(B), 'Ligar').click()
  await quadro(B).getByRole('button', { name: 'Pessoa: Dr. Mateus' }).click()
  await quadro(B).getByRole('button', { name: 'Pista: Um recibo' }).click()
  await esperar(P, 'o fio chegou', () => window.mesaTeste.jogo.caso.fios.length === 1)
  await foto(B, 'jogo-9-quadro-celular')
  await cabe(B, quadro(B), 'o quadro cabe no celular')
  // Arrastar um cartão muda de lugar para todos.
  const id = (await caso(P)).cartoes.find((k) => k.titulo.startsWith('Dr.')).id
  const antes = (await caso(P)).cartoes.find((k) => k.id === id)
  await botao(quadro(P), 'Ver o quadro inteiro').click()
  const c = await quadro(P).locator(`[data-cartao="${id}"]`).boundingBox()
  await P.mouse.move(c.x + c.width / 2, c.y + 40)
  await P.mouse.down()
  await P.mouse.move(c.x + c.width / 2 + 60, c.y + 140, { steps: 5 })
  await P.mouse.up()
  await P.waitForTimeout(400)
  const [la, ca] = [(await caso(B)).cartoes.find((k) => k.id === id), (await caso(P)).cartoes.find((k) => k.id === id)]
  conferir(ca.y > antes.y && la.x === ca.x && la.y === ca.y && !(await cartao(P).count()), 'arrastar muda o lugar para todos, sem abrir o cartão')
  await quadro(P).locator(`[data-cartao="${id}"]`).click()
  await cartao(P).getByLabel(/Por que se liga/).fill('hospedado lá')
  await foto(P, 'jogo-10-quadro')
  await botao(cartao(P), 'Fechar o painel').click()
  // A Lia não apaga o que a Bia escreveu, e o mestre pode fechar o quadro para mudanças.
  await L.evaluate(() => { const s = window.mesaTeste; s.mudarQuadro({ como: 'apagar', id: s.caso.cartoes.find((k) => k.autor === 'Bia').id }) })
  await quadro(P).getByLabel('Jogadores mexem').uncheck()
  await botao(quadro(B), 'Adicionar pista').waitFor({ state: 'detached' })
  await L.evaluate(() => { const s = window.mesaTeste; s.ligacao.enviar({ t: 'quadro', caso: s.caso.id, mudanca: { como: 'criar', id: 'fraude', tipo: 'nota', titulo: '', texto: 'x', x: 1, y: 1 } }) })
  await P.waitForTimeout(400)
  const ks = (await caso(P)).cartoes
  conferir(ks.some((k) => k.autor === 'Bia') && !ks.some((k) => k.id === 'fraude'), 'só o autor apaga, e com o quadro fechado nada entra')
  await P.waitForTimeout(500)
  await P.reload()
  await P.waitForFunction(() => window.mesaTeste?.mestre && document.querySelector('.barra.direita'))
  conferir((await caso(P)).cartoes.length === ks.length && (await caso(P)).fios[0].texto === 'hospedado lá', 'o quadro fica guardado')
  const daCopia = await P.evaluate(async () => {
    const s = window.mesaTeste
    const arquivo = await s.copiaDeSeguranca()
    s.jogo.apagarCaso()
    await s.abrirCopia(arquivo.arquivo ?? arquivo)
    return s.jogo.caso
  })
  conferir(daCopia?.cartoes.length === ks.length && daCopia.fios.length === 1, 'a cópia de segurança traz o quadro de volta')
  for (const p of [B, L]) await esperar(p, 'voltou', () => window.mesaTeste.situacao === 'conectado', null, 40_000)
})

conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
