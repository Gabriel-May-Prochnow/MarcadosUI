// Habilidades fora do combate: a Bia (celular) e a Lia usam as delas na investigação, na perseguição, na
// furtividade e contra o medo; o mestre conduz com os eventos do Sobrevivendo ao Horror.
import { esperar, ler } from './apoio.mjs'
import { prepararJogo } from './apoio-jogo.mjs'

const PODERES = { Bia: ['Pensamento Ágil', 'Método Investigativo', 'Sentido Premonitório', 'Causalidade Fortuita', 'Estigmado'], Lia: ['Sem Tempo, Irmão', 'Caminho para Forca', 'Sacrificar os Joelhos'] }
const { P, B, L, bia, lia, regiao, botao, foto, parte, cabe, conferir, acabar } = await prepararJogo({
  pericias: ['atletismo', 'furtividade'],
  mudar: (a, nome) => {
    a.abilities = PODERES[nome].map((title, i) => ({ id: `p${i}`, title }))
    a.nex = 99
    a.optionalRules = {}
    for (const r of ['pe', 'san', 'pv']) a.resources[r] = { current: 60, maxOverride: 60 }
  },
})
const painel = regiao(P, 'Testes')
const recursos = async (j) => JSON.parse((await ler(`agentes/${j.id}`)).json.stringValue).resources
const fechar = async (p) => { for (const b of await p.getByRole('button', { name: /^(Fechar|Dispensar) aviso/ }).all()) await b.click().catch(() => {}) }
const usar = async (cartao, nome) => {
  if (!(await cartao.locator('details[open] summary', { hasText: 'Habilidades' }).count())) await cartao.locator('summary', { hasText: 'Habilidades' }).click()
  await botao(cartao, `${nome}: usar`).click()
}

await P.keyboard.press('e')
await parte('Investigação', async () => {
  await botao(painel, 'Investigação').click()
  await painel.getByLabel(/Com as ações e os eventos/).check()
  await painel.getByLabel('Urgência').selectOption({ label: 'Alta: 3 rodadas' })
  await botao(painel, 'Começar a investigação').click()
  const cartao = (p) => regiao(p, 'Investigação')
  await cartao(B).getByText('Rodada 1 de 4').waitFor()
  conferir(true, 'Método Investigativo deu uma rodada')
  await usar(cartao(B), 'Sentido Premonitório')
  await cartao(B).getByText(/Você pressente\. Nesta rodada/).waitFor()
  await foto(B, 'cenas-1-pressente')
  await cabe(B, cartao(B), 'o cartão cabe no celular')
  conferir(!(await L.evaluate(() => window.mesaTeste.jogo.investigacao.pressagio)), 'só quem sente vê o que vem')
  // Um evento certo.
  await P.evaluate(() => (window.mesaTeste.jogo.investigacao.previsto = { d: 11, quem: 0, onde: 0 }))
  await botao(painel, 'Sortear o evento da rodada').click()
  await cartao(L).getByText('Complicação').waitFor()
  await foto(P, 'cenas-2-evento')
  await botao(cartao(L), 'Facilitar').click()
  await cartao(L).getByLabel('Com qual perícia').selectOption('percepcao')
  await cartao(L).getByLabel(/Sem Tempo, Irmão/).check()
  await foto(L, 'cenas-3-junto')
  await botao(cartao(L), 'Mandar ao mestre').click()
  await botao(painel.getByRole('region', { name: 'Celeste: Facilitar' }), 'Feito').click()
  await esperar(P, 'surgiu mais um', () => window.mesaTeste.jogo.investigacao.imprevistos.length === 2)
  await cartao(B).getByText('Com +2 do que os outros prepararam.').waitFor()
  conferir(true, 'Sem Tempo, Irmão passa sozinho e traz mais um evento')
  await P.evaluate(() => { const i = window.mesaTeste.jogo.investigacao; i.imprevistos = i.imprevistos.filter((x) => x.d === 11) ; window.mesaTeste.jogo.tirarEvento(99) })
  await usar(cartao(B), 'Método Investigativo')
  await cartao(L).getByText('Complicação').waitFor({ state: 'detached' })
  conferir(true, 'Método Investigativo desfaz o evento')
  await botao(cartao(B), 'Busca obstinada').click()
  await cartao(B).getByLabel('Com qual perícia').selectOption('percepcao')
  await botao(cartao(B), 'Mandar ao mestre').click()
  const pedido = painel.getByRole('region', { name: 'Roberto: Busca obstinada' })
  await pedido.getByText('Causalidade Fortuita: DT 5 menor').waitFor()
  await foto(P, 'cenas-4-pedido')
  await botao(pedido, 'Rolar contra DT 25').click()
  await cartao(B).getByText(/−\d de Sanidade/).waitFor()
  await usar(cartao(B), 'Pensamento Ágil')
  await botao(cartao(B), 'Recapitular').click()
  await foto(B, 'cenas-5-recapitular')
  await botao(cartao(B), 'Mandar ao mestre').click()
  await botao(painel.getByRole('region', { name: 'Roberto: Recapitular' }), 'Rolar, DT 15').click()
  await esperar(P, 'recapitulou', () => window.mesaTeste.jogo.investigacao.feitos.some((f) => f.tipo === 'recapitular' && f.total !== null))
  await P.evaluate(() => { const j = window.mesaTeste.jogo; j.investigacao.imprevistos = []; j.investigacao.sorteada = 0; j.investigacao.previsto = { d: 5, quem: 0, onde: 0 }; j.investigacao.sairam = [] })
  await botao(painel, 'Sortear o evento da rodada').click()
  await botao(painel, 'Rolar por todos').click()
  await cartao(L).getByText(/(Roberto|Celeste) (passou|falhou).*(Roberto|Celeste) (passou|falhou)/).waitFor()
  conferir(true, 'o momento de tensão rola por todos')
  await botao(painel, 'Próxima rodada').click()
  await P.waitForTimeout(2500)
  const r = await recursos(bia)
  conferir(r.pe.current === 60 - 3 - 2 - 2 - 1, `os PE saíram da ficha (${r.pe.current})`)
  conferir(r.san.current < 60, 'a busca obstinada custou Sanidade')
  await P.evaluate(() => window.mesaTeste.jogo.acabarInvestigacao())
})

