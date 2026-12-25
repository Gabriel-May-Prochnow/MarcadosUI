// Grupo dividido: cada jogador numa cena, o que vai e o que não vai para cada um, e a volta.
// Pasta para as fotos em argv[2]. Sai com erro se algo falhar.
import { readFileSync } from 'node:fs'
import { abrirJogador, abrirMestre, esperar, gravar, mapaDeTeste, playwright } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const m = await abrirMestre(navegador, { erros })
const P = m.pagina
const mapa = async (largura, altura) => (await mapaDeTeste(P, largura, altura)).buffer.toString('base64')
/** Casa (mapa largo) e Porão (mapa alto), ligados por um pino em cada; no Porão há um inimigo. */
await P.evaluate(
  async ([casa, porao]) => {
    const s = window.mesaTeste
    const usar = async (b64, nome) => s.usarMapa(await s.guardarNaBiblioteca(await (await fetch(`data:image/png;base64,${b64}`)).blob(), nome, 'mapa'))
    const token = async (nome, x, y, muda = {}) => {
      const id = await s.adicionarToken({ nome }, x, y)
      s.alterar((c) => Object.assign(c.tokens.find((t) => t.id === id), muda))
      return id
    }
    const pino = (id, x, y, cena, titulo) => s.alterar((c) => c.pinos.push({ id, x, y, titulo, texto: '', segredo: '', imagem: null, visivel: false, avisar: null, cena }))
    await s.renomearCena(s.cenaId, 'Casa')
    window.casa = s.cenaId
    await usar(casa, 'Casa')
    for (const [i, nome] of ['Ana', 'Beto', 'Caio'].entries()) await token(nome, 300 + i * 140, 300, { dono: nome, pv: { atual: 10 + i, max: 20 } })
    const cao = await token('Cão', 300, 440)
    s.alterar((c) => (c.tokens.find((t) => t.id === cao).presoA = c.tokens.find((t) => t.nome === 'Ana').id))
    await s.criarCena('Porão')
    window.porao = s.cenaId
    await usar(porao, 'Porão')
    pino('volta', 500, 900, window.casa, 'Subir')
    await token('Vulto', 300, 300)
    await s.trocarCena(window.casa)
    pino('escada', 1000, 700, window.porao, 'Escada')
  },
  [await mapa(1400, 1050), await mapa(1050, 1400)],
)
const jogadores = await Promise.all(['Ana', 'Beto', 'Caio'].map((n) => abrirJogador(navegador, m.codigo, n, { erros })))
const [A, B, C] = jogadores.map((j) => j.pagina)
for (const p of [P, A, B, C]) p.setDefaultTimeout(5000)

const nomes = (p = P) => p.evaluate(() => window.mesaTeste.cena.tokens.map((t) => t.nome).sort().join())
const cenaCom = (p, lista, oque) => esperar(p, oque, (l) => window.mesaTeste.cena.tokens.map((t) => t.nome).sort().join() === l, lista)
const lugar = (p, nome) => p.evaluate((n) => (({ x, y }) => ({ x, y }))(window.mesaTeste.cena.tokens.find((t) => t.nome === n)), nome)
const pausa = (ms = 300) => P.waitForTimeout(ms)
const foto = async (nome, p = P) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const abrir = (qual) => P.evaluate((q) => window.mesaTeste.trocarCena(window[q]), qual)
const andar = (p, nome, dx = 1) => p.evaluate(([n, dx]) => window.mesaTeste.passo(window.mesaTeste.cena.tokens.find((t) => t.nome === n).id, dx, 0), [nome, dx])
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    await foto('falha')
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
  }
}

