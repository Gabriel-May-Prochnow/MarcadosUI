// Listas de músicas da mesa: passagem suave, música da cena e do combate, grupo dividido, tema de um
// personagem e YouTube (de mentira). Com emuladores. `node musicas.mjs /tmp/fotos` guarda as telas.
import { readFileSync } from 'node:fs'
import { abrirJogador, abrirMestre, entrarNaConta, esperar, gravar, playwright } from './apoio.mjs'
import { espiarSons, quadroDe, som, wav, youtubeDeMentira } from './apoio-som.mjs'

const pasta = process.argv[2]
const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const m = await abrirMestre(navegador, { erros })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina
const B = (await abrirJogador(navegador, m.codigo, 'Beto', { erros, opcoes: pw.devices['Pixel 7'] })).pagina
for (const p of [P, A, B]) {
  p.setDefaultTimeout(6000)
  await youtubeDeMentira(p)
  await p.evaluate(espiarSons)
}
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const foto = async (p, nome) => pasta && (await p.screenshot({ path: `${pasta}/${nome}.png` }))
/** Duração (arredondada) das músicas que se ouvem. */
const ouve = (p) => p.evaluate(() => window.sons.filter((s) => !s.paused && s.volume > 0).map((s) => Math.round(s.duration)))
const espera = (p, oque, duracoes, tempo = 9000) => esperar(p, oque, (d) => { const l = window.sons.filter((s) => !s.paused).map((s) => Math.round(s.duration)); return JSON.stringify(l) === JSON.stringify(d) }, duracoes, tempo).then(() => conferir(true, oque), (e) => conferir(false, e.message))
const criar = async (nome) => {
  await botao('Nova lista').click()
  await P.locator('dialog input').fill(nome)
  await botao('Criar').click()
}
const combate = (ligar) => P.evaluate((ligar) => {
  const s = window.mesaTeste
  if (ligar) s.alterar((c) => (c.iniciativa = { rodada: 1, vez: c.tokens[0].id, ordem: [{ id: c.tokens[0].id, valor: 10 }] }))
  else s.encerrarCombate()
}, ligar)

