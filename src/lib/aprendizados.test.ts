import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { aprenderEscolhido, aprenderFixos, ENSINAM, escolhasAbertas, fixosQueFaltam, requisitoEnsinado, sabe, sabeUsar, serve, vagasQueFaltam } from './aprendizados'
import { habilidadeDoCatalogo, PODERES } from './catalogo'
import { contaDoRitual } from './conjurar'
import { escolhasEnsinadas, itemPorId, montarAgente, novasEscolhas, pendencias, poderPorId, ritualPorId, semProficiencia, vagasDePoder, type Escolhas } from './criacao'
import { nomeDaHabilidade } from './efeitoRolagem'
import { escolhasDaSubida, novaSubida, passarDeNivel, pendenciasDaSubida } from './nivel'
import { semAcento } from './texto'

type Dados = Parameters<typeof criarAgente>[0]
const agente = (dados: Dados, ...ids: string[]) => {
  const a = criarAgente(dados)
  a.abilities = ids.map((id) => habilidadeDoCatalogo(poderPorId(id)!))
  return a
}
const nomes = (a: ReturnType<typeof agente>) => a.rituals.list.map((r) => r.name)

describe('o que cada habilidade ensina', () => {
  it('todas as da tabela existem no catálogo, e os rituais e poderes certos também', () => {
    for (const [nome, ensina] of Object.entries(ENSINAM)) {
      expect(PODERES.some((p) => semAcento(p.nome) === nome), nome).toBe(true)
      for (const affinity of ['sangue', 'morte', 'conhecimento', 'energia'] as const)
        for (const f of ensina(criarAgente({ nex: 99, affinity })).fixos ?? []) {
          if (f.tipo === 'ritual') expect(ritualPorId(f.id), f.id).toBeTruthy()
          if (f.tipo === 'poder') expect(poderPorId(f.id), f.id).toBeTruthy()
        }
    }
  })

  it('ritual certo entra uma vez, e não repete o que a ficha tem', () => {
    const a = agente({ nex: 99, info: { classCalc: 'Ocultista' } }, 'conduite-canalizar-o-medo')
    expect(aprenderFixos(a, a.abilities)).toEqual(['Canalizar o Medo'])
    expect(aprenderFixos(a, a.abilities)).toEqual([])
    expect(nomes(a)).toEqual(['Canalizar o Medo'])
    const b = agente({ nex: 99, rituals: { list: [{ name: 'Canalizar o medo' }] } }, 'conduite-canalizar-o-medo')
    expect(fixosQueFaltam(b, b.abilities[0])).toEqual([])
  })

  it('Lâmina Maldita ensina o ritual; o desconto é só de quem já o conhecia', () => {
    const id = PODERES.find((p) => p.nome === 'Lâmina Maldita')!.id
    const a = agente({ nex: 10 }, id)
    a.abilities[0].automatic = true
    aprenderFixos(a, a.abilities)
    const caro = contaDoRitual(a, a.rituals.list[0], 'normal').custo
    const b = agente({ nex: 10, rituals: { list: a.rituals.list } }, id)
    b.abilities[0].automatic = true
    aprenderFixos(b, b.abilities)
    expect(b.rituals.list).toHaveLength(1)
    expect(contaDoRitual(b, b.rituals.list[0], 'normal').custo).toBe(caro - 1)
  })

  it('Saber Ampliado: um de cada círculo que a pessoa alcança', () => {
    const a = agente({ nex: 55, info: { classCalc: 'Ocultista' } }, 'graduado-saber-ampliado')
    const h = a.abilities[0]
    expect(vagasQueFaltam(a, h)).toHaveLength(3)
    expect(serve(a, vagasQueFaltam(a, h)[0], 'canalizar-o-medo')).toBe(false)
    aprenderEscolhido(a, h, 'amaldicoar-arma')
    expect(vagasQueFaltam(a, h)).toEqual([{ tipo: 'ritual', de: 2, ate: 2 }, { tipo: 'ritual', de: 3, ate: 3 }])
    h.learned.push('')
    expect(vagasQueFaltam(a, h)).toHaveLength(1)
  })

  it('Grimório: Intelecto de 1º ou 2º, mais um por círculo novo, e o livro ocupa espaço uma vez', () => {
    const a = agente({ nex: 55, attributes: { INT: 3 } }, 'graduado-grimorio-ritualistico')
    expect(vagasQueFaltam(a, a.abilities[0])).toHaveLength(4)
    aprenderEscolhido(a, a.abilities[0], 'amaldicoar-arma')
    aprenderEscolhido(a, a.abilities[0], 'cicatrizacao')
    expect(a.rituals.list.every((r) => r.grimoire)).toBe(true)
    expect(a.inventory.items.map((i) => [i.name, i.spaces])).toEqual([['Grimório', 1]])
    expect(vagasQueFaltam(a, a.abilities[0])).toHaveLength(2)
  })

  it('Monstruoso no NEX 99%: o ritual é o do elemento', () => {
    const id = 'monstruoso-ser-aterrorizante'
    const morte = agente({ nex: 99, affinity: 'morte' }, id)
    expect(aprenderFixos(morte, morte.abilities)).toEqual(['Fim Inevitável'])
    const con = agente({ nex: 99, affinity: 'conhecimento' }, id)
    expect(vagasQueFaltam(con, con.abilities[0])).toEqual([{ tipo: 'ritual', de: 4, ate: 4, elemento: 'Conhecimento' }])
    const sem = agente({ nex: 99 }, id)
    expect([fixosQueFaltam(sem, sem.abilities[0]), vagasQueFaltam(sem, sem.abilities[0])]).toEqual([[], []])
  })
})

