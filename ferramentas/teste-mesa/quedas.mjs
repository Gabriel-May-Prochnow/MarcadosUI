// Saídas e quedas: quem fecha a página some na hora; quem cai de repente aparece "sem sinal" até voltar ou
// sair da lista. Fechar o contexto sem aviso é, para o outro lado, igual a ficar sem internet.
// Pasta para as fotos em argv[2]. Sai com erro se algo falhar.
import { abrirJogador, abrirMestre, esperar, playwright, SITE } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const falhas = []
const erros = []
const conferir = (certo, oque) => {
  if (!certo) throw new Error(oque)
}
const foto = async (nome, p) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })

/** Mestre e Ana na mesa, com um token dela. */
async function montar() {
  const m = await abrirMestre(navegador, { erros })
  const ana = await abrirJogador(navegador, m.codigo, 'Ana', { erros })
  await m.pagina.evaluate(async () => {
    const s = window.mesaTeste
    const id = await s.adicionarToken({ nome: 'Ana' }, 300, 300)
    s.alterar((c) => (c.tokens.find((t) => t.id === id).dono = 'Ana'))
  })
  await esperar(ana.pagina, 'token da Ana', () => window.mesaTeste.podeMover(window.mesaTeste.cena.tokens[0] ?? {}))
  return { m, mestre: m.pagina, ana, codigo: m.codigo }
}
const lista = (p) => p.evaluate(() => [...window.mesaTeste.pessoas].join())

const casos = {
  'jogador cai de repente: sem sinal e depois fora da lista': async () => {
    const { mestre, ana } = await montar()
    await mestre.getByRole('button', { name: 'Quem está na mesa' }).click()
    await ana.contexto.close()
    await esperar(mestre, 'Ana sem sinal', () => window.mesaTeste.semSinal.join() === 'Ana', null, 12_000)
    conferir((await lista(mestre)) === 'Ana', 'Ana continua na lista enquanto pode voltar')
    await mestre.locator('.quem').getByText('(sem sinal)').waitFor()
    await foto('sem-sinal', mestre)
    await esperar(mestre, 'Ana fora da lista', () => !window.mesaTeste.pessoas.length && !window.mesaTeste.semSinal.length, null, 20_000)
  },
  'cai e abre de novo: o nome repetido sai logo': async () => {
    const { mestre, ana, codigo } = await montar()
    await ana.contexto.close()
    const nova = await abrirJogador(navegador, codigo, 'Ana', { erros })
    await esperar(mestre, 'uma Ana só', () => window.mesaTeste.pessoas.join() === 'Ana', null, 10_000)
    await mestre.waitForTimeout(1000)
    conferir(await nova.pagina.evaluate(() => window.mesaTeste.situacao === 'conectado'), 'a Ana nova continua')
  },
  'dois aparelhos com o mesmo nome continuam os dois': async () => {
    const { mestre, codigo } = await montar()
    await abrirJogador(navegador, codigo, 'Ana', { erros })
    await mestre.waitForTimeout(9000)
    conferir((await lista(mestre)) === 'Ana,Ana', `na lista: ${await lista(mestre)}`)
  },
  'mestre fecha a página e volta': async () => {
    const { m, mestre, ana } = await montar()
    const p = ana.pagina
    await mestre.close({ runBeforeUnload: true })
    await esperar(p, 'aviso na hora', () => window.mesaTeste.mestreSaiu, null, 2000)
    await p.getByText('O mestre saiu da mesa').waitFor()
    await foto('mestre-saiu', p)
    // Voltar à página ou à internet não gasta tentativa com uma mesa fechada.
    await p.evaluate(() => dispatchEvent(new Event('online')))
    await p.waitForTimeout(3000)
    conferir(await p.evaluate(() => window.mesaTeste.mestreSaiu && !window.mesaTeste.ligacao), 'espera parado')
    conferir((await p.locator('[data-token]').count()) === 1, 'o mapa continua na tela')
    const outra = await m.contexto.newPage()
    await outra.goto(`${SITE}/#/mesa/${m.codigo}`)
    await esperar(p, 'de volta', () => window.mesaTeste.situacao === 'conectado' && !window.mesaTeste.mestreSaiu, null, 20_000)
    await outra.reload()
    await esperar(outra, 'Ana de volta depois de recarregar', () => window.mesaTeste?.mestre && window.mesaTeste.pessoas.join() === 'Ana', null, 20_000)
  },
  'mestre cai de repente: o token fica seguro': async () => {
    const { m, ana } = await montar()
    const p = ana.pagina
    await m.contexto.close()
    await esperar(p, 'sem sinal', () => window.mesaTeste.semSinal, null, 12_000)
    await p.getByText('Sem sinal do mestre').waitFor()
    await foto('jogador-sem-sinal', p)
    const x = () => p.evaluate(() => window.mesaTeste.cena.tokens[0].x)
    const antes = await x()
    await p.evaluate(() => window.mesaTeste.passo(window.mesaTeste.cena.tokens[0].id, 1, 0))
    conferir((await x()) === antes, 'o token não anda sem sinal')
    await esperar(p, 'tentando voltar', () => window.mesaTeste.reconectando && !window.mesaTeste.semSinal, null, 15_000)
  },
}

await Promise.all(
  Object.entries(casos).map(async ([nome, fazer]) => {
    try {
      await fazer()
      console.log(`ok     ${nome}`)
    } catch (e) {
      falhas.push(nome)
      console.log(`FALHOU ${nome}: ${e.message.split('\n')[0]}`)
    }
  }),
)
// O aviso de duas pessoas com o mesmo nome é esperado no teste dos dois aparelhos.
const inesperados = erros.filter((e) => !/As duas controlam os mesmos tokens/.test(e))
if (inesperados.length) console.log(`Erros no console:\n${inesperados.join('\n')}`)
await navegador.close()
process.exit(falhas.length || inesperados.length ? 1 : 0)
