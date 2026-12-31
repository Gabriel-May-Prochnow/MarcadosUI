import { describe, expect, it } from 'vitest'
import { ajudasDaFicha, comAjuda, ritualDaAjuda, textoDaAjuda } from './ajudas'
import { calcular } from './calculos'
import { RITUAIS } from './catalogo/rituais'
import { RITUAIS_ARQUIVOS } from './catalogo/rituais-arquivos'
import { comEfeitos, somarDano } from './efeitoRolagem'
import { chaveDoRitual, comRitual, efeitoDoRitual, jeitosDosRituais, naoCabe, novoDestino, RITUAIS_QUE_FICAM, ritualQueFica, rituaisParaAliados } from './efeitosDeRitual'
import { agenteSchema } from './esquema'
import { FORMAS_RITUAL } from './gasto'
import { efeitosNoAtaque } from './habilidadesAutomaticas'
import { danoQuePassa } from './mesa/acerto'

const daFicha = (name: string, element = 'Sangue') => ({ name, catalogId: '', element })
const ficha = (effects: string[] = [], mais = {}) =>
  agenteSchema.parse({
    nex: 50,
    attributes: { AGI: 2, FOR: 1, INT: 1, PRE: 1, VIG: 1 },
    attacks: [
      { id: 'faca', name: 'Faca', skill: 'luta', damage: '1d4', damageType: 'Corte' },
      { id: 'soco', name: 'Soco', skill: 'luta', damage: '1d3', damageType: 'Impacto' },
      { id: 'pistola', name: 'Pistola', skill: 'pontaria', damage: '1d12', damageType: 'Balístico' },
    ],
    scene: { effects },
    ...mais,
  })
const nomes = (a: ReturnType<typeof ficha>, id: string) => efeitosNoAtaque(a, a.attacks.find((x) => x.id === id)!).map((e) => e.nome)

