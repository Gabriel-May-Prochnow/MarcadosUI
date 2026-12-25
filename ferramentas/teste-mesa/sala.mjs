// Sessão da mesa com mestre e jogadores de verdade: conexão que cai e volta, cenas trocadas no meio de
// um movimento, grupo de tokens, pausa, segunda janela, link novo e cena salva com defeito.
// Mostra todos os casos que falharem e sai com erro.
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright, SITE } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const falhas = []
const so = process.argv[2]
async function caso(nome, fazer) {
  if (so && !nome.includes(so)) return
  const inicio = Date.now()
  try {
    await fazer()
    console.log(`ok     ${nome} (${Date.now() - inicio} ms)`)
  } catch (e) {
    falhas.push(nome)
    console.log(`FALHOU ${nome}: ${e.message.split('\n')[0]}`)
  }
}
const igual = (oque, a, b) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${oque}: ${JSON.stringify(a)} em vez de ${JSON.stringify(b)}`)
}
const posicao = (p, i = 0) => p.evaluate((i) => (({ x, y }) => ({ x, y }))(window.mesaTeste.cena.tokens[i]), i)
const token = (p, nome, x, y, muda = {}) =>
  p.evaluate(async ([nome, x, y, muda]) => {
    const s = window.mesaTeste
    const id = await s.adicionarToken({ nome }, x, y)
    s.alterar((c) => Object.assign(c.tokens.find((t) => t.id === id), muda))
    return id
  }, [nome, x, y, muda])

/** Mesa nova com a Ana (e mais quem for pedido) já conectada. */
async function montar(nomes = ['Ana']) {
  const m = await abrirMestre(navegador)
  const jogadores = await Promise.all(nomes.map((n) => abrirJogador(navegador, m.codigo, n)))
  return { m, mestre: m.pagina, jogadores, ana: jogadores[0]?.pagina, fim: () => Promise.all([m, ...jogadores].map((x) => x.contexto.close())) }
}

const casos = [
  ['desenho comprido do jogador chega', async () => {
    const { mestre, ana, fim } = await montar()
    await mestre.evaluate(() => window.mesaTeste.mudarJogadoresDesenham(true))
    await ana.evaluate(() => window.mesaTeste.desenhar(Array.from({ length: 1200 }, (_, i) => 10_000 + i), 5, '#ffffff'))
    await esperar(ana, 'desenho de volta', () => window.mesaTeste.cena.desenhos[0]?.pontos.length === 1200, null, 3000)
    await fim()
  }],
  ['movimento durante a troca de cena não se perde', async () => {
    const { mestre, ana, fim } = await montar()
    const id = await token(mestre, 'Ana', 300, 300, { dono: 'Ana' })
    await esperar(ana, 'token', () => window.mesaTeste.podeMover(window.mesaTeste.cena.tokens[0] ?? {}))
    await mestre.evaluate(async () => {
      const s = window.mesaTeste
      const original = s.carregarImagens
      s.carregarImagens = async (h) => (await original.call(s, h), await new Promise((ok) => setTimeout(ok, 400)))
      window.ida = s.criarCena('Outra')
    })
    await ana.evaluate((id) => window.mesaTeste.passo(id, 1, 0), id)
    await mestre.evaluate(() => window.ida)
    // E na volta para a cena que os jogadores veem.
    await mestre.evaluate(() => void (window.volta = window.mesaTeste.trocarCena(window.mesaTeste.cenaNoArId)))
    await ana.evaluate((id) => window.mesaTeste.passo(id, 1, 0), id)
    await mestre.evaluate(() => window.volta)
    await mestre.waitForTimeout(300)
    igual('dois quadrados', (await posicao(mestre)).x, 315 + 140)
    igual('jogador igual', await posicao(ana), await posicao(mestre))
    await fim()
  }],
  ['cena salva com defeito não impede a mesa de abrir', async () => {
    const { m, mestre, fim } = await montar([])
    await token(mestre, 'Bom', 300, 300)
    await token(mestre, 'Ruim', 500, 300)
    await mestre.waitForTimeout(600)
    await mestre.evaluate(async () => {
      const db = await new Promise((ok) => (indexedDB.open('marcados-mesa').onsuccess = (e) => ok(e.target.result)))
      const loja = db.transaction('cenas', 'readwrite').objectStore('cenas')
      const c = await new Promise((ok) => (loja.getAll().onsuccess = (e) => ok(e.target.result[0])))
      c.cena.tokens[1].cor = 'azul'
      c.cena.efeitos.push({ id: 'e', tipo: 'circulo', cor: '#ffffff', x: 1, y: 1, x2: 9e9, y2: 1 })
      await new Promise((ok) => (loja.put(c).onsuccess = ok))
    })
    await mestre.reload()
    await esperar(mestre, 'mesa aberta', () => window.mesaTeste?.cena.tokens.length >= 1)
    igual('tokens', await mestre.evaluate(() => window.mesaTeste.cena.tokens.map((t) => t.nome)), ['Bom'])
    igual('área encurtada', await mestre.evaluate(() => window.mesaTeste.cena.efeitos.length), 1)
    void m
    await fim()
  }],
  ['área enorme não trava a mesa dos jogadores', async () => {
    const { mestre, ana, fim } = await montar()
    await mestre.evaluate(() => window.mesaTeste.alterar((c) => c.efeitos.push({ id: 'e', tipo: 'cone', cor: '#ffffff', x: 100, y: 100, x2: 9_000_000, y2: 4_500_050 })))
    await token(mestre, 'Depois', 300, 300)
    await esperar(ana, 'token criado depois', () => window.mesaTeste.cena.tokens.length === 1, null, 3000)
    igual('dentro do limite no mestre', await mestre.evaluate(() => window.mesaTeste.cena.efeitos[0].x2 <= 100_000), true)
    await fim()
  }],
  ['quem fecha a página sai da lista logo', async () => {
    const { mestre, ana, fim } = await montar()
    await esperar(mestre, 'Ana na lista', () => window.mesaTeste.pessoas.length === 1)
    await ana.goto('about:blank')
    await esperar(mestre, 'lista vazia', () => window.mesaTeste.pessoas.length === 0, null, 3000)
    await fim()
  }],
  ['reconexão não deixa o nome repetido', async () => {
    const { mestre, ana, fim } = await montar()
    await ana.evaluate(() => {
      const s = window.mesaTeste
      s.ligacao.fechar = () => {}
      s.conectar()
    })
    await esperar(ana, 'reconectada', () => window.mesaTeste.situacao === 'conectado')
    await mestre.waitForTimeout(500)
    igual('pessoas', await mestre.evaluate(() => [...window.mesaTeste.pessoas]), ['Ana'])
    await fim()
  }],
  ['depois de falhar, volta sozinho com a internet e com o mapa na tela', async () => {
    const { mestre, ana, fim } = await montar()
    await token(mestre, 'Ana', 300, 300, { dono: 'Ana' })
    await esperar(ana, 'token', () => window.mesaTeste.cena.tokens.length === 1)
    await ana.evaluate(() => {
      window.mesaTeste.falhas = 2
      window.mesaTeste.ligacao.pc.close()
      window.mesaTeste.ligacao.fechar()
    })
    await esperar(ana, 'falha', () => window.mesaTeste.situacao === 'falhou')
    igual('mapa na tela', await ana.locator('[data-token]').count(), 1)
    igual('não move sem conexão', await ana.evaluate(() => window.mesaTeste.podeMover(window.mesaTeste.cena.tokens[0])), false)
    await ana.evaluate(() => dispatchEvent(new Event('online')))
    await esperar(ana, 'de volta', () => window.mesaTeste.situacao === 'conectado')
    await fim()
  }],
  ['grupo com token preso em outro anda junto, sem escorregar', async () => {
    const { mestre, ana, fim } = await montar()
    const carona = await token(mestre, 'Carona', 300, 300, { dono: 'Ana' })
    const cavalo = await token(mestre, 'Cavalo', 510, 300, { dono: 'Ana' })
    await mestre.evaluate(([a, b]) => window.mesaTeste.alterar((c) => (c.tokens.find((t) => t.id === a).presoA = b)), [carona, cavalo])
    await esperar(ana, 'tokens', () => window.mesaTeste.cena.tokens.filter((t) => window.mesaTeste.podeMover(t)).length === 2)
    const antes = [await posicao(ana, 0), await posicao(ana, 1)]
    await ana.evaluate(async ([a, b]) => {
      const s = window.mesaTeste
      for (let x = 520; x <= 860; x += 20) {
        s.arrastar(b, x, 315, [a, b])
        await new Promise((ok) => setTimeout(ok, 30))
      }
      s.soltar(b)
    }, [carona, cavalo])
    await mestre.waitForTimeout(300)
    for (const p of [mestre, ana]) {
      const depois = [await posicao(p, 0), await posicao(p, 1)]
      igual('distância entre os dois', depois[1].x - depois[0].x, antes[1].x - antes[0].x)
    }
    await fim()
  }],
  ['mestre arrastando na cópia da cena não segura o jogador', async () => {
    const { mestre, ana, fim } = await montar()
    const id = await token(mestre, 'Ana', 300, 300, { dono: 'Ana' })
    await esperar(ana, 'token', () => window.mesaTeste.podeMover(window.mesaTeste.cena.tokens[0] ?? {}))
    await mestre.evaluate(async (id) => {
      const s = window.mesaTeste
      await s.duplicarCena('Cópia')
      s.arrastar(id, 900, 900)
    }, id)
    const antes = await posicao(ana)
    await ana.evaluate((id) => window.mesaTeste.passo(id, 1, 0), id)
    await ana.waitForTimeout(300)
    igual('andou um quadrado', (await posicao(ana)).x - antes.x, 70)
    await fim()
  }],
  ['passos do jogador enquanto o mestre muda a cena', async () => {
    const { mestre, ana, fim } = await montar()
    const id = await token(mestre, 'Ana', 35, 300, { dono: 'Ana' })
    await esperar(ana, 'token', () => window.mesaTeste.podeMover(window.mesaTeste.cena.tokens[0] ?? {}))
    const antes = await posicao(ana)
    await mestre.evaluate(() => {
      const s = window.mesaTeste
      window.vaivem = setInterval(() => {
        s.alterar((c) => (c.grade.opacidade = 0.5 + Math.random() / 2))
        s.enviarCena()
      }, 7)
    })
    await ana.evaluate(async (id) => {
      for (let i = 0; i < 25; i++) {
        window.mesaTeste.passo(id, 1, 0)
        await new Promise((ok) => setTimeout(ok, 23))
      }
    }, id)
    await mestre.evaluate(() => clearInterval(window.vaivem))
    await mestre.waitForTimeout(400)
    igual('passos no jogador', (await posicao(ana)).x - antes.x, 25 * 70)
    igual('mestre igual', await posicao(mestre), await posicao(ana))
    await fim()
  }],
  ['mestre recarrega e os jogadores voltam; na segunda janela, a primeira para', async () => {
    const { m, mestre, ana, fim } = await montar()
    const mapa = await mapaDeTeste(mestre, 700, 700)
    await mestre.evaluate(async (b64) => {
      const s = window.mesaTeste
      const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob()
      await s.usarMapa(await s.guardarNaBiblioteca(blob, 'Mapa', 'mapa'))
    }, mapa.buffer.toString('base64'))
    await esperar(ana, 'mapa', () => document.querySelector('img.fundo')?.naturalWidth === 700)
    await mestre.reload()
    await esperar(mestre, 'Ana de volta', () => window.mesaTeste?.pessoas.length === 1, null, 20_000)
    await esperar(ana, 'mapa de volta', () => window.mesaTeste.situacao === 'conectado' && document.querySelector('img.fundo')?.naturalWidth === 700)
    const outra = await m.contexto.newPage()
    await outra.goto(`${SITE}/#/mesa/${m.codigo}`)
    await esperar(outra, 'Ana na segunda janela', () => window.mesaTeste?.pessoas.length === 1, null, 20_000)
    igual('primeira parada', await mestre.evaluate(() => window.mesaTeste.substituida), true)
    // O que mudou por último na primeira não pode voltar por cima da segunda.
    await token(outra, 'Novo', 300, 300)
    await mestre.evaluate(() => window.mesaTeste.gravar())
    await outra.waitForTimeout(600)
    await outra.reload()
    await esperar(outra, 'token salvo', () => window.mesaTeste?.cena.tokens.length === 1)
    await fim()
  }],
  ['link novo tira quem está dentro', async () => {
    const { mestre, ana, fim } = await montar()
    await mestre.evaluate(async () => {
      const { apagarMesa } = await import('/src/lib/mesa/sinal.ts')
      const { servicos } = await import('/src/lib/firebase.ts')
      await apagarMesa(servicos().db, window.mesaTeste.mesa.id)
    })
    await esperar(ana, 'link sem valor', () => window.mesaTeste.situacao === 'inexistente')
    await esperar(ana, 'aviso', () => document.body.textContent.includes('Este link não vale mais'))
    await fim()
  }],
  ['pausada: nada anda, quem cai não vê o mapa ao voltar', async () => {
    const { mestre, ana, fim } = await montar()
    const id = await token(mestre, 'Ana', 300, 300, { dono: 'Ana' })
    await esperar(ana, 'token', () => window.mesaTeste.podeMover(window.mesaTeste.cena.tokens[0] ?? {}))
    await mestre.evaluate(() => window.mesaTeste.pausar(true))
    await esperar(ana, 'pausa', () => window.mesaTeste.pausada)
    const antes = await posicao(mestre)
    await ana.evaluate((id) => window.mesaTeste.passo(id, 1, 0), id)
    await ana.evaluate(() => {
      window.vistos = []
      window.relogio = setInterval(() => window.vistos.push(window.mesaTeste.pausada || !window.mesaTeste.cena.tokens.length), 1)
      window.mesaTeste.ligacao.pc.close()
      window.mesaTeste.ligacao.fechar()
    })
    await esperar(ana, 'reconectada', () => window.mesaTeste.situacao === 'conectado' && window.mesaTeste.pausada)
    igual('mapa escondido o tempo todo', await ana.evaluate(() => window.vistos.every(Boolean)), true)
    igual('token parado', await posicao(mestre), antes)
    await mestre.reload()
    await esperar(mestre, 'Ana de volta', () => window.mesaTeste?.pessoas.length === 1, null, 20_000)
    igual('pausada depois de recarregar', await mestre.evaluate(() => window.mesaTeste.pausada), true)
    await mestre.evaluate(() => window.mesaTeste.pausar(false))
    await esperar(ana, 'token de volta', (p) => !window.mesaTeste.pausada && window.mesaTeste.cena.tokens[0]?.x === p.x, antes)
    await fim()
  }],
  ['PV recusado volta ao valor certo', async () => {
    const { mestre, ana, fim } = await montar()
    const id = await token(mestre, 'Ana', 300, 300, { dono: 'Ana', pv: { atual: 10, max: 10 }, pvVisivel: true })
    await esperar(ana, 'PV', () => window.mesaTeste.pvs.length === 1)
    await mestre.evaluate((id) => {
      window.mesaTeste.enviarCena = () => {}
      window.mesaTeste.cena.tokens.find((t) => t.id === id).dono = 'Outro'
    }, id)
    await ana.evaluate(() => window.mesaTeste.mudarPv(window.mesaTeste.cena.tokens[0], 3))
    await esperar(ana, 'valor recusado desfeito', () => window.mesaTeste.cena.tokens[0].pv?.atual !== 3, null, 3000)
    await fim()
  }],
]

// Quatro de cada vez: cabe num minuto sem sufocar a máquina.
const fila = [...casos]
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let c = fila.shift(); c; c = fila.shift()) await caso(...c)
}))
await navegador.close()
if (falhas.length) {
  console.log(`${falhas.length} de ${casos.length} falharam`)
  process.exit(1)
}
console.log('sala: ok')
