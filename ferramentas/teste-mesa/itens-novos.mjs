// Selos (fazer no interlúdio, usar conhecendo ou não o ritual), itens que surgem na hora, taser, talismã e explosivo
// feito às pressas. Sem emuladores.
import { testarFicha } from './apoio-ficha.mjs'

await testarFicha(async ({ p, celular, confere, avisos, naFicha, botao, abrirCartao, foto, fecharAvisos, secao, abrir }) => {
  const habilidade = (title) => ({ title, automatic: true })
  const ritual = { name: 'Decadência', catalogId: 'decadencia', element: 'Morte', circle: 1, resistance: 'Fortitude reduz à metade', forms: { normal: '2d8+2', discente: '3d8+3' }, extraCost: { discente: 2 } }
  await abrir(
    {
      info: { name: 'Bento', class: 'Especialista' },
      nex: 50,
      attributes: { AGI: 2, INT: 3, VIG: 2, PRE: 3 },
      abilities: ['Improvisar', 'Profissão Perigo', 'O Calor do Momento', 'Criar Selo', 'Memória Muscular'].map(habilidade),
      inventory: { items: [{ name: 'Taser', catalogId: 'taser', category: 1 }, { name: 'Soqueira', catalogId: 'soqueira' }, { name: 'Selo: Definhar', catalogId: 'selos-paranormais', seal: { ritual: { name: 'Definhar', element: 'Morte', circle: 1, forms: { normal: '' } } } }] },
      rituals: { list: [ritual] },
      resources: { pe: { maxOverride: 90 } },
    },
    { pv: 30, pe: 80 },
  )
  const pe = () => naFicha('ficha.agente.resources.pe.current')
  const itens = () => naFicha("ficha.agente.inventory.items.map((i) => i.name).sort().join()")
  const escolher = async (nome) => {
    const janela = p.getByRole('dialog').last()
    await janela.getByRole('searchbox').fill(nome)
    await janela.getByRole('button', { name: new RegExp(`Adicionar ${nome}`, 'i') }).first().click()
  }
  await secao(celular ? 'Poderes' : 'Habilidades')
  await abrirCartao('Improvisar')
  await botao(/^Improvisar: Escolher o item/).click()
  await foto('improvisar')
  await escolher('Binóculos')
  await avisos.getByText(/Binóculos no inventário, até o fim da cena/).waitFor()
  confere('improvisou por 2 PE', (await pe()) === 78 && (await itens()).includes('Binóculos'))
  await fecharAvisos()
  await abrirCartao('Profissão Perigo')
  await p.getByLabel('Item que sai').selectOption({ label: 'Soqueira (cat. 0, 1 esp.)' })
  await botao(/^Profissão Perigo: Trocar/).click()
  await escolher('Algemas')
  await avisos.getByText(/Saiu: Soqueira/).waitFor()
  confere('a troca tira um e põe o outro', (await itens()).includes('Algemas') && !(await itens()).includes('Soqueira'))
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  confere('Desfazer volta o item e o PE', (await itens()).includes('Soqueira') && !(await itens()).includes('Algemas') && (await pe()) === 78)
  await fecharAvisos()
  await abrirCartao('O Calor do Momento')
  await botao(/^O Calor do Momento: Escolher/).click()
  await escolher('Dinamite')
  await fecharAvisos()

  await secao(celular ? 'Itens' : 'Inventário')
  await abrirCartao('Dinamite')
  await foto('explosivo')
  await botao(/: Autoral: 16d6/).click()
  await avisos.getByText(/1d100: \d+/).waitFor()
  confere('feito às pressas, rola o risco', !(await itens()).includes('Dinamite'))
  await fecharAvisos()
  await abrirCartao('Taser')
  await botao(/^Taser: Rolar 1d6/).click()
  await avisos.getByText(/Fortitude DT \d+ evita a condição/).waitFor()
  await fecharAvisos()
  await botao(/^Taser: Rolar 1d6/).click()
  await fecharAvisos()
  await botao(/^Taser: Sem bateria: recarregar/).click()
  confere('o taser acaba em dois usos e recarrega', (await naFicha("ficha.agente.inventory.items.find((i) => i.catalogId === 'taser').charge")) === 0)
  await fecharAvisos()

  await abrirCartao('Selo: Definhar')
  await p.getByText(/você não conhece este ritual: Ocultismo DT 21/).waitFor()
  await foto('selo-estranho')
  await botao(/^Usar Selo: Definhar/).click()
  await avisos.getByText(/O selo queima sem efeito|O ritual acontece/).first().waitFor()
  await p.waitForTimeout(400)
  confere('passe ou não, o selo se gasta', !(await itens()).includes('Definhar'))
  await fecharAvisos()

  await secao(celular ? 'Agente' : 'Inventário')
  await botao('Interlúdio').first().click()
  await p.getByRole('tab', { name: 'Outros' }).click()
  await p.getByLabel('Ritual do selo').selectOption({ label: 'Decadência' })
  await p.getByLabel('Ritual do selo').scrollIntoViewIfNeeded()
  await foto('criar-selo')
  const antes = await pe()
  await botao('Fazer interlúdio').click()
  await avisos.getByText(/Selo: Decadência no inventário/).waitFor()
  confere('o selo custa o mesmo que o ritual', (await pe()) === antes - 1)
  await fecharAvisos()
  await secao(celular ? 'Itens' : 'Inventário')
  await abrirCartao('Selo: Decadência')
  await foto('selo')
  await botao(/^Usar Selo: Decadência: Discente/).click()
  await avisos.getByText(/Decadência \(Discente\)/).first().waitFor()
  confere('na forma discente, paga só a diferença', (await pe()) === antes - 3 && !(await itens()).includes('Decadência'))
  await fecharAvisos()
  if (celular) await secao('Rituais')
  await botao('Fim da cena').first().click()
  await avisos.getByText(/Fora do inventário: Binóculos/).waitFor()
  confere('o improvisado some com a cena', !(await itens()).includes('Binóculos'))
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  confere('e volta com Desfazer', (await itens()).includes('Binóculos'))
})
