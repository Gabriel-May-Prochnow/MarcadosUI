// Monstruoso, Possuído, drones e a classe Sobrevivente: subir de estágio e virar outra classe.
import { testarFicha } from './apoio-ficha.mjs'

await testarFicha(async ({ p, celular, confere, avisos, naFicha, botao, abrirCartao, foto, fecharAvisos, secao, abrir }) => {
  const vida = () => naFicha('ficha.agente.resources.pv.current')
  // ---------- Monstruoso e Possuído ----------
  const auto = { automatic: true }
  await abrir(
    {
      info: { name: 'Vulto', class: 'Especialista' },
      nex: 65,
      attributes: { AGI: 2, FOR: 3, INT: 3, PRE: 1, VIG: 2 },
      abilities: [{ title: 'Ser Experimentado', choice: 'Sangue', ...auto }, { title: 'Ser Testado', ...auto }, { title: 'Poder Não Desejado' }, { title: 'As Sombras Dentro de Mim' }, { title: 'Remoer Memórias', cost: 2 }],
      inventory: { items: [{ name: 'Drone médico', catalogId: 'as09-drone-de-combate-tatico' }, { name: 'Drone protetor', catalogId: 'as09-drone-de-combate-tatico' }] },
    },
    { pv: 20, pe: 30, san: 20 },
  )
  await secao(celular ? 'Poderes' : 'Habilidades')
  await abrirCartao('Ser Testado')
  await botao(/: Devorar 1 de Intelecto/).click()
  await botao(/: Devorar 1 de Intelecto/).click()
  confere('devorar soma com o que já havia', (await naFicha('ficha.calc.atributos.INT')) === 1 && (await naFicha('ficha.calc.resistencias.join()')).includes('Dano 6'))
  await foto('testado')
  await fecharAvisos()
  await abrirCartao('Ser Experimentado')
  await botao(/: Experimento: 2d8\+2/).click()
  await avisos.getByText(/^\+\d+ de Vida/).waitFor()
  confere('o experimento cura', (await vida()) > 20)
  await fecharAvisos()
  await abrirCartao('Poder Não Desejado')
  const antes = await vida()
  await botao(/: 10 de Vida/).click()
  confere('um ponto de possessão cura 10', (await vida()) === antes + 10 && (await naFicha('ficha.agente.possession')) === 1)
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  confere('Desfazer devolve o ponto e a Vida', (await vida()) === antes && (await naFicha('ficha.agente.possession')) === 0)
  await foto('possessao')
  await fecharAvisos()
  await abrirCartao('Remoer')
  await botao(/: Intelecto, DT 15/).click()
  await avisos.getByText(/Remoer Memórias: Intelecto, DT 15/).waitFor()
  confere('o teste de atributo gasta os PE', (await naFicha('ficha.agente.resources.pe.current')) === 28)
  await fecharAvisos()

  // ---------- Drones ----------
  await secao(celular ? 'Itens' : 'Inventário')
  const defesa = await naFicha('ficha.calc.defesa')
  await abrirCartao('Drone protetor')
  await botao('Drone protetor: Ligar: protetor').click()
  confere('o drone protetor soma na Defesa', (await naFicha('ficha.calc.defesa')) === defesa + 5)
  await fecharAvisos()
  await abrirCartao('Drone médico')
  await botao('Drone médico: Ligar: médico').click()
  await fecharAvisos()
  await foto('drone')
  await botao(/Drone médico: Curar 2d10, 2 PE/).click()
  await avisos.getByRole('button', { name: 'Em mim' }).waitFor()
  confere('o comando gasta 2 PE', (await naFicha('ficha.agente.resources.pe.current')) === 26)
  await fecharAvisos()

  // ---------- Sobrevivente ----------
  await abrir({ info: { name: 'Lia', class: 'Sobrevivente', classCalc: 'Sobrevivente', stage: 1 }, attributes: { AGI: 2, FOR: 1, INT: 1, PRE: 2, VIG: 2 }, abilities: [{ title: 'Empenho', cost: 1 }] }, { pv: 10, pe: 4, san: 8 })
  if (celular) {
    await secao('Agente')
    await p.locator('.ver-dados').click()
  }
  confere('os números do 1º estágio', (await naFicha('[ficha.calc.pv.max, ficha.calc.pe.max, ficha.calc.san.max, ficha.calc.limitePe].join()')) === '10,4,8,1')
  await foto('sobrevivente')
  await botao(/Subir de estágio/).first().click()
  const janela = p.getByRole('dialog')
  await janela.getByLabel('Trilha').selectOption('Durão')
  await foto('estagio')
  await janela.getByRole('button', { name: 'Ir para o estágio 2' }).click()
  confere('estágio 2 como Durão', (await naFicha('[ficha.agente.info.stage, ficha.calc.pv.max, ficha.agente.resources.pv.current, ficha.agente.abilities.length].join()')) === '2,16,16,2')
  await avisos.getByRole('button', { name: 'Desfazer' }).click()
  confere('Desfazer volta ao estágio 1', (await naFicha('[ficha.agente.info.stage, ficha.calc.pv.max].join()')) === '1,10')
  await fecharAvisos()
  await botao(/Subir de estágio/).first().click()
  await janela.getByRole('button', { name: 'Virar outra classe' }).click()
  await janela.getByLabel('Classe nova').selectOption('Especialista')
  await janela.getByLabel('Perícia 1').selectOption('crime')
  await foto('classe')
  await janela.getByRole('button', { name: 'Virar especialista' }).click()
  confere('virou especialista no NEX 5%', (await naFicha('[ficha.agente.info.classCalc, ficha.calc.pv.max, ficha.calc.pe.max, ficha.calc.san.max, ficha.agente.skills.crime.training].join()')) === 'Especialista,14,5,12,5')
  await fecharAvisos()
  confere('agora passa de nível', (await p.getByRole('link', { name: 'Passar de nível' }).count()) === 1)
})