describe('rituais que deixam algo somado', () => {
  it('todos existem no catálogo, e toda chave volta ao efeito', () => {
    const ids = new Set([...RITUAIS, ...RITUAIS_ARQUIVOS].map((r) => r.id))
    for (const [id, regra] of Object.entries(RITUAIS_QUE_FICAM)) {
      expect(ids.has(id), id).toBe(true)
      for (const forma of FORMAS_RITUAL) {
        const r = ritualQueFica({ catalogId: id, name: '', element: 'Morte' }, forma)
        expect(!!r, `${id} ${forma}`).toBe(!!regra.resumo[FORMAS_RITUAL.indexOf(forma)])
        for (const [opcao] of r?.opcoes?.lista ?? [['']]) {
          const e = r && efeitoDoRitual(chaveDoRitual(r, 'Morte', { opcao }))
          if (r) expect(e?.resumo.length, `${id} ${forma} ${opcao}`).toBeGreaterThan(5)
        }
      }
    }
  })

  it('chave inventada não vale', () => {
    for (const x of ['ritual:nada:0::', 'ritual:mutar:3::', 'ritual:mutar:0:x:', 'ritual:mutar:0::Sangue', 'ritual:constructor:0::', 'ritual:aprimorar-fisico:0:INT:', 'item:rubra']) expect(efeitoDoRitual(x), x).toBeNull()
  })

  it('vale pelo nome, nas fichas do C.R.I.S.', () => {
    expect(ritualQueFica(daFicha('Arma Atroz'), 'discente')).toMatchObject({ id: 'arma-atroz', quem: 'um', arma: 'perto' })
    expect(ritualQueFica(daFicha('Enfeitiçar'), 'discente')).toBeNull()
  })

  it('a arma amaldiçoada é só a escolhida; sem escolha, todas menos o soco', () => {
    const r = ritualQueFica(daFicha('Amaldiçoar Arma', 'Varia'), 'verdadeiro')!
    expect(r.pedeElemento).toBe(true)
    const chave = chaveDoRitual(r, 'Varia', { arma: 'faca', elemento: 'Energia' })
    const a = ficha([chave])
    expect([nomes(a, 'faca'), nomes(a, 'pistola')]).toEqual([['Amaldiçoar Arma'], []])
    const [{ efeito }] = efeitosNoAtaque(a, a.attacks[0])
    expect(comEfeitos(a.attacks[0], [efeito]).additionalDamage[0]).toMatchObject({ value: '4d6', damageType: 'Energia' })
    const todas = ficha([efeitoDoRitual(chave)!.naArma!.com('')])
    expect([nomes(todas, 'faca').length, nomes(todas, 'pistola').length, nomes(todas, 'soco').length]).toEqual([1, 1, 0])
  })

  it('Arma Atroz sobe ataque, margem e multiplicador', () => {
    const a = ficha(['ritual:arma-atroz:2:faca:'])
    const antes = a.attacks[0]
    expect(comEfeitos(antes, efeitosNoAtaque(a, antes).map((x) => x.efeito))).toMatchObject({ attackBonus: antes.attackBonus + 5, critMargin: antes.critMargin - 2, critMult: antes.critMult + 2 })
  })

  it('números na ficha', () => {
    const base = calcular(ficha())
    expect(calcular(ficha(['ritual:aprimorar-fisico:1:AGI:'])).defesa).toBe(base.defesa + 2)
    expect(calcular(ficha(['ritual:aprimorar-mente:2:PRE:'])).dtRituais).toBe(base.dtRituais + 3)
    expect(calcular(ficha(['ritual:coincidencia-forcada:2::'])).pericias.artes.bonus).toBe(base.pericias.artes.bonus + 5)
    expect(calcular(ficha(['ritual:fortalecimento-sensorial:0::'])).pericias.luta.valorAtributo).toBe(base.pericias.luta.valorAtributo + 1)
    expect(calcular(ficha(Array(3).fill('ritual:embaralhar:0::'))).defesa).toBe(base.defesa + 6)
    expect(calcular(ficha(['ritual:protecao-contra-rituais:0::'])).resistencias).toContain('Sangue 5')
    expect(calcular(ficha(['ritual:alterar-destino:0:defesa:'])).defesa).toBe(base.defesa + 15)
  })

  it('a carapaça não soma com a proteção vestida', () => {
    const com = (equip: number, effects: string[]) => calcular(ficha(effects, { defense: { equip } })).defesa
    expect(com(3, ['ritual:armadura-de-sangue:0::']) - com(3, [])).toBe(2)
    expect(com(10, ['ritual:armadura-de-sangue:0::']) - com(10, [])).toBe(0)
  })

  it('Ódio verdadeiro corta o dano físico pela metade', () => {
    const { resistencias } = calcular(ficha(['ritual:odio-incontrolavel:2::']))
    expect(danoQuePassa(21, [{ tipo: 'Corte', valor: 21 }], { resistencias, vulnerabilidades: [], imunidades: [] }).valor).toBe(10)
    expect(danoQuePassa(21, [{ tipo: 'Fogo', valor: 21 }], { resistencias, vulnerabilidades: [], imunidades: [] }).valor).toBe(21)
  })

  it('formas de Sangue somam só corpo a corpo', () => {
    const a = ficha(['ritual:martirio-de-sangue:1::'])
    const efeitos = efeitosNoAtaque(a, a.attacks[1]).map((x) => x.efeito)
    expect([somarDano(efeitos), efeitos[0].teste, efeitos[0].dadosDaArma]).toEqual([20, 20, 1])
    expect(nomes(a, 'pistola')).toEqual([])
  })

  it('conjurar de novo troca; em outra arma, soma', () => {
    expect(comRitual(['ritual:mutar:0::', 'item:rubra'], 'ritual:mutar:1::')).toEqual(['item:rubra', 'ritual:mutar:1::'])
    expect(comRitual(['ritual:arma-atroz:0:faca:'], 'ritual:arma-atroz:1:espada:')).toHaveLength(2)
    expect(comRitual(['ritual:arma-atroz:0:faca:'], 'ritual:arma-atroz:1:faca:')).toEqual(['ritual:arma-atroz:1:faca:'])
    expect(comAjuda(['ritual:embaralhar:0::'], 'ritual:embaralhar:1::', 5)).toHaveLength(5)
  })

  it('quem recebe', () => {
    const r = (nome: string, f: (typeof FORMAS_RITUAL)[number]) => ritualQueFica(daFicha(nome), f)
    const dois = { ...novoDestino(), aliados: ['a'] }
    expect(naoCabe(r('Coincidência Forçada', 'normal'), dois)).toBe('Só em um')
    expect(naoCabe(r('Coincidência Forçada', 'discente'), dois)).toBe('')
    expect(naoCabe(r('Mutar', 'normal'), { ...dois, mim: false })).toBe('Só em você')
    expect(naoCabe(r('Mutar', 'normal'), { ...novoDestino(), mim: false })).toBe('Escolha quem recebe')
  })

  it('na mesa, só o ritual que está na ficha de quem conjura', () => {
    const a = ficha([], { rituals: { list: [{ name: 'Ódio Incontrolável', element: 'Sangue' }, { name: 'Embaralhar', element: 'Energia' }] } })
    expect(rituaisParaAliados(a)).toEqual(['odio-incontrolavel'])
    expect(ajudasDaFicha(a)).toContain('ritual')
    expect(ajudasDaFicha(ficha())).not.toContain('ritual')
    expect(ritualDaAjuda(['odio-incontrolavel'], 'ritual:odio-incontrolavel:0::')?.nome).toBe('Ódio Incontrolável')
    expect(ritualDaAjuda(['odio-incontrolavel'], 'ritual:mutar:0::')).toBeNull()
    expect(textoDaAjuda('ritual', 1, 'ritual:odio-incontrolavel:0::')).toContain('+2 no ataque')
  })

  it('perseguição e furtividade', () => {
    expect(jeitosDosRituais(['ritual:mutar:0::', 'ritual:mutar:0::', 'ritual:embaralhar:0::', 'ritual:odor-da-cacada:1::'])).toEqual(['ritual:mutar', 'ritual:odor-da-cacada'])
  })
})
