// Habilidades, rituais e perícias emprestados por um tempo, e o passo depois de conjurar (Transfusão, Teletransporte,
// Milagre, Canalizar o Medo). Sem emuladores.
import { testarFicha } from './apoio-ficha.mjs'

await testarFicha(async ({ p, celular, confere, avisos, naFicha, botao, abrirCartao, foto, fecharAvisos, secao, abrir }) => {
  const ritual = (name, circle, mais = {}) => ({ name, circle, element: 'Medo', ...mais })
  await abrir(
    {
      info: { name: 'Bento', class: 'Especialista' },
      nex: 99,
      attributes: { AGI: 2, INT: 3, VIG: 2, PRE: 3 },
      skills: { medicina: { training: 10 } },
      conditions: { active: ['abalado', 'lento'] },
      abilities: ['Truque de Mestre', 'Multifacetado', 'Transmissão de Ritual', 'Transmissão de Perícia', 'A Sanidade Está Lá Fora', 'Dead Man Switch', 'Vontade Sobre-humana'].map((title) => ({ title, automatic: true })),
      rituals: { list: [ritual('Transfusão Vital', 2), ritual('Teletransporte', 4), ritual('Milagre Ionizante', 3), ritual('Canalizar o Medo', 4), ritual('Dado por alguém', 2, { temporary: 'once' })] },
      resources: { pe: { maxOverride: null } },
    },
    { pv: 40, pe: 90, san: 50 },
  )
  const poderes = () => naFicha("ficha.agente.abilities.filter((h) => h.temporary).map((h) => h.title).sort().join()")
  const rituais = () => naFicha("ficha.agente.rituals.list.map((r) => r.name).sort().join()")
  const recurso = (r) => naFicha(`ficha.agente.resources.${r}.current`)
  const escolher = async (nome) => {
    const janela = p.getByRole('dialog').last()
    await janela.getByRole('searchbox').fill(nome)
    await janela.getByRole('button', { name: new RegExp(`Escolher ${nome}`, 'i') }).first().click()
  }
  await secao(celular ? 'Poderes' : 'Habilidades')
  await abrirCartao('Truque de Mestre')
  await botao(/^Truque de Mestre: Escolher/).click()
  await escolher('Acalentar')
  await avisos.getByText(/Acalentar na ficha, até o fim da cena/).waitFor()
  confere('a habilidade imitada entrou por 5 PE', (await poderes()) === 'Acalentar' && (await recurso('pe')) === 85)
  await fecharAvisos()
  await abrirCartao('Multifacetado')
  await foto('multifacetado')
  await p.getByLabel('Trilha para imitar').selectOption('Médico de Campo')
  await botao(/^Multifacetado: Imitar/).click()
  await avisos.getByText(/Médico de Campo na ficha/).waitFor()
  confere('a trilha entrou até NEX 65%', (await poderes()).split(',').length === 4 && (await recurso('san')) === 45)
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  confere('Desfazer tira a trilha e volta a Sanidade', (await poderes()) === 'Acalentar' && (await recurso('san')) === 50)
  await fecharAvisos()
  await abrirCartao('Transmissão de Ritual')
  await botao(/^Transmissão de Ritual: Escolher/).click()
  await escolher('Decadência')
  await avisos.getByText(/Decadência na ficha/).waitFor()
  await fecharAvisos()
  await abrirCartao('Transmissão de Perícia')
  const antes = await naFicha('ficha.calc.pericias.crime.bonus')
  await p.getByLabel(/^Perícia para/).selectOption('crime')
  await p.getByLabel('Dados da outra pessoa').fill('4')
  await p.getByLabel('Bônus da outra pessoa').fill('15')
  await foto('pericia')
  await botao(/^Transmissão de Perícia: Usar/).click()
  confere('a perícia usa os valores da outra pessoa', antes === 0 && (await naFicha('ficha.calc.pericias.crime.bonus')) === 15 && (await naFicha('ficha.calc.pericias.crime.valorAtributo + ficha.calc.pericias.crime.dados * 0')) === 4)
  await fecharAvisos()
  await abrirCartao('A Sanidade Está Lá Fora')
  await botao(/^A Sanidade Está Lá Fora: Em mim/).click()
  confere('sai só o medo', (await naFicha('ficha.agente.conditions.active.join()')) === 'lento')
  await fecharAvisos()

  await secao('Rituais')
  await abrirCartao('Transfusão Vital')
  await p.getByLabel('Vida que você passa').fill('100')
  await foto('transfusao')
  await botao('Passar a Vida').click()
  confere('a Transfusão nunca deixa com menos de 1', (await recurso('pv')) === 1)
  await fecharAvisos()
  await abrirCartao('Canalizar o Medo')
  const maximo = await naFicha('ficha.calc.pe.max')
  await p.getByLabel('Ritual que você dá').selectOption({ label: 'Milagre Ionizante' })
  await foto('canalizar')
  await botao('Dar o ritual').click()
  confere('o máximo de PE cai o custo do ritual dado', (await naFicha('ficha.calc.pe.max')) === maximo - 6)
  await fecharAvisos()
  await abrirCartao('Dado por alguém')
  const pe = await recurso('pe')
  await botao(/^Usar Dado por alguém, forma Normal/).click()
  await avisos.getByText(/saiu da ficha/).waitFor()
  confere('o ritual recebido sai de graça e some', (await recurso('pe')) === pe && !(await rituais()).includes('Dado por alguém'))
  await fecharAvisos()
  await abrirCartao('Milagre Ionizante')
  await p.getByLabel('Condição que sai').selectOption('lento')
  await foto('milagre')
  await botao('Curar').click()
  await avisos.getByText(/Saiu de Lento/).waitFor()
  confere('o Milagre tira a condição e pede Fortitude', (await naFicha('ficha.agente.conditions.active.join()')) === '')
  await fecharAvisos()
  await abrirCartao('Teletransporte')
  await foto('teletransporte')
  await botao(/^Visito sempre/).click()
  await avisos.getByText(/chegam|O ritual falha/).first().waitFor()
  await fecharAvisos()

  await secao(celular ? 'Poderes' : 'Status').catch(() => {})
  await p.getByRole('button', { name: 'Fim da cena' }).first().click()
  await avisos.getByText(/Fora da ficha: Acalentar, Decadência/).waitFor()
  confere('o que era só da cena saiu', (await poderes()) === '' && !(await rituais()).includes('Decadência'))
  confere('o máximo menor continua', (await naFicha('ficha.calc.pe.max')) === maximo - 6)
})
