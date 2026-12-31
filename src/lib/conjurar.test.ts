import { describe, expect, it } from 'vitest'
import { acaoDaHabilidade } from './acoesDeHabilidade'
import { calcular } from './calculos'
import { alternarOpcaoDoRitual, contaDoRitual, opcoesDoRitual } from './conjurar'
import { agenteSchema, ritualSchema, type Agente } from './esquema'
import { automaticasPorDecidir, escolhaDe } from './habilidadesAutomaticas'

const agente = (abilities: object[], mais: object = {}): Agente => agenteSchema.parse({ nex: 65, attributes: { INT: 3, PRE: 4 }, resources: { pe: { current: 5 }, pv: { current: 99 } }, abilities, ...mais })
const ligada = (title: string, mais: object = {}) => ({ title, automatic: true, ...mais })
const ritual = (mais: object = {}) => ritualSchema.parse({ name: 'Decadência', element: 'Morte', circle: 2, forms: { normal: '2d8' }, ...mais })

describe('contaDoRitual', () => {
  it('sem poderes, é o custo do ritual', () => {
    expect(contaDoRitual(agente([]), ritual(), 'normal')).toEqual({ custo: 3, pe: 3, pv: 0, dano: 0, maisDados: 0, dado: null, guarda: false, dt: 0, dtAMais: 0, itens: [], limite: 0, textos: [], automaticos: [] })
  })

  it('soma os descontos, a DT e o Intelecto dos poderes ligados', () => {
    const a = agente([ligada('Mestre em Elemento', { choice: 'Morte' }), ligada('Especialista em Elemento (Morte)'), ligada('Ritual Predileto', { choice: 'Decadência' }), ligada('Ritual Potente'), ligada('Presença Poderosa')])
    expect(contaDoRitual(a, ritual(), 'normal')).toMatchObject({ custo: 1, dt: 2, dano: 3, limite: 4 })
    expect(contaDoRitual(a, ritual({ name: 'Outro', element: 'Sangue' }), 'normal')).toMatchObject({ custo: 3, dt: 0, dano: 3 })
  })

  it('a mesma habilidade em dois elementos vale nos dois', () => {
    const a = agente([ligada('Mestre em Elemento (Morte)'), ligada('Mestre em Elemento (Energia)')])
    expect(['Morte', 'Energia', 'Sangue'].map((element) => contaDoRitual(a, ritual({ element }), 'normal').custo)).toEqual([2, 2, 3])
  })

  it('desligada ou sem escolha, não muda nada', () => {
    expect(contaDoRitual(agente([{ title: 'Mestre em Elemento (Morte)' }, ligada('Ritual Predileto')]), ritual(), 'normal').custo).toBe(3)
  })

  it('Tatuagem Ritualística e Lâmina Maldita só nos rituais delas; o custo não fica negativo', () => {
    const a = agente([ligada('Tatuagem Ritualística'), ligada('NEX 10% - Lâmina Maldita')])
    expect(contaDoRitual(a, ritual({ range: 'Pessoal', target: 'Você' }), 'normal').custo).toBe(2)
    expect(contaDoRitual(a, ritual({ range: 'Pessoal', target: '1 aliado' }), 'normal').custo).toBe(3)
    expect(contaDoRitual(a, ritual({ name: 'Amaldiçoar Arma', circle: 1 }), 'normal').custo).toBe(0)
    expect(contaDoRitual(a, ritual({ name: 'Amaldiçoar Arma', circle: 1, cost: 0 }), 'normal').custo).toBe(0)
  })

  it('as opções somam ao custo e só aparecem para quem tem o poder', () => {
    const a = agente([{ title: 'NEX 10% - Ampliar Ritual' }, { title: 'Acelerar Ritual' }])
    expect(opcoesDoRitual(a).map((o) => o.id)).toEqual(['ampliar', 'acelerar'])
    expect(contaDoRitual(a, ritual(), 'normal', ['ampliar', 'acelerar', 'vida'])).toMatchObject({ custo: 9, pe: 9, pv: 0 })
  })

  it('Poder do Flagelo: 2 de Vida por PE, tudo ou só o que faltar', () => {
    const a = agente([{ title: 'Poder do Flagelo' }])
    const r = ritual({ circle: 4 })
    expect(contaDoRitual(a, r, 'normal', ['vida'])).toMatchObject({ custo: 10, pe: 0, pv: 20 })
    expect(contaDoRitual(a, r, 'normal', ['vida-falta'])).toMatchObject({ custo: 10, pe: 5, pv: 10 })
    a.scene.tempPe = 5
    expect(contaDoRitual(a, r, 'normal', ['vida-falta'])).toMatchObject({ pe: 10, pv: 0, textos: [] })
    expect(alternarOpcaoDoRitual(['ampliar', 'vida'], 'vida-falta')).toEqual(['ampliar', 'vida-falta'])
  })

  it('o elemento sai do nome quando não foi escolhido', () => {
    const [h, sem] = agente([{ title: 'Especialista em Elemento: Conhecimento' }, { title: 'Mestre em Elemento' }]).abilities
    expect([escolhaDe(h), escolhaDe(sem)]).toEqual(['Conhecimento', ''])
  })
})

