// O que os testes de ficha têm em comum: abrir uma ficha pronta neste aparelho, no computador, no celular e
// numa tela de 360 pontos. Basta `npm run dev`, sem emuladores. `FOTO=/tmp/x` guarda as fotos; `SO=celular` roda um.
import { abrirCartao, playwright, SITE, vigiar } from './apoio.mjs'

export async function testarFicha(roteiro) {
  const { chromium, devices } = playwright()
  const navegador = await chromium.launch()
  const erros = []
  async function rodar(aparelho, opcoes) {
    const contexto = await navegador.newContext(opcoes)
    await contexto.addInitScript(() => localStorage.setItem('ficha-op:dados3d', '{"ligado":false,"som":false}'))
    const p = await contexto.newPage()
    p.setDefaultTimeout(10_000)
    vigiar(p, aparelho, erros)
    const celular = aparelho !== 'computador'
    const confere = (oque, certo) => {
      if (!certo) throw new Error(`${aparelho}: ${oque}`)
      console.log(`ok     ${aparelho}: ${oque}`)
    }
    const avisos = p.locator('.avisos')
    const naFicha = (ler) => p.evaluate(async (ler) => new Function('ficha', `return ${ler}`)((await import('/src/lib/estado.svelte.ts')).ficha), ler)
    await roteiro({
      p,
      celular,
      aparelho,
      confere,
      avisos,
      naFicha,
      botao: (name) => p.getByRole('button', { name, exact: typeof name === 'string' }),
      abrirCartao: (nome) => abrirCartao(p, nome),
      foto: async (nome) => {
        confere(`${nome} cabe na largura`, await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
        if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` })
      },
      fecharAvisos: async () => {
        while (await avisos.getByRole('button', { name: 'Fechar' }).count()) await avisos.getByRole('button', { name: 'Fechar' }).first().click()
      },
      secao: (nome) => (celular ? p.locator('.barra-partes button') : p.getByRole('tab')).filter({ hasText: nome }).click(),
      abrir: async (dados, recursos = {}) => {
        await p.goto(SITE)
        const id = await p.evaluate(
          async ([dados, recursos]) => {
            const { criarAgente } = await import('/src/lib/agentes.ts')
            const { salvarAgente } = await import('/src/lib/armazenamento.ts')
            const a = criarAgente(dados)
            for (const [k, v] of Object.entries(recursos)) a.resources[k].current = v
            await salvarAgente(a)
            return a.id
          },
          [dados, recursos],
        )
        await p.goto(`${SITE}/#/agente/${id}`)
        await p.locator(celular ? '.barra-partes' : '[role=tab]').first().waitFor()
      },
    })
    await contexto.close()
  }
  const casos = [
    ['computador', { viewport: { width: 1366, height: 860 } }],
    ['celular', { ...devices['Pixel 7'] }],
    ['pequeno', { ...devices['Pixel 7'], viewport: { width: 360, height: 640 } }],
  ].filter(([nome]) => !process.env.SO || process.env.SO === nome)
  const saidas = await Promise.allSettled(casos.map((c) => rodar(...c)))
  await navegador.close()
  const falhas = [...saidas.filter((s) => s.status === 'rejected').map((s) => s.reason?.message ?? String(s.reason)), ...erros]
  console.log(falhas.length ? `FALHOU\n${falhas.join('\n')}` : 'Tudo certo')
  process.exit(falhas.length ? 1 : 0)
}