await parte('Dividir pelo pino', async () => {
  await P.keyboard.press('k')
  await P.locator('[data-pino]').first().click()
  await P.getByRole('button', { name: 'Levar só alguns para Porão' }).click()
  await P.getByRole('checkbox', { name: 'Ana' }).check()
  await foto('pino')
  await P.getByRole('button', { name: 'Levar', exact: true }).click()
  await cenaCom(A, 'Ana,Cão,Vulto', 'Ana no porão, com o cão')
  await cenaCom(B, 'Beto,Caio', 'Beto e Caio na casa, sem a Ana')
  conferir((await nomes()) === 'Beto,Caio', 'o mestre continua na casa')
  const a = await lugar(A, 'Ana')
  conferir(Math.hypot(a.x - 500, a.y - 900) < 80, `chega pelo pino de volta: ${JSON.stringify(a)}`)
  conferir(await A.evaluate(() => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Ana').presoA === null && window.mesaTeste.podeMover(window.mesaTeste.cena.tokens.find((t) => t.nome === 'Ana'))), 'Ana continua movendo a Ana')
  conferir((await A.evaluate(() => window.mesaTeste.cena.mapa.altura)) === 1400 && (await B.evaluate(() => window.mesaTeste.cena.mapa.altura)) === 1050, 'cada um com o seu mapa')
  await P.locator('.dividido').getByText('Beto, Caio').waitFor()
  await foto('dividido')
  await foto('ana', A)
  await foto('beto', B)
})

await parte('Cada cena segue sozinha', async () => {
  await andar(A, 'Ana')
  await andar(B, 'Beto')
  const [a, b] = [await lugar(A, 'Ana'), await lugar(B, 'Beto')]
  await esperar(C, 'Caio vê o Beto andar', (q) => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Beto').x === q.x, b)
  // Régua e sinal só na mesma cena.
  await A.evaluate(() => (window.mesaTeste.medir({ de: { x: 0, y: 0 }, ate: { x: 300, y: 0 } }), window.mesaTeste.apontar(200, 200)))
  await B.evaluate(() => window.mesaTeste.medir({ de: { x: 0, y: 0 }, ate: { x: 100, y: 0 } }))
  await esperar(C, 'régua do Beto', () => window.mesaTeste.reguas.length === 1 && window.mesaTeste.reguas[0].nome === 'Beto')
  await pausa()
  const ve = (p) => p.evaluate(() => [window.mesaTeste.reguas.map((r) => r.nome).join(), window.mesaTeste.sinais.map((s) => s.nome).join()].join('|'))
  conferir((await ve(C)) === 'Beto|', `Caio não vê a régua nem o sinal da Ana: ${await ve(C)}`)
  conferir((await ve(P)) === 'Beto|', `nem o mestre, com a casa aberta: ${await ve(P)}`)
  conferir((await A.evaluate(() => window.mesaTeste.reguas.length)) === 0, 'Ana não vê a régua do Beto')
  // O mestre abre o porão: a Ana está onde parou, e o que ele muda vai só para ela.
  await P.locator('.dividido button', { hasText: 'Porão' }).click()
  await cenaCom(P, 'Ana,Cão,Vulto', 'porão aberto')
  conferir(JSON.stringify(await lugar(P, 'Ana')) === JSON.stringify(a), 'a Ana está onde parou')
  conferir((await P.getByText('Só você vê esta cena.').count()) === 0, 'o porão não aparece como cena escondida')
  await andar(P, 'Vulto')
  const v = await lugar(P, 'Vulto')
  await esperar(A, 'o vulto anda para a Ana', (q) => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Vulto').x === q.x, v)
  await andar(C, 'Caio')
  const c = await lugar(C, 'Caio')
  await esperar(B, 'Caio anda para o Beto com o porão aberto', (q) => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Caio').x === q.x, c)
  conferir((await nomes()) === 'Ana,Cão,Vulto' && (await nomes(B)) === 'Beto,Caio', 'ninguém recebeu token da outra cena')
  // Ação de um inimigo: só quem está na cena recebe.
  await P.evaluate(() => {
    const s = window.mesaTeste
    s.rolarAcao(s.cena.tokens.find((t) => t.nome === 'Vulto'), { nome: 'Garras', teste: { dados: 1, bonus: 0 }, dano: '1d6' }, 'teste', false)
  })
  await esperar(A, 'ataque na tela da Ana', () => window.mesaTeste.ultimasRolagens.length === 1)
  await pausa()
  conferir((await B.evaluate(() => window.mesaTeste.ultimasRolagens.length)) === 0, 'a casa não recebe o ataque do porão')
  await A.evaluate(() => window.mesaTeste.medir(null))
  await B.evaluate(() => window.mesaTeste.medir(null))
})

await parte('Névoa em cada cena', async () => {
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 350, y: 750, l: 400, a: 300 }] })))
  await cenaCom(A, 'Ana,Cão', 'o vulto some na névoa')
  await esperar(A, 'mapa em pedaços', () => window.mesaTeste.cena.mapa.recortado > 0)
  await abrir('casa')
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 0, y: 0, l: 1400, a: 500 }] })))
  await esperar(B, 'mapa da casa em pedaços', () => window.mesaTeste.cena.mapa.recortado > 0)
  // Os dois andam ao mesmo tempo: cada um recebe pedaços do próprio mapa.
  for (let i = 0; i < 6; i++) await Promise.all([andar(A, 'Ana', i % 2 ? 1 : -1), andar(B, 'Beto', i % 2 ? 1 : -1)])
  await pausa(1200)
  await foto('nevoa-ana', A)
  await foto('nevoa-beto', B)
  conferir((await nomes(A)) === 'Ana,Cão' && (await nomes(B)) === 'Beto,Caio', 'cada um com os seus tokens')
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.nevoa.ligada = false)))
  await abrir('porao')
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.nevoa.ligada = false)))
  await cenaCom(A, 'Ana,Cão,Vulto', 'o vulto de volta')
  await abrir('casa')
})

