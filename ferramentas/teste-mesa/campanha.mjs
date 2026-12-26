// Imagem e tema da campanha: o mestre escolhe, o jogador vê (lista, página, convite e mesa). Computador e celular.
import { entrarNaConta, gravar, ler, playwright, SITE, vigiar } from './apoio.mjs'

const { chromium, devices } = playwright()
const navegador = await chromium.launch()
const erros = []
const confere = (oque, certo) => {
  if (!certo) throw new Error(oque)
  console.log(`ok     ${oque}`)
}

async function rodar(aparelho, opcoes) {
  const n = Math.random().toString(36).slice(2, 10)
  const abrir = async (papel) => {
    const p = await (await navegador.newContext({ deviceScaleFactor: 2, ...opcoes })).newPage()
    p.setDefaultTimeout(10_000)
    vigiar(p, `${aparelho} ${papel}`, erros)
    return { p, uid: await entrarNaConta(p, `${papel.toLowerCase()}-${n}@teste.com`, papel) }
  }
  const { p: mestre, uid } = await abrir('Mestre')
  const { p: jogador, uid: uidJogador } = await abrir('Jogador')
  const { p: outro } = await abrir('Convidado')
  const id = `campanha${n}`
  const mesa = `mesa${n}`.padEnd(24, 'x')
  // Campanha do jeito antigo, sem os campos novos.
  await gravar(`campanhas/${id}`, { name: 'O Segredo da Ilha', gmUid: uid, gmName: 'Mestre', members: [uidJogador], createdAt: new Date().toISOString() })
  await gravar(`campanhas/${id}/privado/convite`, { codigo: 'c'.repeat(24) })
  await gravar(`campanhas/${id}/membros/${uidJogador}`, { name: 'Jogador', convite: 'c'.repeat(24), joinedAt: new Date().toISOString() })
  await gravar(`mestres/${uid}`, { campanhas: [id], alterada: id })
  await gravar(`mesas/${mesa}`, { name: 'Teste', gmUid: uid, campaignId: id, aberta: null })

  const noMenu = async (name) => {
    await mestre.getByRole('button', { name: 'Mudar a campanha' }).click()
    await mestre.getByRole('menuitem', { name }).click()
  }
  const temaDe = (p) => p.evaluate(() => document.documentElement.dataset.tema)
  const comTema = (p, t) => p.waitForFunction((t) => document.documentElement.dataset.tema === t, t)
  const foto = async (p, nome) => {
    confere(`${aparelho}: ${nome} cabe na largura`, await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${aparelho}-${nome}.png` })
  }

  await mestre.goto(`${SITE}/#/campanha/${id}`)
  await jogador.goto(`${SITE}/#/campanha/${id}`)
  await jogador.getByRole('heading', { name: 'O Segredo da Ilha' }).waitFor()
  await mestre.getByRole('button', { name: 'Mudar a campanha' }).waitFor()
  await foto(mestre, 'antes')
  confere(`${aparelho}: jogador não tem botão de imagem nem de tema`, (await jogador.locator('.cabecalho button').count()) === 0)

  await noMenu(/^Tema da campanha/)
  await mestre.getByRole('radio', { name: /^Energia/ }).click()
  await comTema(jogador, 'energia')
  confere(`${aparelho}: o tema muda para o jogador ao vivo`, (await temaDe(mestre)) === 'energia')
  await mestre.getByRole('button', { name: 'Pronto' }).click()

  // Imagem grande e cheia de detalhe: tem de caber no limite das regras.
  const b64 = await mestre.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 2400, height: 1800 })
    const g = c.getContext('2d')
    const ceu = g.createLinearGradient(0, 0, 0, 1800)
    ceu.addColorStop(0, '#0b1030')
    ceu.addColorStop(1, '#c2557a')
    g.fillStyle = ceu
    g.fillRect(0, 0, 2400, 1800)
    for (let i = 0; i < 60_000; i++) {
      g.fillStyle = `hsl(${(i * 37) % 360} 60% ${20 + (i % 50)}%)`
      g.fillRect((i * 7919) % 2400, 1100 + ((i * 104729) % 700), 9, 9)
    }
    return c.toDataURL('image/jpeg', 0.95).split(',')[1]
  })
  await noMenu('Adicionar imagem')
  await mestre.getByLabel('Arquivo da foto').setInputFiles({ name: 'ilha.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') })
  await mestre.locator('.moldura .foto.medida').waitFor()
  await mestre.getByLabel('Afastar ou aproximar').fill('1.5')
  await foto(mestre, 'editor')
  await mestre.getByRole('button', { name: 'Salvar' }).click()
  await jogador.locator('.cabecalho .foto.medida').waitFor()
  const guardado = await ler(`campanhas/${id}`)
  const tamanho = guardado.photo.stringValue.length
  confere(`${aparelho}: imagem guardada na campanha (${Math.round(tamanho / 1000)} mil letras) e vista pelo jogador`, tamanho <= 300_000)
  await foto(mestre, 'mestre')
  await foto(jogador, 'jogador')

  await jogador.goto(`${SITE}/#/campanhas`)
  await jogador.locator('.campanha .foto.medida').waitFor()
  confere(`${aparelho}: na lista, o cartão tem o tema dela e o site continua no dele`, (await jogador.locator('.campanha').getAttribute('data-tema')) === 'energia' && (await temaDe(jogador)) === 'sangue')
  await foto(jogador, 'lista')

  await outro.goto(`${SITE}/#/convite/${id}/${'c'.repeat(24)}`)
  await outro.locator('.capa .foto.medida').waitFor()
  await comTema(outro, 'energia')
  await foto(outro, 'convite')
  await outro.getByRole('button', { name: 'Entrar na campanha' }).click()
  await outro.waitForURL(`**/#/campanha/${id}`)
  await outro.locator('.cabecalho .foto.medida').waitFor()
  await outro.waitForTimeout(300)
  confere(`${aparelho}: quem entra pelo convite continua no tema da campanha`, (await temaDe(outro)) === 'energia')

  await mestre.goto(`${SITE}/#/mesa/${mesa}`)
  await mestre.waitForFunction(() => document.querySelector('.barra.direita'))
  await comTema(mestre, 'energia')
  confere(`${aparelho}: a mesa usa o tema da campanha`, true)
  await foto(mestre, 'mesa')

  await mestre.goto(`${SITE}/#/campanha/${id}`)
  await noMenu('Mudar imagem')
  await mestre.getByRole('button', { name: 'Remover' }).click()
  await mestre.getByRole('button', { name: 'Salvar' }).click()
  await noMenu(/^Tema da campanha/)
  await mestre.getByRole('radio', { name: /^Igual ao site/ }).click()
  await comTema(outro, 'sangue')
  await outro.locator('.cabecalho .foto').waitFor({ state: 'detached' })
  confere(`${aparelho}: tirar a imagem e o tema volta ao de antes`, (await temaDe(mestre)) === 'sangue')
}

await Promise.all([rodar('computador', { viewport: { width: 1280, height: 800 } }), rodar('celular', devices['Pixel 7'])])
if (erros.length) throw new Error(erros.join('\n'))
await navegador.close()
