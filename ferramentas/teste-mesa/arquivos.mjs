// Arquivos Secretos na ficha: itens do volume 3 e dos outros, granada dupla, lançador, a trilha Performático com o
// Ensaio, e os rituais com um passo (Vampirismo, Passagem de Conhecimento, Backup). Sem emuladores.
import { testarFicha } from './apoio-ficha.mjs'

await testarFicha(async ({ p, celular, confere, avisos, naFicha, botao, abrirCartao, foto, fecharAvisos, secao, abrir }) => {
  const item = (name, catalogId, mais = {}) => ({ name, catalogId, ...mais })
  const habilidade = (title) => ({ title, automatic: true })
  await abrir(
    {
      info: { name: 'Lia', class: 'Ocultista' },
      nex: 50,
      attributes: { AGI: 2, FOR: 1, INT: 2, VIG: 2, PRE: 3 },
      skills: { pontaria: { training: 10 } },
      abilities: ['Ensaio', 'Frase de Efeito', 'Mosh Pit', 'Ritmo Contagiante', 'Causar Culpa', 'Ódio Suprimido'].map(habilidade),
      conditions: { active: ['abalado'] },
      inventory: { items: [
        item('Armadura de Guevara', 'as03-armadura-de-guevara', { kind: 'protecao', equipped: true }),
        item('Bloody Mary Batizada', 'as03-bloody-mary-batizada'),
        item('Paçoca', 'as03-pacoca', { qty: 2 }),
        item('Lançador de granadas', 'as04-lancador-de-granadas'),
        item('Granada de fragmentação', 'granada-de-fragmentacao', { mods: [{ name: 'Dupla', catalogId: 'as04-dupla' }] }),
        item('Granada incendiária', 'granada-incendiaria'),
        { ...item('Faca Predadora', 'as02-faca-predadora', { weapon: {} }), id: 'faca' },
        { ...item('A Antena', 'as02-a-antena', { weapon: {}, equipped: true }), id: 'antena' },
        item('Catalisador Sofisticado e Horrorizado', 'as02-catalisador-sofisticado-e-horrorizado'),
      ] },
      attacks: [{ name: 'Faca Predadora', itemId: 'faca', skill: 'luta', damage: '1d4' }],
      rituals: { list: [
        { name: 'Vampirismo', catalogId: 'as07-vampirismo', element: 'Sangue', circle: 2 },
        { name: 'Passagem de Conhecimento', catalogId: 'as01-passagem-de-conhecimento', element: 'Sangue', circle: 2, resistance: 'Vontade evita' },
        { name: 'Backup', catalogId: 'as04-backup', element: 'Energia', circle: 2, resistance: 'Reflexos reduz à metade' },
        { name: 'Decadência', catalogId: 'decadencia', element: 'Morte', circle: 1, resistance: 'Fortitude reduz à metade', forms: { normal: '2d8+2' } },
      ] },
    },
    { pv: 5, san: 30, pe: 25 },
  )
  const recurso = (r) => naFicha(`ficha.agente.resources.${r}.current`)
  const efeitos = () => naFicha("ficha.agente.scene.effects.join()")
  const itens = () => naFicha("ficha.agente.inventory.items.map((i) => i.name).join()")
  const usar = async (nome) => {
    await fecharAvisos()
    // Pelo texto do botão: o nome do cartão também conta o que há dentro dele.
    const alvo = p.locator('button:visible').filter({ hasText: nome }).first()
    await alvo.evaluate((e) => e.scrollIntoView({ block: 'center' })) // longe da barra de baixo do celular
    await alvo.click()
    await p.waitForTimeout(250)
  }

  await secao(celular ? 'Itens' : 'Inventário')
  await abrirCartao('Armadura de Guevara')
  const defesa = await naFicha('ficha.calc.defesa')
  await usar(/Mais uma semana: \+1/)
  confere('a armadura fortalece a cada semana', (await naFicha('ficha.calc.defesa')) === defesa + 1)
  await usar(/Ao tocar: 6d6/)
  await avisos.getByText(/Vontade DT \d+: na falha/).first().waitFor()
  await foto('armadura')

  await abrirCartao('Bloody Mary Batizada')
  await usar(/Beber: sair de abalado/)
  confere('a bebida tira o medo e fere a mente', !(await naFicha("ficha.agente.conditions.active.includes('abalado')")) && (await recurso('san')) < 30 && !(await itens()).includes('Bloody'))
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  confere('Desfazer volta tudo', (await naFicha("ficha.agente.conditions.active.includes('abalado')")) && (await recurso('san')) === 30 && (await itens()).includes('Bloody'))

  await abrirCartao('Paçoca')
  const antes = [await recurso('pv'), await recurso('san'), await recurso('pe')]
  await usar(/Comer: 1d8\+1/)
  const depois = [await recurso('pv'), await recurso('san'), await recurso('pe')]

  confere('a paçoca dá o mesmo em Vida, PE e Sanidade', depois.every((x, i) => x > antes[i]))
  confere('uma por dia', !(await botao(/Comer: 1d8\+1/).count()))

  await abrirCartao('Granada de fragmentação')
  await p.getByLabel('Segundo efeito de Granada de fragmentação').selectOption({ label: 'Granada de fumaça' })
  await foto('dupla')
  await usar(/^\s*Explodir 8d6/)
  await avisos.getByRole('button', { name: /^Granada de fumaça/ }).click()
  await avisos.getByText(/Sem teste para resistir/).first().waitFor()
  confere('a dupla solta os dois efeitos e gasta uma', !(await itens()).includes('fragmentação'))

  await abrirCartao('Lançador de granadas')
  await foto('lancador')
  await usar(/Disparar granada incendiária/)
  confere('o lançador gasta a granada, e fica', !(await itens()).includes('incendiária') && (await itens()).includes('Lançador'))

  await fecharAvisos()
  await secao('Combate')
  await abrirCartao('Faca Predadora')
  const pv = await recurso('pv')
  await usar(/Acertou: 2d10 de Vida/)
  confere('a faca cura no próprio ataque', (await recurso('pv')) > pv)
  await foto('faca')

  await fecharAvisos()
  await secao(celular ? 'Poderes' : 'Habilidades')
  await abrirCartao('Ritmo Contagiante')
  const parada = await naFicha('ficha.calc.defesa')
  await usar(/Começar: \+5 na Defesa/)
  await usar(/Crítico: \+6 na Defesa/)
  confere('o ritmo sobe com os críticos', (await naFicha('ficha.calc.defesa')) === parada + 6)
  await abrirCartao('Ódio Suprimido')
  await foto('odio')
  await usar(/Explodir: Fortitude/)
  await avisos.getByText(/Fortitude DT 28 evita/).first().waitFor()
  await usar(/Depois: caído e exausto/)
  confere('depois do ódio, caído e exausto', await naFicha("['caido','exausto'].every((c) => ficha.agente.conditions.active.includes(c))"))

  await fecharAvisos()
  await secao('Rituais')
  await abrirCartao('Vampirismo')
  await p.getByLabel('Forma de Vampirismo').selectOption({ label: 'Discente' })
  await p.getByLabel('Perícia dos Vasos do Tato').selectOption({ label: 'Luta' })
  await foto('vampirismo')
  await usar(/^Tato: veterano/)
  await usar(/^Visão: \+5/)
  confere('os vasos ficam por um dia', (await efeitos()).includes('vamp:tato:luta:1') && (await naFicha('ficha.calc.pericias.luta.bonus')) === 10)
  const comida = await recurso('pv')
  await usar(/^Paladar: 6d8\+6/)
  confere('o paladar cura', (await recurso('pv')) > comida)

  await fecharAvisos()
  await abrirCartao('Passagem de Conhecimento')
  await p.getByLabel('Força do outro corpo').fill('4')
  await p.getByLabel('Força do outro corpo').press('Tab')
  await foto('corpo')
  await usar('Usar o outro corpo')
  confere('a Força passa a ser a do outro corpo', (await naFicha('ficha.calc.atributos.FOR')) === 4)

  await fecharAvisos()
  await abrirCartao('Backup')
  const mente = await recurso('san')
  await usar(/Trocar de lugar: 2d4/)
  confere('trocar com a cópia custa Sanidade', (await recurso('san')) < mente)

  await fecharAvisos()
  await abrirCartao('Decadência')
  await foto('sofisticado')
  await p.locator('button:visible').filter({ hasText: 'Catalisador Sofisticado ou A Antena' }).click()
  await p.locator('button[aria-pressed]:visible').filter({ hasText: '+1d6 nos dados' }).first().click()
  await p.locator('button[aria-pressed]:visible').filter({ hasText: "Guardar n'A Antena" }).first().click()
  await usar(/Normal.*2d8/)
  await p.waitForTimeout(400)
  confere('guardado na Antena sem prender PE, com o dado a mais', (await naFicha("ficha.agente.rituals.prepared.map((r) => r.dice + ' ' + r.cost).join()")) === '2d8+2+1d6 0')
  confere('um dado do catalisador usado', (await efeitos()).split(',').filter((x) => x === 'item:sofisticado').length === 1)
  await usar(/^Soltar$/)
  confere('soltar não gasta', (await naFicha('ficha.agente.rituals.prepared.length')) === 0)

  await fecharAvisos()
  await secao(celular ? 'Agente' : 'Inventário')
  await botao('Interlúdio').first().click()
  const ensaio = p.getByLabel(/Ensaiar combate/).first()
  await ensaio.scrollIntoViewIfNeeded()
  await ensaio.click()
  await foto('ensaio')
  await botao('Fazer interlúdio').click()
  confere('o ensaio fica guardado', (await naFicha('ficha.agente.restBonuses.rehearsal')) === 2)
})