await parte('Cair e voltar, e o mestre recarregar', async () => {
  await jogadores[0].contexto.close()
  await esperar(P, 'Ana saiu', () => window.mesaTeste.pessoas.length === 2, null, 25_000)
  const nova = await abrirJogador(navegador, m.codigo, 'Ana', { erros })
  jogadores[0] = nova
  await cenaCom(nova.pagina, 'Ana,Cão,Vulto', 'Ana volta para o porão')
  await pausa(600)
  const [casa, porao] = await P.evaluate(() => [window.casa, window.porao])
  await P.reload()
  await P.waitForFunction(() => window.mesaTeste?.mestre && window.mesaTeste.pessoas.length === 3, null, { timeout: 40_000 })
  await P.evaluate(([c, p]) => Object.assign(window, { casa: c, porao: p }), [casa, porao])
  conferir(await P.evaluate(() => window.mesaTeste.dividido && window.mesaTeste.cenaDe('Ana') === window.porao), 'a divisão continua depois de recarregar')
  await cenaCom(nova.pagina, 'Ana,Cão,Vulto', 'e a Ana no porão')
  await cenaCom(B, 'Beto,Caio', 'e os outros na casa')
})

await parte('Pela lista de pessoas', async () => {
  await P.getByRole('button', { name: 'Quem está na mesa' }).click()
  await P.locator('.onde label', { hasText: 'Beto' }).locator('select').selectOption({ label: 'Porão' })
  await cenaCom(B, 'Ana,Beto,Cão,Vulto', 'Beto no porão')
  await cenaCom(C, 'Caio', 'Caio sozinho na casa')
  await foto('pessoas')
  await P.locator('.onde label', { hasText: 'Beto' }).locator('select').selectOption({ label: 'Casa' })
  await cenaCom(B, 'Beto,Caio', 'Beto de volta')
  conferir((await B.evaluate(() => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Beto').pv?.atual ?? null)) === 11 || (await P.evaluate(() => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Beto').pv.atual)) === 11, 'com os mesmos PV')
  await P.keyboard.press('Escape')
})

await parte('Juntar de novo', async () => {
  await P.getByRole('button', { name: 'Juntar todos nesta cena' }).click()
  for (const p of [P, jogadores[0].pagina, B, C]) await cenaCom(p, 'Ana,Beto,Caio,Cão', 'todos na casa')
  conferir(await P.evaluate(() => !window.mesaTeste.dividido && window.mesaTeste.cenaNoArId === window.casa), 'acabou a divisão')
  await abrir('porao')
  conferir((await nomes()) === 'Vulto', 'no porão ficou só o inimigo')
  await abrir('casa')
  // Um a um, todos descem: vira a cena do grupo, sem divisão.
  for (const n of ['Ana', 'Beto', 'Caio']) await P.evaluate((n) => window.mesaTeste.mandarPara([n], window.porao), n)
  conferir(await P.evaluate(() => !window.mesaTeste.dividido && window.mesaTeste.cenaNoArId === window.porao), 'foram todos: a cena do grupo mudou')
  for (const p of [jogadores[0].pagina, B, C]) await cenaCom(p, 'Ana,Beto,Caio,Cão,Vulto', 'todos no porão')
})

await parte('Apagar a cena de uma turma', async () => {
  await P.evaluate(async () => {
    const s = window.mesaTeste
    await s.mandarPara(['Ana'], window.casa)
    await s.apagarCena(window.casa)
  })
  await esperar(jogadores[0].pagina, 'Ana vai para onde está o grupo', () => window.mesaTeste.cena.mapa.altura === 1400)
  conferir(await P.evaluate(() => !window.mesaTeste.dividido && window.mesaTeste.cenas.length === 1), 'uma cena só, grupo junto')
})

await parte('Ficha em outra cena', async () => {
  const [ficha] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
  const guardar = () => gravar(`agentes/ficha-${m.campanha}`, { json: JSON.stringify(ficha), name: 'Ficha', ownerName: 'Caio', updatedAt: new Date().toISOString(), version: 1, ownerId: 'conta-caio', campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  await guardar()
  await esperar(P, 'ficha na mesa', () => window.mesaTeste.fichas.length === 1)
  await P.evaluate(async () => {
    const s = window.mesaTeste
    // Como se o Caio tivesse entrado com a conta dele, e o token fosse só da ficha.
    s.conhecidos.set('Caio', 'conta-caio')
    await s.adicionarFicha(s.fichas[0], 300, 600)
    await s.criarCena('Rua')
    window.rua = s.cenaId
    await s.trocarCena(window.porao)
    await s.mandarPara(['Caio'], window.rua)
  })
  const naRua = () => P.evaluate(() => window.mesaTeste.viva(window.rua).tokens.find((t) => t.fichaId)?.pv.atual)
  conferir((await naRua()) !== undefined && !(await P.evaluate(() => window.mesaTeste.cena.tokens.some((t) => t.fichaId))), 'o token da ficha vai com o dono dela')
  ficha.resources.pv.current = 1
  await guardar()
  await esperar(P, 'PV novos na cena que não está aberta', () => window.mesaTeste.viva(window.rua).tokens.find((t) => t.fichaId).pv.atual === 1)
  await P.setViewportSize({ width: 390, height: 780 })
  await pausa()
  await foto('celular')
  await P.locator('.dividido summary').click()
  await foto('celular-aberto')
})

console.log(erros.length ? `Erros no console:\n${erros.join('\n')}` : 'Sem erros no console')
await navegador.close()
if (falhas.length || erros.length) {
  console.log(`${falhas.length} falha(s)`)
  process.exit(1)
}
console.log('Tudo certo')
process.exit(0)