describe('poderes ensinados', () => {
  it('Diletante: só poder de outra classe, e o que ele der também entra', () => {
    const a = agente({ nex: 30, attributes: { FOR: 2 }, info: { classCalc: 'Especialista' }, proficiencies: 'Armas simples e proteções leves' }, 'especialista-especialista-diletante')
    const v = vagasQueFaltam(a, a.abilities[0])[0]
    const cabem = PODERES.filter((p) => serve(a, v, p.id))
    expect(cabem.every((p) => p.tipo === 'classe' && p.classe !== 'Especialista')).toBe(true)
    expect(cabem.some((p) => p.nome === 'Transcender')).toBe(false)
    expect(requisitoEnsinado(a, poderPorId('combatente-armamento-pesado')!)).toBe('ok')
    aprenderEscolhido(a, a.abilities[0], 'combatente-armamento-pesado')
    expect(aprenderFixos(a, a.abilities.slice(1))).toEqual(['Armas pesadas'])
    expect(a.proficiencies).toBe('Armas simples e proteções leves; armas pesadas')
    expect(vagasQueFaltam(a, a.abilities[0])).toEqual([])
  })

  it('Flashback não oferece a própria origem; Ele Me Ensina, a própria trilha', () => {
    const a = agente({ nex: 65, info: { origin: 'Acadêmico', track: 'Possuído', classCalc: 'Ocultista' } }, 'especialista-flashback', 'possuido-ele-me-ensina')
    const origens = PODERES.filter((p) => serve(a, vagasQueFaltam(a, a.abilities[0])[0], p.id))
    expect(origens.length).toBeGreaterThan(20)
    expect(origens.some((p) => p.origem === 'Acadêmico')).toBe(false)
    const trilhas = PODERES.filter((p) => serve(a, vagasQueFaltam(a, a.abilities[1])[0], p.id))
    expect(trilhas.some((p) => p.trilha === 'Possuído')).toBe(false)
    expect(trilhas.some((p) => p.nome === 'Saber Ampliado')).toBe(true)
  })
})