await parte('Perseguição e furtividade', async () => {
  await botao(painel, 'Perseguição e furtividade').click()
  await botao(painel, 'Começar').click()
  const corre = (p) => regiao(p, 'Perseguição')
  await corre(L).waitFor()
  await botao(corre(L), 'Esforço extra').click()
  await corre(L).getByLabel(/Sacrificar os Joelhos/).check()
  await botao(corre(L), 'Escolher').click()
  await botao(corre(B), 'Escolher').click()
  await esperar(P, 'escolheram', () => window.mesaTeste.jogo.tensao.atual.quem.every((q) => q.escolha))
  await botao(painel, 'Rolar a rodada').click()
  await corre(L).getByText(/Sacrificar os Joelhos; −\d de Vida/).waitFor({ state: 'attached' })
  const f = await P.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.jogo.tensao.atual.feitos)))
  conferir(f.some((x) => x.passou && x.total === null), 'passou sem rolar')
  await P.evaluate(() => window.mesaTeste.jogo.tensao.encerrar())
  await botao(painel, 'Furtividade').last().click()
  await botao(painel, 'Começar').click()
  const some = (p) => regiao(p, 'Furtividade')
  await usar(some(B), 'Sentido Premonitório')
  await some(B).getByText(/Você pressente\. Nesta rodada: O algoz/).waitFor()
  await foto(B, 'cenas-6-furtivo')
  await P.evaluate(() => (window.mesaTeste.jogo.tensao.atual.quem.forEach((q) => (q.visibilidade = 2))))
  await botao(some(L), 'Chamar atenção').click()
  await some(L).getByLabel(/Caminho para Forca/).check()
  await botao(some(L), 'Fazer').click()
  await esperar(P, 'agiu', () => window.mesaTeste.jogo.tensao.atual.quem.map((q) => q.visibilidade).sort().join() === '0,4')
  conferir(true, 'Caminho para Forca tira 2 dos outros')
  await P.waitForTimeout(2500)
  conferir((await recursos(lia)).pe.current === 60 - 2 - 1, 'os PE da Lia saíram')
  await P.evaluate(() => window.mesaTeste.jogo.tensao.encerrar())
})

await parte('Estigmado', async () => {
  await P.evaluate(async () => {
    const s = window.mesaTeste
    for (const [i, f] of [...s.fichas].entries()) await s.adicionarFicha(f, 105 + 140 * i, 105)
    s.pedirVisao({ nome: 'Visão macabra', anula: false, dt: 99, dano: '10', fichas: s.fichas.map((f) => f.id) })
  })
  const antes = await recursos(bia)
  await botao(B, /Rolar Vontade/).click()
  await botao(B, 'Perder 10 de Vida no lugar').waitFor()
  await foto(B, 'cenas-7-estigmado')
  await botao(B, 'Perder 10 de Vida no lugar').click()
  await B.getByText('Perdeu 10 de Vida.').waitFor()
  await P.waitForTimeout(3500)
  const r = await recursos(bia)
  conferir(r.san.current === antes.san.current && r.pv.current === antes.pv.current - 10, `a Vida pagou (${antes.san.current}→${r.san.current}, ${antes.pv.current}→${r.pv.current})`)
  await foto(P, 'cenas-8-mestre')
})
await acabar()