describe('efeitos de cena', () => {
  it('só contam depois de usados e não pedem para somar sozinhos', () => {
    const a = agente([{ title: 'Sentido Tático' }, { title: 'Discurso Motivador' }, { title: 'Encarar a Morte' }, { title: 'Encarar a Morte' }])
    const antes = calcular(a)
    expect(automaticasPorDecidir(a)).toEqual([])
    a.scene.effects = ['sentido tatico', 'discurso motivador', 'discurso motivador', 'encarar a morte']
    const depois = calcular(a)
    expect(depois.defesa - antes.defesa).toBe(3)
    expect(depois.pericias.vontade.bonus - antes.pericias.vontade.bonus).toBe(3)
    expect(depois.pericias.crime.valorAtributo - antes.pericias.crime.valorAtributo).toBe(2)
    expect(depois.limitePe - antes.limitePe).toBe(3)
    expect(depois.dtRituais).toBe(antes.dtRituais)
  })

  it('efeito de habilidade que saiu da ficha não conta', () => {
    const a = agente([])
    const antes = calcular(a).defesa
    a.scene.effects = ['resgate']
    expect(calcular(a).defesa).toBe(antes)
  })

  it('Inquebrável só enquanto estiver machucado', () => {
    const a = agente([ligada('Inquebrável')])
    const { max } = calcular(a).pv
    a.resources.pv.current = Math.floor(max / 2) + 1
    const inteiro = calcular(a).defesa
    a.resources.pv.current = Math.floor(max / 2)
    expect(calcular(a).defesa - inteiro).toBe(5)
  })
})

describe('acaoDaHabilidade', () => {
  const acao = (title: string, nex: number, outras: object[] = []) => {
    const a = agente([{ title }, ...outras], { nex })
    return acaoDaHabilidade(a, a.abilities[0])
  }

  it('Paramédico ganha dados pelo NEX, 1 PE cada, e o Intelecto da Técnica Medicinal', () => {
    expect(acao('NEX 10% - Paramédico', 10)!.botoes.map((b) => [b.rotulo, b.custo])).toEqual([['2d10', 2]])
    expect(acao('Paramédico', 99, [{ title: 'Técnica Medicinal' }])!.botoes.map((b) => [b.rotulo, b.custo])).toEqual([['2d10+3', 2], ['3d10+3', 3], ['4d10+3', 4], ['5d10+3', 5]])
  })

  it('Discurso Motivador dobra a partir do NEX 65%; Gladiador para no limite de PE', () => {
    expect(acao('Discurso Motivador', 40)!.botoes).toHaveLength(1)
    expect(acao('Discurso Motivador', 65)!.botoes[1]).toMatchObject({ custo: 8, forca: 2 })
    expect(acao('Gladiador Paranormal', 40)!.botoes[0]).toMatchObject({ dados: '2', maximo: 8 })
    expect(acao('Ataque Furtivo', 40)).toBeNull()
  })
})
