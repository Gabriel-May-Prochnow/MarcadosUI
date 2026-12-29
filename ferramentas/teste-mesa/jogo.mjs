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
/** Um PDF mínimo, com um texto em cada página. */
function pdfDeTeste(paginas) {
  const obj = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${paginas.length}/Kids[${paginas.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}]>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
  paginas.forEach((t, i) => {
    const c = `BT /F1 40 Tf 60 700 Td (${t}) Tj ET`
    obj.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R>>>>/Contents ${5 + i * 2} 0 R>>`, `<</Length ${c.length}>>stream\n${c}\nendstream`)
  })
  let s = '%PDF-1.4\n'
  const onde = obj.map((o, i) => { const p = s.length; s += `${i + 1} 0 obj${o}endobj\n`; return p })
  const xref = s.length
  s += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${onde.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${obj.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(s, 'latin1')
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
await parte('Testes prontos', async () => {
  const diario = regiao(P, 'Diário')
  await P.keyboard.press('Escape')
  await P.evaluate(() => window.mesaTeste.jogo.testes.forEach((t) => window.mesaTeste.jogo.encerrarTeste(t.id)))
  await botao(P, 'Diário').first().click()
  await botao(diario, 'Adicionar teste pronto').click()
  await diario.getByLabel('O que está em jogo').fill('Achar o cofre')
  await diario.getByLabel('Perícia').selectOption('investigacao')
  await diario.getByRole('group', { name: 'Dificuldade' }).getByRole('button', { name: '25' }).click()
  await foto(P, 'jogo-3-preparar')
  await botao(diario, 'Adicionar').last().click()
  const pronto = diario.getByRole('group', { name: 'Teste pronto: Achar o cofre' })
  await pronto.waitFor()
  await foto(P, 'jogo-4-notas')
  await botao(pronto, /^Pedir$/).click()
  await teste(B).getByText('Achar o cofre').waitFor()
  conferir(await botao(pronto, 'Pedido').isDisabled(), 'um toque pede o teste das notas, e o botão mostra que já foi')
  conferir(!/"dt":25/.test(await secreto(B)), 'a DT do teste pronto não vai para os jogadores')
  await P.evaluate(() => window.mesaTeste.jogo.testes.forEach((t) => window.mesaTeste.jogo.encerrarTeste(t.id)))
  // O lápis leva ao formulário, para mudar antes.
  await botao(pronto, 'Mudar antes de pedir').click()
  conferir((await painel.getByLabel('O que está em jogo').inputValue()) === 'Achar o cofre', 'dá para mudar antes de pedir')
  // Num pino à mostra, o teste nunca aparece para os jogadores.
  await P.evaluate(() => {
    const s = window.mesaTeste
    s.alterar((c) => c.pinos.push({ id: 'sala', x: 100, y: 100, titulo: 'Escritório', texto: 'Um quadro torto.\n[Teste: Mover o quadro | Força | DT 15]', segredo: '- [Teste: Ouvir passos | Percepção | DT 20 | em segredo]', visivel: true, imagem: null, cena: null, avisar: null }))
  })
  await painel.getByRole('group', { name: 'Teste pronto: Ouvir passos' }).waitFor()
  await esperar(B, 'o pino chegou', () => window.mesaTeste.cena.pinos.length === 1)
  conferir(!/teste:|passos/i.test(await B.evaluate(() => JSON.stringify(window.mesaTeste.cena.pinos))), 'o jogador vê o pino sem os testes')
  await foto(P, 'jogo-4b-prontos')
  await botao(painel.getByRole('group', { name: 'Teste pronto: Achar o cofre' }), 'Tirar das notas').click()
  conferir(!/cofre/.test(await P.evaluate(() => window.mesaTeste.notas)), 'tirar da lista apaga da nota')
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.pinos = [])))
})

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
  const barra = (p) => quadro(p).getByRole('toolbar')
  const achar = async (p, quem) => (await caso(p)).cartoes.find(quem)
  const dr = (k) => k.titulo.startsWith('Dr.')
  const meio = async (p, id) => {
    const c = await quadro(p).locator(`[data-cartao="${id}"]`).boundingBox()
    return { x: c.x + c.width / 2, y: c.y + c.height / 2 }
  }
  const puxar = async (p, de, dx, dy) => {
    await p.mouse.move(de.x, de.y)
    await p.mouse.down()
    await p.mouse.move(de.x + dx, de.y + dy, { steps: 6 })
    await p.mouse.up()
    await p.waitForTimeout(300)
  }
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
  // Escrever direto no quadro, no celular.
  await botao(quadro(B), 'Adicionar pista').click()
  await quadro(B).getByLabel('Escrever no quadro').fill('Um recibo de hotel no nome dele.')
  await foto(B, 'jogo-8-escrever-celular')
  await quadro(B).locator('header strong').click()
  await quadro(P).getByText('Um recibo de hotel').waitFor()
  conferir((await caso(P)).cartoes.at(-1).autor === 'Bia', 'a pista da jogadora chega ao mestre, com o nome dela')
  await cabe(B, barra(B), 'a barra do elemento cabe no celular')
  await foto(B, 'jogo-9-quadro-celular')
  await botao(barra(B), 'Ligar a outro').click()
  await quadro(B).getByRole('button', { name: 'Pessoa: Dr. Mateus' }).click()
  await esperar(P, 'o fio chegou', () => window.mesaTeste.jogo.caso.fios.length === 1)
  await cabe(B, quadro(B), 'o quadro cabe no celular')

  // Documentos das jogadoras: imagem pelo celular e PDF pelo computador.
  await quadro(B).getByLabel('Adicionar documento').setInputFiles(await mapaDeTeste(B, 500, 700, 100))
  await quadro(P).locator('.documento img').waitFor({ timeout: 20_000 })
  const foi = await achar(P, (k) => k.tipo === 'documento')
  conferir(foi.autor === 'Bia' && (await P.evaluate((h) => window.mesaTeste.biblioteca.some((b) => b.hash === h), foi.imagem)), 'a imagem da jogadora chega e fica na biblioteca do mestre')
  await esperar(B, 'o mestre confirmou', () => !window.mesaTeste.noCaminho.length)
  await L.keyboard.press('q')
  await quadro(L).locator('.documento img').waitFor({ timeout: 20_000 })
  conferir(true, 'a outra jogadora recebe o documento')
  await quadro(L).getByLabel('Adicionar documento').setInputFiles({ name: 'Laudo.pdf', mimeType: 'application/pdf', buffer: pdfDeTeste(['Laudo do legista', 'Segunda folha']) })
  await esperar(P, 'o PDF chegou', () => window.mesaTeste.jogo.caso.cartoes.filter((k) => k.tipo === 'documento').length === 3, null, 30_000)
  await quadro(P).locator('.documento img').nth(2).waitFor()
  const tinta = await L.evaluate(async () => {
    const s = window.mesaTeste
    const img = await createImageBitmap(await (await fetch(s.imagens[s.caso.cartoes.filter((k) => k.tipo === 'documento').at(-1).imagem])).blob())
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d')
    c.drawImage(img, 0, 0)
    return c.getImageData(0, 0, img.width, img.height).data.filter((v, i) => i % 4 === 0 && v < 100).length
  })
  conferir(tinta > 200, 'cada página do PDF vira uma imagem com o que está escrito')

  // Texto, tamanho, giro, cor, camadas, cópia e desfazer, por uma jogadora.
  await botao(quadro(L), 'Adicionar texto').click()
  await quadro(L).getByLabel('Escrever no quadro').fill('SUSPEITOS')
  await quadro(L).locator('header strong').click()
  const texto = async (p = P) => achar(p, (k) => k.texto === 'SUSPEITOS')
  await esperar(P, 'o texto chegou', () => window.mesaTeste.jogo.caso.cartoes.some((k) => k.texto === 'SUSPEITOS'))
  const t0 = await texto()
  const alca = async (nome) => { const c = await quadro(L).locator(`[data-alca="${nome}"]`).boundingBox(); return { x: c.x + c.width / 2, y: c.y + c.height / 2 } }
  await puxar(L, await alca('1 1'), 80, 20)
  const t1 = await texto()
  conferir(t1.largura > t0.largura && t1.letra > t0.letra && Math.abs(t1.x - t0.x) < 1, 'puxar o canto aumenta o texto e a letra, para todos')
  await puxar(L, await alca('giro'), -60, -20)
  conferir((await texto()).giro > 5, 'a alça de baixo gira')
  await botao(barra(L), 'Mudar a cor').click()
  await botao(barra(L), 'Amarelo').click()
  await botao(barra(L), 'Mandar para trás').click()
  await L.waitForTimeout(300)
  conferir((await texto()).cor === 'amarelo' && (await caso(P)).cartoes[0].texto === 'SUSPEITOS', 'cor e camada mudam para todos')
  for (let i = 0; i < 4; i++) await L.keyboard.press('Control+z')
  await L.waitForTimeout(400)
  const t2 = await texto()
  conferir(t2.cor === '' && t2.giro === t0.giro && t2.largura === t0.largura && t2.letra === t0.letra, 'desfazer volta tudo, um passo por vez')
  await L.keyboard.press('Control+y')
  await L.keyboard.press('Control+d')
  await esperar(P, 'a cópia chegou', () => window.mesaTeste.jogo.caso.cartoes.filter((k) => k.texto === 'SUSPEITOS').length === 2)
  await L.keyboard.press('Delete')
  await esperar(P, 'a cópia saiu', () => window.mesaTeste.jogo.caso.cartoes.filter((k) => k.texto === 'SUSPEITOS').length === 1)
  conferir(true, 'duplicar e apagar pelo teclado')
  await botao(quadro(L), 'Adicionar retângulo').click()
  await botao(barra(L), 'Trancar').click()
  await L.waitForTimeout(300)
  const r = await achar(P, (k) => k.tipo === 'retangulo')
  await puxar(L, await meio(L, r.id), 50, 50)
  const r1 = await achar(P, (k) => k.tipo === 'retangulo')
  conferir(r1.preso && r1.x === r.x && r1.y === r.y, 'o trancado não sai do lugar')
  await botao(barra(L), 'Destrancar').click()
  await botao(barra(L), 'Mandar para trás').click()
  await botao(quadro(L), 'Ver o quadro inteiro').click()
  await foto(L, 'jogo-11-quadro-jogadora')

  // Arrastar um cartão muda de lugar para todos.
  const { id, ...antes } = await achar(P, dr)
  // Pela tela da Lia: ela não sabe onde estão os escondidos do mestre.
  const sobrepostos = await L.evaluate(() => { const cs = [...document.querySelectorAll('[data-cartao]')].filter((c) => !c.matches('.texto, .forma')).map((c) => c.getBoundingClientRect()); return cs.some((a, i) => cs.some((b, j) => i < j && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2)) })
  conferir(!sobrepostos, 'o que se adiciona não fica em cima do que já estava')
  await botao(quadro(P), 'Ver o quadro inteiro').click()
  await puxar(P, await meio(P, id), 60, 100)
  const [la, ca] = [await achar(B, dr), await achar(P, dr)]
  conferir(ca.y > antes.y && la.x === ca.x && la.y === ca.y && !(await cartao(P).count()), 'arrastar muda o lugar para todos, sem abrir o cartão')
  await botao(barra(P), 'Detalhes').click()
  await cartao(P).getByLabel(/Por que se liga/).fill('hospedado lá')
  await foto(P, 'jogo-10-quadro')
  await botao(cartao(P), 'Fechar o painel').click()
  // Qualquer uma apaga, e quem apagou traz de volta, com o fio e a foto.
  await quadro(L).locator(`[data-cartao="${id}"]`).press('Enter')
  await botao(barra(L), 'Apagar').click()
  await esperar(P, 'o cartão saiu', (i) => !window.mesaTeste.jogo.caso.cartoes.some((k) => k.id === i), id)
  await botao(quadro(L), 'Desfazer').click()
  await esperar(P, 'o cartão voltou', (i) => window.mesaTeste.jogo.caso.cartoes.some((k) => k.id === i && k.imagem) && window.mesaTeste.jogo.caso.fios.some((f) => f.texto === 'hospedado lá'), id)
  conferir(true, 'o que uma jogadora apagou volta com Desfazer')

  // O mestre pode fechar o quadro para mudanças; e ninguém usa uma imagem da biblioteca dele que não viu.
  const deFora = await P.evaluate(() => window.mesaTeste.cena.mapa.imagem)
  const fraude = (id, imagem) => L.evaluate(([id, imagem]) => { const s = window.mesaTeste; const { autor, ...k } = s.caso.cartoes[0]; s.ligacao.enviar({ t: 'quadro', caso: s.caso.id, mudanca: { como: 'criar', ...k, id, imagem } }) }, [id, imagem])
  await fraude('mapa', deFora)
  await quadro(P).getByLabel('Jogadores mexem').uncheck()
  await botao(quadro(B), 'Adicionar pista').waitFor({ state: 'detached' })
  await fraude('fechado', null)
  await P.waitForTimeout(400)
  const ks = (await caso(P)).cartoes
  conferir(!ks.some((k) => k.id === 'mapa' || k.id === 'fechado'), 'imagem que a jogadora não viu é recusada, e com o quadro fechado nada entra')
  await P.waitForTimeout(500)
  await P.reload()
  await P.waitForFunction(() => window.mesaTeste?.mestre && document.querySelector('.barra.direita'))
  conferir((await caso(P)).cartoes.length === ks.length && (await caso(P)).fios.some((f) => f.texto === 'hospedado lá'), 'o quadro fica guardado')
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
