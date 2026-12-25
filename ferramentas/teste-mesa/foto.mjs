// Foto do agente: enquadrar pelo cartão e pela ficha, trocar, cancelar e remover. No computador e no celular.
import { entrarNaConta, playwright, SITE, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []
const confere = (oque, certo) => {
  if (!certo) throw new Error(oque)
  console.log(`ok     ${oque}`)
}

for (const [aparelho, opcoes] of Object.entries({ computador: { viewport: { width: 1280, height: 800 } }, celular: devices['Pixel 7'] })) {
  const p = await (await navegador.newContext(opcoes)).newPage()
  vigiar(p, aparelho, erros)
  const foto = (sufixo) => process.env.FOTO && p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${sufixo}.png` })
  await entrarNaConta(p, `foto-${aparelho}-${Date.now()}@teste.com`, 'Foto')
  await p.getByRole('button', { name: 'Na conta' }).click() // espera o login voltar
  // Rosto desenhado na metade de baixo de uma imagem quadrada, como na ficha que motivou o pedido.
  const id = await p.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 320, height: 320 })
    const x = c.getContext('2d')
    const pinta = (cor, ...r) => ((x.fillStyle = cor), x.beginPath(), x.ellipse(...r, 0, 0, 7), x.fill())
    x.fillStyle = '#234'
    x.fillRect(0, 0, 320, 320)
    pinta('#db7', 160, 130, 110, 110)
    pinta('#fca', 160, 200, 75, 95)
    pinta('#222', 130, 190, 9, 9)
    pinta('#222', 190, 190, 9, 9)
    pinta('#a33', 160, 245, 26, 9)
    const { criarAgente } = await import('/src/lib/agentes.ts')
    const { armazenamentoNuvemDaConta } = await import('/src/lib/conta.svelte.ts')
    const a = criarAgente({ info: { name: 'Celeste', photoUrl: c.toDataURL() }, abilities: [{ title: 'Com imagem', image: c.toDataURL() }] })
    await (await armazenamentoNuvemDaConta()).salvar(a)
    return a.id
  })
  await p.reload()
  const capa = p.locator('.capa .foto')
  await capa.waitFor()
  await foto('antes')
  const posicao = (l) => l.evaluate((e) => getComputedStyle(e).objectPosition.split(' ').map(parseFloat))
  confere(`${aparelho}: sem ajuste, igual a antes`, (await posicao(capa)).join() === '50,25')

  const tamanhos = async () => ({ foto: await capa.boundingBox(), capa: await p.locator('.capa .quadro').boundingBox() })

  const abrir = async () => {
    await p.getByRole('button', { name: 'Mais opções de Celeste' }).click()
    await p.getByRole('menuitem', { name: 'Ajustar foto' }).click()
    await p.locator('.moldura .foto').waitFor()
  }
  const arrastar = async (dy) => {
    const b = await p.locator('.moldura').boundingBox()
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x, y + dy, { steps: 5 })
    await p.mouse.up()
  }
  await abrir()
  await arrastar(-60)
  await p.getByRole('button', { name: 'Cancelar' }).click()
  confere(`${aparelho}: cancelar não muda nada`, (await posicao(capa))[1] === 25)
  await abrir()
  await arrastar(-70)
  await p.getByRole('slider', { name: 'Afastar ou aproximar' }).fill('1.2')
  await foto('editor')
  await p.getByRole('button', { name: 'Salvar' }).click()
  await p.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('.capa .foto')).objectPosition.split(' ')[1]) > 50)
  await p.reload()
  await capa.waitFor()
  const [, y] = await posicao(capa)
  confere(`${aparelho}: enquadramento guardado na conta (${Math.round(y)}%)`, y > 50 && Math.abs((await tamanhos()).foto.width / (await tamanhos()).capa.width - 1.2) < 0.02)
  confere(
    `${aparelho}: as outras imagens da ficha continuam`,
    await p.evaluate(async (id) => {
      const { armazenamentoNuvemDaConta } = await import('/src/lib/conta.svelte.ts')
      return (await (await armazenamentoNuvemDaConta()).obter(id)).abilities[0].image.startsWith('data:image/')
    }, id),
  )
  await foto('depois')

  // Afastar tudo: a foto inteira cabe no cartão.
  await abrir()
  await p.getByRole('slider', { name: 'Afastar ou aproximar' }).fill('0')
  await foto('editor-longe')
  await p.getByRole('button', { name: 'Salvar' }).click()
  await p.locator('.capa .fundo').waitFor()
  await p.reload()
  await p.locator('.capa .fundo').waitFor()
  await p.waitForFunction(() => document.querySelector('.capa .foto.medida'))
  const t = await tamanhos()
  confere(
    `${aparelho}: afastada, a foto inteira aparece`,
    Math.abs(t.foto.height - t.capa.height) < 1 && Math.abs(t.foto.width - t.foto.height) < 1 && t.foto.x >= t.capa.x - 1 && t.foto.x + t.foto.width <= t.capa.x + t.capa.width + 1,
  )
  await foto('longe')

  await p.getByRole('link', { name: 'Abrir ficha' }).click()
  const naFicha = p.getByAltText('Foto do agente')
  await naFicha.waitFor()
  await foto('ficha')
  const lapis = p.locator('.foto-area .editar')
  const [f, l] = [await p.locator('.foto').boundingBox(), await lapis.boundingBox()]
  confere(`${aparelho}: o lápis fica fora da foto`, l.x >= f.x + f.width - 1)
  confere(`${aparelho}: nada escrito por cima da foto`, !(await p.getByText('Remover', { exact: true }).filter({ visible: true }).count()))
  await lapis.click()
  await p.getByRole('dialog').getByRole('button', { name: 'Remover' }).click()
  await p.getByRole('button', { name: 'Salvar' }).click()
  await p.getByText('+ Foto').waitFor()
  await p.getByText('+ Foto').click()
  await p.getByLabel('Arquivo da foto').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') })
  await p.locator('.moldura .foto').waitFor()
  await p.getByRole('button', { name: 'Salvar' }).click()
  await naFicha.waitFor()
  confere(`${aparelho}: remover e escolher outra foto`, true)
}
if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
