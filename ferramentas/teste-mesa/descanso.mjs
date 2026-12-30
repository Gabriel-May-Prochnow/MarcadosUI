// O que o interlúdio ganhou com habilidades e itens: meditar, manual, municiar, fabricar, dados de tática; a
// folga entre missões e os bônus no dano. Sem emuladores (`npm run dev`).
import { testarFicha } from './apoio-ficha.mjs'

const poder = (title) => ({ id: title, title })
await testarFicha(async ({ p, confere, avisos, naFicha, botao, abrirCartao, foto, fecharAvisos, secao, abrir, celular }) => {
  await abrir(
    {
      nex: 50,
      attributes: { AGI: 2, FOR: 2, VIG: 2, INT: 3, PRE: 2 },
      skills: { profissao: { training: 15, other: 60 }, tatica: { training: 15, other: 60 }, atualidades: { training: 5, other: 60 }, diplomacia: { training: 5, other: 60 } },
      attacks: [{ id: 'f', name: 'Faca', skill: 'luta', damage: '1' }],
      abilities: ['Meditação Ocultista', 'Municiador Ambulante', 'Tática de Abordagem', 'Leitor Contumaz', 'Gororoba'].map(poder),
      inventory: { items: [{ id: 'b', name: 'Balas curtas', kind: 'municao', qty: 1 }, { id: 'm', name: 'Manual operacional', catalogId: 'manual-operacional' }] },
    },
    { pv: 5, pe: 5, san: 5 },
  )
  const janela = p.locator('dialog[open]')
  const agente = () => naFicha('JSON.parse(JSON.stringify(ficha.agente))')
  const interludio = async () => {
    if (celular) await secao('Agente')
    await botao('Interlúdio').click()
  }
  await interludio()
  await janela.getByRole('checkbox', { name: /^Meditar/ }).check()
  await janela.getByRole('checkbox', { name: /^Ler o manual/ }).check()
  await janela.getByRole('checkbox', { name: /^Municiar/ }).check()
  await janela.getByRole('checkbox', { name: /^Alimentar-se/ }).check()
  await foto('acoes')
  await janela.getByRole('button', { name: 'Ler: mais uma vez' }).click()
  await janela.getByRole('tab', { name: 'Outros' }).click()
  await janela.getByRole('button', { name: 'Escolher o item' }).click()
  const catalogo = p.locator('dialog[open]').last()
  await catalogo.getByRole('searchbox').or(catalogo.getByPlaceholder(/Buscar|Filtrar|Procurar/)).first().fill('Granada de fumaça')
  await catalogo.getByRole('button', { name: /Adicionar/ }).first().click()
  await foto('fabricar')
  await janela.getByRole('button', { name: 'Fazer interlúdio' }).click()
  await p.waitForTimeout(600)
  const f = await agente()
  confere('meditar recuperou o dobro do limite', f.resources.pe.current === 25)
  confere('o manual ficou na ficha', f.restBonuses.manual === 'medicina')
  confere('a leitura foi guardada', f.restBonuses.reading === 1)
  confere('municiou sem ocupar espaço', f.inventory.items.some((i) => i.name === 'Balas curtas (preparada)' && i.spaces === 0 && i.qty >= 3))
  confere('fabricou a granada', f.inventory.items.some((i) => /fumaça/i.test(i.name)))
  await fecharAvisos()

  await secao(celular ? 'Poderes' : 'Habilidades')
  await abrirCartao('Tática de Abordagem')
  await botao(/Planejar, d6/).click()
  await p.waitForTimeout(500)
  const dados = (await agente()).restBonuses.tactics
  confere('o plano rendeu dados de tática', dados >= 3)
  await fecharAvisos()
  if (celular) await secao('Agente')
  await foto('bonus')
  await p.getByRole('button', { name: 'Usar o bônus de Dados de tática no dano' }).first().click()
  await secao('Combate')
  await botao('Rolar Faca').click()
  await p.waitForTimeout(500)
  const texto = await avisos.innerText()
  if (process.env.VER) console.log(texto)
  confere('o dado entrou no dano do ataque', (await agente()).restBonuses.tactics === dados - 1)
  await fecharAvisos()

  await interludio()
  await janela.getByRole('tab', { name: 'Folga' }).click()
  await foto('folga')
  await janela.getByRole('button', { name: 'Fazer a folga' }).click()
  await p.waitForTimeout(500)
  confere('a folga guardou o bônus do relacionamento', (await agente()).restBonuses.bond >= 1)
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  await p.waitForTimeout(300)
  confere('Desfazer tira', (await agente()).restBonuses.bond === 0)
})