describe('proficiências', () => {
  it('"táticas de fogo" não é todas as táticas', () => {
    expect(sabe('Armas simples, armas táticas e proteções leves', 'Armas táticas')).toBe(true)
    expect(sabe('Armas simples; armas táticas de fogo', 'Armas táticas')).toBe(false)
    expect(sabe('Armas simples, armas táticas e proteções leves', 'Armas táticas de fogo')).toBe(true)
    expect(sabe('Armas simples; proteções pesadas', 'Proteções pesadas')).toBe(true)
    const fuzil = { proficiencia: 'Táticas', tipoArma: 'Arma de Fogo', municao: 'Balas longas' }
    const katana = { proficiencia: 'Táticas', tipoArma: 'Corpo a Corpo' }
    expect([sabeUsar('Armas táticas de fogo', fuzil), sabeUsar('Armas táticas de fogo', katana)]).toEqual([true, false])
    expect([sabeUsar('Armas de fogo de balas longas', fuzil), sabeUsar('Armas táticas de ataque corpo a corpo e de disparo', katana)]).toEqual([true, true])
  })

  it('Treinamento com Arsenal: táticas e leves ou, para quem já sabe, pesadas; uma vez só', () => {
    const a = agente({ proficiencies: 'Armas simples' }, 'as09-treinamento-com-arsenal')
    expect(aprenderFixos(a, a.abilities)).toEqual(['Armas táticas', 'Proteções leves'])
    expect(fixosQueFaltam(a, a.abilities[0])).toEqual([])
    const b = agente({ proficiencies: 'Armas simples, armas táticas e proteções leves' }, 'as09-treinamento-com-arsenal')
    expect(aprenderFixos(b, b.abilities)).toEqual(['Armas pesadas', 'Proteções pesadas'])
  })
})

describe('na criação e no nível', () => {
  const ocultista = (mais: Partial<Escolhas> = {}): Escolhas => ({ ...novasEscolhas(), classe: 'Ocultista', nex: 10, trilha: 'Graduado', ...mais })

  it('criação: a vaga vira pendência, some ao escolher e o ritual entra na ficha', () => {
    const e = ocultista()
    const [x] = escolhasEnsinadas(e)
    expect(x).toMatchObject({ nome: expect.stringContaining('Saber Ampliado'), vagas: [{ de: 1, ate: 1 }] })
    expect(pendencias(e).some((p) => /Saber Ampliado ensina/.test(p.texto))).toBe(true)
    const pronto = { ...e, aprendidos: { [x.chave]: ['cicatrizacao'] } }
    expect(pendencias(pronto).some((p) => /Saber Ampliado ensina/.test(p.texto))).toBe(false)
    expect(nomes(montarAgente(pronto))).toEqual(['Cicatrização'])
    // Um de 2º círculo não cabe.
    expect(nomes(montarAgente({ ...e, aprendidos: { [x.chave]: ['ritual-que-nao-existe'] } }))).toEqual([])
  })

  it('criação: a proficiência do poder escolhido vale no equipamento', () => {
    const e: Escolhas = { ...novasEscolhas(), classe: 'Combatente', nex: 30 }
    const pesada = itemPorId('protecao-pesada')!
    expect(semProficiencia(e, pesada)).toBe(true)
    const vaga = vagasDePoder(e).find((v) => v.nex === 30)!
    expect(semProficiencia({ ...e, poderes: { [vaga.chave]: 'combatente-protecao-pesada' } }, pesada)).toBe(false)
  })

  it('nível: só o que o nível novo trouxe; o que faltava de antes espera no cartão', () => {
    const a = agente({ nex: 20, info: { class: 'Ocultista', classCalc: 'Ocultista', track: 'Graduado' } }, 'graduado-saber-ampliado')
    const s = novaSubida(a, 25)
    const abertas = escolhasDaSubida(a, s)
    expect(abertas.map((x) => x.vagas)).toEqual([[{ tipo: 'ritual', de: 2, ate: 2 }]])
    expect(pendenciasDaSubida(a, s).some((p) => /ensina/.test(p.texto))).toBe(true)
    const doSegundo = 'aprimorar-fisico'
    expect(ritualPorId(doSegundo)?.circulo).toBe(2)
    const novo = passarDeNivel(a, { ...s, aprendidos: { [abertas[0].chave]: [doSegundo] } })
    expect(novo.rituals.list.map((r) => r.catalogId)).toEqual([doSegundo])
    expect(a.rituals.list).toEqual([])
    expect(vagasQueFaltam(novo, novo.abilities.find((h) => nomeDaHabilidade(h) === 'saber ampliado')!)).toEqual([{ tipo: 'ritual', de: 1, ate: 1 }])
    expect(escolhasAbertas(a, a)).toEqual([])
  })

  it('nível: o ritual certo do NEX 99% entra sozinho', () => {
    const a = agente({ nex: 95, info: { class: 'Ocultista', classCalc: 'Ocultista', track: 'Graduado' } }, 'graduado-saber-ampliado', 'graduado-grimorio-ritualistico')
    expect(nomes(passarDeNivel(a, novaSubida(a, 99)))).toContain('Conhecendo o Medo')
  })
})
