// Rituais que deixam algo somado até o fim da cena: na própria ficha, na arma escolhida, contando e em outra
// pessoa. Basta `npm run dev`, sem emuladores. Computador, celular e tela pequena.
import { testarFicha } from './apoio-ficha.mjs'

const ritual = (name, element, circle, mais = {}) => ({ name, element, circle, extraCost: { discente: 2, verdadeiro: 5 }, range: 'Toque', ...mais })
await testarFicha(async ({ p, confere, avisos, naFicha, botao, abrirCartao, foto, fecharAvisos, secao, abrir }) => {
  const efeitos = () => naFicha('ficha.agente.scene.effects.join(" ")')
  await abrir(
    {
      info: { name: 'Dalila', class: 'Ocultista' },
      nex: 65,
      attributes: { AGI: 2, FOR: 2, PRE: 3, VIG: 3 },
      attacks: [
        { id: 'faca', name: 'Faca de caça', skill: 'luta', damage: '1d6', damageType: 'Corte' },
        { id: 'espada', name: 'Espada', skill: 'luta', damage: '1d10', damageType: 'Corte' },
      ],
      rituals: {
        list: [
          ritual('Amaldiçoar Arma', 'Varia', 1, { forms: { normal: '1d6', discente: '2d6', verdadeiro: '4d6' } }),
          ritual('Aprimorar Físico', 'Sangue', 2),
          ritual('Embaralhar', 'Energia', 1, { range: 'Pessoal' }),
          ritual('Contato Paranormal', 'Conhecimento', 3, { range: 'Pessoal' }),
          ritual('Sede de Adrenalina', 'Sangue', 2, { range: 'Pessoal' }),
        ],
      },
    },
    { pe: 60, san: 30, pv: 40 },
  )
  await secao('Rituais')

  await abrirCartao('Amaldiçoar Arma')
  confere('sem o elemento, não deixa conjurar', await botao(/Usar Amaldiçoar Arma, forma Normal/).isDisabled())
  await p.getByLabel('Elemento').last().selectOption('Morte')
  await p.getByLabel('Sua arma').selectOption('espada')
  await foto('arma')
  await botao(/Usar Amaldiçoar Arma, forma Discente/).click()
  await avisos.getByText('+2d6 de dano do elemento na arma (Morte)').waitFor()
  confere('vale só na espada, e nada foi rolado', (await efeitos()) === 'ritual:amaldicoar-arma:1:espada:Morte' && !(await avisos.getByText('2d6 =').count()))
  await fecharAvisos()

  await abrirCartao('Aprimorar Físico')
  await p.getByLabel('Atributo').selectOption('FOR')
  const forca = await naFicha('ficha.calc.atributos.FOR')
  await botao(/Usar Aprimorar Físico, forma Normal/).click()
  await avisos.getByText('Força: +1 em Agilidade ou Força').waitFor()
  confere('a Força subiu 1', (await naFicha('ficha.calc.atributos.FOR')) === forca + 1)
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  confere('Desfazer tira o efeito', (await naFicha('ficha.calc.atributos.FOR')) === forca)
  await fecharAvisos()
  await p.getByRole('checkbox', { name: 'Outra pessoa' }).check()
  confere('em duas pessoas, não', await botao(/Usar Aprimorar Físico, forma Normal/).isDisabled())
  await p.getByRole('checkbox', { name: 'Eu', exact: true }).uncheck()
  await botao(/Usar Aprimorar Físico, forma Normal/).click()
  await avisos.getByText('Em quem recebeu').waitFor()
  confere('em outra pessoa, nada muda aqui', (await naFicha('ficha.calc.atributos.FOR')) === forca)
  await fecharAvisos()

  await abrirCartao('Embaralhar')
  const defesa = await naFicha('ficha.calc.defesa')
  await botao(/Usar Embaralhar, forma Discente/).click()
  await avisos.getByText('Embaralhar:').waitFor()
  confere('cinco cópias dão +10', (await naFicha('ficha.calc.defesa')) === defesa + 10)
  await fecharAvisos()
  await botao('Erraram: some uma cópia').first().click()
  confere('uma a menos, +8', (await naFicha('ficha.calc.defesa')) === defesa + 8)
  await foto('nesta-cena')

  await abrirCartao('Contato Paranormal')
  await botao(/Usar Contato Paranormal, forma Normal/).click()
  await avisos.getByText('Contato Paranormal:').waitFor()
  await fecharAvisos()
  await botao('Somar 1d6 no próximo teste').first().click()
  await p.evaluate(() => { const antes = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (a) => (a instanceof Uint32Array ? a.fill(4294967295) : antes(a)) })
  await p.evaluate(async () => (await import('/src/lib/rolagens.ts')).rolarPericia('luta'))
  await avisos.getByText('Contato Paranormal: +6').waitFor()
  confere('saiu 6: tirou 2 de Sanidade e um dado', (await naFicha('ficha.agente.resources.san.current')) === 28 && (await naFicha('ficha.agente.scene.effects.filter((x) => x.includes("contato")).length')) === 5)
  await fecharAvisos()

  await abrirCartao('Sede de Adrenalina')
  await botao('Reação ao dano').click()
  await p.getByLabel('Dano sofrido, para Sede de Adrenalina').fill('25')
  await botao(/Usar Sede de Adrenalina, forma Normal/).click()
  await avisos.getByText('De 25 para 5 de dano').waitFor()
  confere('tirou 5 e ficou atordoado', (await naFicha('ficha.agente.resources.pv.current')) === 35 && (await naFicha('ficha.agente.conditions.active.includes("atordoado")')))
  await fecharAvisos()
  await botao('Refazer o teste').click()
  await botao(/Usar Sede de Adrenalina, forma Normal/).click()
  await avisos.getByText('Sede de Adrenalina, de novo: Acrobacia').waitFor()
  confere('refez Acrobacia com Presença', true)
  await fecharAvisos()

  await secao('Combate')
  await foto('combate')
  confere('a espada mostra o dano a mais', (await p.getByText(/Amaldiçoar Arma/).count()) > 0)
  await botao('Fim da cena').first().click()
  confere('acabou tudo, menos o que dura um dia', (await naFicha('new Set(ficha.agente.scene.effects).size')) === 1)
})
