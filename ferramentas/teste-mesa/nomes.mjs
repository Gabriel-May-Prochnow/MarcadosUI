// Nomes de itens, ataques, poderes e rituais: sempre inteiros, em até 3 linhas no celular (LIMITE_NOME em regras.ts).
// O nome com mais de 60 letras, de antes do limite, também aparece inteiro. FOTO=caminho guarda as telas.
import { playwright, SITE, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []
const confere = (oque, certo) => {
  if (!certo) throw new Error(oque)
  console.log(`ok     ${oque}`)
}
const LIMITE = 'Espingarda Ritualística Amaldiçoada do Guardião Desconhecido' // 60 letras
const ANTIGO = `${LIMITE} que Veio do Outro Lado da Membrana`
if (LIMITE.length !== 60) throw new Error(`O nome de teste tem ${LIMITE.length} letras`)

async function rodar(largura) {
  const { defaultBrowserType: _, ...pixel } = devices['Pixel 7']
  const celular = largura <= 760
  const p = await (await navegador.newContext(celular ? { ...pixel, viewport: { width: largura, height: 900 } } : { viewport: { width: largura, height: 900 } })).newPage()
  p.setDefaultTimeout(10_000)
  vigiar(p, String(largura), erros)
  await p.goto(SITE)
  await p.waitForFunction(() => window.entrarTeste)
  const id = await p.evaluate(async ([limite, antigo]) => {
    const { criarAgente } = await import('/src/lib/agentes.ts')
    const { salvarAgente } = await import('/src/lib/armazenamento.ts')
    const { novaArma } = await import('/src/lib/esquema.ts')
    const mod = (n) => Array.from({ length: n }, (_, i) => ({ name: `Mod ${i + 1}` }))
    const arma = (name, damage, mods) => ({ name, kind: 'arma', equipped: true, category: 4, mods: mod(mods), weapon: { ...novaArma(), damage } })
    const a = criarAgente({
      info: { name: 'Celeste', class: 'Ocultista', classCalc: 'Ocultista' },
      nex: 50,
      inventory: {
        items: [
          arma('Desert Eagle', '3d8', 2),
          arma('Florete Libertador', '1d6', 6),
          arma(limite, '10d12', 10),
          { name: 'Isqueiro', spaces: 0.5 },
          { name: limite.toUpperCase(), qty: 12 },
          { name: 'Utensílio de Fortitude Aprimorado', category: 2, mods: mod(1) },
          { name: 'Utensílio de Vontade Aprimorado', category: 2, mods: mod(1) },
          { name: antigo },
        ],
      },
      attacks: [
        { name: 'Faca', damage: '1d4' },
        { name: 'Florete Libertador de Almas', damage: '1d6', critMargin: 18, critMult: 3 },
        { name: limite, damage: '10d12' },
      ],
      abilities: [{ title: 'NEX 40% - Especialista em Armas Improvisadas', cost: 2 }, { title: limite, cost: 10, element: 'Conhecimento' }],
      rituals: { list: [{ name: 'Passagem de Conhecimento Expandido', element: 'Conhecimento' }, { name: limite, element: 'Sangue' }] },
    })
    await salvarAgente(a)
    return a.id
  }, [LIMITE, ANTIGO])
  await p.goto(`${SITE}/#/agente/${id}`)
  const secao = (nome) => (celular ? p.locator('.barra-partes button') : p.getByRole('tab')).filter({ hasText: nome }).click()

  for (const [nome, quantos] of [['Combate', 3], [/Poderes|Habilidades/, 2], ['Rituais', 2], [/Itens|Inventário/, 8]]) {
    await secao(nome)
    await p.locator('.card .titulo').nth(quantos - 1).waitFor()
    const titulos = await p.locator('.card .titulo').evaluateAll((l) =>
      l.map((e) => {
        const faixa = document.createRange()
        faixa.selectNodeContents(e.firstChild.nodeType === 3 ? e.firstChild : [...e.childNodes].find((n) => n.nodeType === 3 && n.data.trim()))
        const linhas = new Set([...faixa.getClientRects()].map((r) => Math.round(r.top))).size
        const caixa = e.getBoundingClientRect()
        const cartao = e.closest('.card').getBoundingClientRect()
        const f = faixa.getBoundingClientRect()
        const inteiro = getComputedStyle(e).textOverflow !== 'ellipsis' && f.right <= cartao.right && f.bottom <= cartao.bottom && e.scrollWidth <= Math.ceil(caixa.width)
        // Nada por cima do nome.
        const extra = e.closest('.topo').querySelector('.extra')?.getBoundingClientRect()
        const livre = !extra || extra.left >= f.right || extra.top >= f.bottom - 1 || extra.bottom <= f.top
        return { texto: faixa.toString(), linhas, inteiro, livre }
      }),
    )
    for (const t of titulos) if (!t.inteiro || !t.livre || (t.texto.length <= 66 && t.linhas > 3)) throw new Error(`${largura} ${nome}: ${JSON.stringify(t)}`)
    confere(`${largura} ${nome}: ${titulos.length} nomes inteiros (linhas: ${titulos.map((t) => t.linhas).join(' ')})`, titulos.length === quantos)
    confere(`${largura} ${nome}: cabe na largura`, await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${largura}-${String(nome).replace(/\W.*/, '') || String(nome).slice(1, 6)}.png`, fullPage: celular })
  }

  // Ao escrever, para em 60; um nome antigo e maior abre inteiro e continua salvo.
  await p.locator('.card .alternar').filter({ hasText: 'Outro Lado da Membrana' }).click()
  await p.getByRole('button', { name: 'Editar', exact: true }).click()
  const campo = p.locator('#form-item input').first()
  confere(`${largura}: o nome antigo abre inteiro para editar`, (await campo.inputValue()) === ANTIGO)
  await p.locator('button[form="form-item"], #form-item button[type=submit]').first().click()
  await p.locator('#form-item').waitFor({ state: 'detached' })
  confere(`${largura}: salvar sem mexer não corta o nome antigo`, await p.locator('.card .titulo').filter({ hasText: ANTIGO }).count())
  await p.getByRole('button', { name: 'Editar', exact: true }).click()
  await campo.fill('')
  await campo.pressSequentially('x'.repeat(70))
  confere(`${largura}: ao escrever, para em 60 letras`, (await campo.inputValue()).length === 60)
}

for (const largura of (process.env.LARGURAS ?? '448,412,384,360,1280').split(',').map(Number)) await rodar(largura)
if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