try {
  await P.evaluate(() => window.mesaTeste.adicionarToken({ nome: 'Capanga' }, 100, 100))
  await P.keyboard.press('n')
  await botao('Listas de músicas').click()
  await criar('Investigação')
  await P.getByLabel('Escolher músicas para Investigação').setInputFiles([som('Chuva', 14, 200), som('Corredor', 25, 300)])
  await P.getByText('2 músicas').waitFor()
  await criar('Luta')
  await P.getByLabel('Escolher músicas para Luta').setInputFiles([som('Tambores', 40, 100)])
  await P.getByText('1 música', { exact: true }).waitFor()
  await foto(P, 'listas')

  await botao('Tocar a lista Investigação').click()
  await espera(A, 'a jogadora ouve a primeira', [14])
  await espera(B, 'no celular também', [14])
  await esperar(A, 'a música aparece aos poucos', () => window.sons[0].volume > 0.55)
  await esperar(A, 'a próxima já chegou antes de começar', () => Object.keys(window.mesaTeste.imagens).length === 2)
  await esperar(A, 'as duas se cruzam', () => { const l = window.sons.filter((s) => !s.paused); return l.length === 2 && l[0].volume < 0.45 && l[1].volume > 0.1 }, null, 14_000)
  conferir(true, 'uma some enquanto a outra aparece')
  await espera(A, 'fica só a segunda', [25])
  await botao('Próxima').click()
  await espera(A, 'Próxima volta ao começo da lista', [14])

  await P.getByLabel('No combate, em qualquer cena').selectOption({ label: 'Luta' })
  await P.getByLabel('Nesta cena toca').selectOption({ label: 'Investigação' })
  await P.waitForTimeout(300)
  conferir((await ouve(A)).join() === '14', 'escolher a que já toca não recomeça')
  await combate(true)
  await espera(A, 'começou o combate, toca a do combate', [40])
  conferir(await A.evaluate(() => window.sons.at(-1).loop), 'música sozinha na lista repete')
  await combate(false)
  await espera(A, 'acabou, volta a da cena', [14])

  // Grupo dividido: cada um ouve a da própria cena.
  await P.evaluate(async () => {
    const s = window.mesaTeste
    const daqui = s.cenaId
    await s.criarCena('Porão')
    await s.escolherMusicaDaCena(s.musicas.listas.find((l) => l.nome === 'Luta').id)
    const la = s.cenaId
    await s.trocarCena(daqui)
    await s.mandarPara(['Beto'], la)
  })
  await espera(B, 'quem foi para o porão ouve a de lá', [40])
  conferir((await ouve(A)).join() === '14', 'quem ficou continua ouvindo a de cá')
  await P.evaluate(() => window.mesaTeste.juntarGrupo(100, 100))
  await espera(B, 'juntou o grupo, todos ouvem a mesma', [14])
  await foto(P, 'tocando')

  // Tema de um personagem, com a ficha na conta.
  const pessoa = await (await navegador.newContext()).newPage()
  const uid = await entrarNaConta(pessoa, `bia-${m.campanha}@teste.com`, 'Bia')
  const [base] = JSON.parse(readFileSync(new URL('../../exemplos/agente-exemplo.json', import.meta.url), 'utf8')).agentes
  const ficha = `ficha-${m.campanha}`
  const ref = 'a'.repeat(32)
  await gravar(`campanhas/${m.campanha}`, { name: 'Teste', gmUid: m.uid, gmName: 'Mestre', members: [uid], createdAt: new Date().toISOString() })
  await gravar(`agentes/${ficha}`, { json: JSON.stringify({ ...base, id: ficha, info: { ...base.info, name: 'Roberto' }, music: { name: 'Tema', clip: `nuvem-imagem:${ref}`, spotify: '', youtube: '' } }), name: 'Roberto', ownerName: 'Bia', updatedAt: new Date().toISOString(), version: 1, ownerId: uid, campaignId: m.campanha, private: false, gmCanEdit: true, anyoneCanEdit: false })
  await gravar(`agentes/${ficha}/imagens/${ref}`, { dados: `data:audio/wav;base64,${wav(7, 500).toString('base64')}` })
  await esperar(P, 'a ficha chegou', () => window.mesaTeste.fichas.length === 1)
  await P.evaluate(() => window.mesaTeste.adicionarFicha(window.mesaTeste.fichas[0], 300, 200))
  await P.evaluate(() => window.mesaTeste.musicas.tocarTema(window.mesaTeste.fichas[0].id))
  await esperar(A, 'o tema toca por cima, e a música fica baixinha', () => { const l = window.sons.filter((s) => !s.paused); return l.some((s) => Math.round(s.duration) === 7 && s.volume > 0.7) && l.some((s) => s.volume > 0 && s.volume < 0.12) })
  conferir(true, 'o tema toca por cima, e a música fica baixinha')
  await esperar(A, 'o tema acaba e a música volta', () => { const l = window.sons.filter((s) => !s.paused); return l.length === 1 && l[0].volume > 0.55 }, null, 13_000)
  conferir(true, 'o tema acaba sozinho e a música volta')

  // Pelo cartão do token e no acerto crítico.
  await P.keyboard.press('Escape')
  const ponto = await P.evaluate(() => {
    const t = window.mesaTeste.cena.tokens.find((t) => t.fichaId)
    const m = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    return [t.x * m.a + m.e, t.y * m.d + m.f]
  })
  await P.mouse.click(...ponto)
  await botao('Tocar o tema para todos').click()
  await botao('Parar o tema').click()
  await esperar(A, 'parou o tema', () => window.mesaTeste.sons.every((s) => s.papel !== 'tema'))
  conferir(true, 'o cartão do token toca e para o tema')
  const critico = () => P.evaluate((sheetId) => window.mesaTeste.receberRolagem({ id: Math.random(), kind: 'attack', characterName: 'Roberto', label: 'Faca', sheetId, dice: [], detail: '', total: 20, attack: 20, damage: null, critical: true }), ficha)
  await critico()
  await A.waitForTimeout(500)
  conferir(await A.evaluate(() => window.mesaTeste.sons.every((s) => s.papel !== 'tema')), 'crítico sem a opção ligada não toca nada')
  await P.evaluate(() => window.mesaTeste.musicas.mudarTemaNoCritico(true))
  await critico()
  await esperar(A, 'o crítico toca o tema', () => window.mesaTeste.sons.some((s) => s.papel === 'tema'))
  conferir(true, 'ligada, o acerto crítico toca o tema')

  // Recarregar a página do mestre: a música da cena volta sozinha.
  await P.reload()
  await esperar(P, 'a mesa voltou', () => window.mesaTeste?.musicas?.daqui, null, 20_000)
  conferir(true, 'o mestre recarregou e a música da cena voltou')
  await esperar(A, 'a jogadora voltou', () => window.mesaTeste.situacao === 'conectado' && window.sons.filter((s) => !s.paused).length === 1, null, 40_000)

  // YouTube.
  if (!(await botao('Listas de músicas').count())) await P.keyboard.press('n')
  await botao('Do YouTube').click()
  await P.locator('dialog input').fill('https://www.youtube.com/playlist?list=PLabcdefghijkl-123')
  await botao('Continuar').click()
  await P.locator('dialog input').fill('Trilha do vídeo')
  await botao('Adicionar').click()
  await botao('Tocar a lista Trilha do vídeo').click()
  for (const p of [P, A, B]) await p.locator('iframe[title="Vídeo do YouTube"]').waitFor()
  await espera(A, 'o vídeo entra no lugar da música', [])
  const la = (p) => quadroDe(p).evaluate(() => ({ ...window.video }))
  await A.waitForTimeout(1200)
  await quadroDe(P).evaluate(() => Object.assign(window.video, { currentTime: 100 }))
  await A.waitForTimeout(1500)
  conferir(Math.abs((await la(A)).currentTime - (await la(P)).currentTime) < 4, 'o mestre pula para a frente, e a jogadora vai junto')
  await quadroDe(P).evaluate(() => Object.assign(window.video, { playlistIndex: 2, currentTime: 0 }))
  await A.waitForTimeout(1000)
  conferir((await la(A)).playlistIndex === 2, 'muda de vídeo para todos')
  await quadroDe(P).evaluate(() => (window.video.playerState = 2))
  await A.waitForTimeout(1000)
  conferir((await la(A)).playerState === 2 && (await la(B)).playerState === 2, 'pausa para todos')
  await foto(P, 'youtube-mestre')
  await foto(B, 'youtube-celular')
  await botao('Fechar o vídeo só para mim', B).click()
  await botao('Ouvir a música da mesa', B).waitFor()
  conferir((await la(A)).playerState === 2, 'fechar vale só para quem fechou')
  await botao('Parar a lista Trilha do vídeo').click()
  await A.locator('iframe').waitFor({ state: 'detached' })

  // Cópia de segurança.
  const copia = await P.evaluate(async () => {
    const { lerCopia } = await import('/src/lib/mesa/copia.ts')
    const c = await lerCopia(await window.mesaTeste.copiaDeSeguranca())
    return [c.listas.length, !!c.musicaCombate, c.cenas.filter((x) => x.musica).length]
  })
  conferir(copia.join() === '3,true,2', 'as listas vão na cópia da mesa')
} catch (e) {
  conferir(false, e.message.split('\n').slice(0, 4).join(' '))
  if (pasta) for (const [p, n] of [[P, 'mestre'], [A, 'ana'], [B, 'beto']]) await p.screenshot({ path: `${pasta}/falha-${n}.png` })
}
await navegador.close()
if (erros.length) falhas.push(...erros)
console.log(falhas.length ? `musicas: ${falhas.length} falha(s)\n${falhas.join('\n')}` : 'musicas: ok')
process.exit(falhas.length ? 1 : 0)
