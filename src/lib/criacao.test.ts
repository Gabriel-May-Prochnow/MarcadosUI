import { describe, expect, it } from 'vitest'
import { calcular } from './calculos'
import { PODERES } from './catalogo'
import { CRIACAO_CLASSES, PERICIAS_ORIGEM } from './catalogo/criacao'
import {
  ORIGENS,
  arrumar,
  atributosFinais,
  conferirRequisito,
  cotaRituais,
  escolhasSchema,
  montarAgente,
  novasEscolhas,
  opcoesDaVaga,
  pendencias,
  periciasDaCriacao,
  podeMudarBase,
  poderPorId,
  poderesDaFicha,
  resumoEquipamento,
  semProficiencia,
  itemPorId,
  sugerirPericias,
  treinoDe,
  trilhasDaClasse,
  vagasDePoder,
  type Escolhas,
} from './criacao'
import { ATRIBUTOS, CHAVES_PERICIAS, NOMES_CLASSES } from './regras'

const com = (parcial: Partial<Escolhas>): Escolhas => ({ ...novasEscolhas(), ...parcial })
const textos = (e: Escolhas) => pendencias(e).map((p) => p.texto)

/** A personagem de exemplo do livro básico (p. 14 a 22). */
const bianca = () =>
  com({
    nome: 'Bianca',
    origem: 'Investigador',
    classe: 'Especialista',
    base: { AGI: 2, FOR: 0, INT: 3, PRE: 3, VIG: 1 },
    pericias: ['atualidades', 'ciencias', 'diplomacia', 'intuicao', 'medicina', 'pilotagem', 'pontaria', 'tecnologia', 'vontade', 'crime'],
    perito: ['ciencias', 'investigacao'],
  })

describe('dados da criação', () => {
  it('as origens com perícias existem no catálogo e as perícias também', () => {
    for (const [nome, p] of Object.entries(PERICIAS_ORIGEM)) {
      expect(ORIGENS.some((o) => o.nome === nome), nome).toBe(true)
      expect(new Set(p).size).toBe(2)
      for (const x of p) expect(CHAVES_PERICIAS).toContain(x)
    }
    // Do livro básico, só o Amnésico escolhe (com o mestre).
    expect(ORIGENS.filter((o) => o.poder.fonte[0] === 'base' && !o.pericias).map((o) => o.nome)).toEqual(['Amnésico'])
    // Do Sobrevivendo ao Horror, o Profetizado escolhe uma.
    expect(ORIGENS.filter((o) => o.poder.fonte[0] === 'sah' && !o.pericias).map((o) => [o.nome, o.fixa])).toEqual([['Profetizado', 'vontade']])
    // Dos Arquivos Secretos, todas têm as perícias; duas oferecem pares.
    expect(ORIGENS.filter((o) => o.poder.fonte[0].startsWith('as') && !o.pericias).map((o) => [o.nome, o.pares?.length])).toEqual([['Ferido por Ritual', 3], ['Treinado pela Hell Hunters', 2]])
    for (const o of ORIGENS) for (const x of o.pares ?? []) for (const p of x.pericias) expect(CHAVES_PERICIAS).toContain(p)
    expect(new Set(ORIGENS.map((o) => o.nome)).size).toBe(ORIGENS.length)
  })

  it('cada classe tem habilidades do catálogo, sugestão válida e trilhas', () => {
    for (const nome of NOMES_CLASSES) {
      const c = CRIACAO_CLASSES[nome]
      for (const [id] of c.habilidades) expect(poderPorId(id), id).toBeTruthy()
      expect(ATRIBUTOS.reduce((t, a) => t + c.atributos[a], 0), nome).toBe(nome === 'Sobrevivente' ? 8 : 9)
      expect(Math.max(...Object.values(c.atributos))).toBeLessThanOrEqual(3)
      for (const p of [...c.fixas, ...c.opcoes.flat(), ...c.pericias]) expect(CHAVES_PERICIAS).toContain(p)
      // As trilhas do sobrevivente vêm por estágio (`sobreviventeSubir.ts`).
      if (nome !== 'Sobrevivente') expect(trilhasDaClasse(nome).length, nome).toBeGreaterThanOrEqual(4)
    }
  })
})

describe('regras da criação', () => {
  it('a personagem de exemplo do livro fecha sem pendências', () => {
    const e = bianca()
    expect(periciasDaCriacao(e).livres).toBe(10)
    expect(pendencias(e)).toEqual([])
    const a = montarAgente(e)
    const c = calcular(a)
    expect([c.pv.max, c.pe.max, c.san.max]).toEqual([17, 6, 16])
    expect(a.resources.pv.current).toBe(17)
    expect(a.skills.investigacao.training).toBe(5)
    expect(a.skills.luta.training).toBe(0)
    expect(a.abilities.map((h) => h.title)).toEqual(['Faro para Pistas', 'Eclético', 'Perito'])
    expect(a.classChoices.expertSkills).toEqual(['ciencias', 'investigacao'])
  })

  it('atributos: máximo 3, um só em 0, e o ponto dele volta', () => {
    const e = novasEscolhas()
    expect(podeMudarBase(e, 'FOR', -1)).toBe(true)
    e.base.FOR = 0
    expect(podeMudarBase(e, 'AGI', -1)).toBe(false)
    e.base = { AGI: 3, FOR: 0, INT: 3, PRE: 2, VIG: 1 }
    expect(podeMudarBase(e, 'AGI', 1)).toBe(false)
    expect(podeMudarBase(e, 'VIG', 1)).toBe(false)
    expect(podeMudarBase(e, 'PRE', -1)).toBe(true)
  })

  it('perícia repetida entre origem e classe vira outra à escolha', () => {
    const e = com({ origem: 'Teórico da Conspiração', classe: 'Ocultista' })
    expect(periciasDaCriacao(e).livres).toBe(3 + 1 + 1)
    expect(periciasDaCriacao(e).repetidas).toEqual(['ocultismo'])
    // Também quando é o jogador que marca as perícias da origem.
    expect(periciasDaCriacao(com({ origem: 'Amnésico', periciasOrigem: ['ocultismo', 'vontade'], classe: 'Ocultista' })).livres).toBe(3 + 1 + 2)
    const profetizado = com({ origem: 'Profetizado', classe: 'Combatente', opcoesClasse: ['luta', 'fortitude'] })
    expect(periciasDaCriacao(profetizado).origem).toEqual(['vontade'])
    expect(periciasDaCriacao({ ...profetizado, periciasOrigem: ['', 'artes'] }).origem).toEqual(['vontade', 'artes'])
    expect(periciasDaCriacao(com({ origem: 'Artista', classe: 'Ocultista' }))).toMatchObject({ livres: 3 + 1, repetidas: [] })
    // Origem com pares: só vale um par inteiro.
    expect(periciasDaCriacao(com({ origem: 'Ferido por Ritual' })).origem).toEqual([])
    expect(periciasDaCriacao(com({ origem: 'Ferido por Ritual', periciasOrigem: ['ocultismo', 'reflexos'] })).origem).toEqual(['ocultismo', 'reflexos'])
    expect(periciasDaCriacao(com({ origem: 'Ferido por Ritual', periciasOrigem: ['ocultismo', 'artes'] })).origem).toEqual([])
    const militar = com({ origem: 'Militar', classe: 'Combatente', opcoesClasse: ['pontaria', 'fortitude'] })
    expect(periciasDaCriacao(militar).livres).toBe(1 + 1 + 1)
  })

  it('a sugestão de perícias completa a conta em todas as classes e origens', () => {
    for (const o of ORIGENS)
      for (const classe of NOMES_CLASSES) {
        const e = com({ origem: o.nome, periciasOrigem: ['artes', 'crime'], classe, opcoesClasse: ['luta', 'fortitude'], base: { ...CRIACAO_CLASSES[classe].atributos } })
        e.pericias = sugerirPericias(e)
        const p = periciasDaCriacao(e)
        expect(e.pericias.length).toBe(p.livres)
        expect(new Set([...p.origem, ...p.classe, ...e.pericias]).size).toBe(p.treinadas.length)
        expect(arrumar(e).pericias).toEqual(e.pericias)
      }
  })

  it('graus de treinamento: veterano no 35%, expert só no 70%', () => {
    const e = com({ classe: 'Combatente', pericias: ['crime'], grau35: ['crime'], grau70: ['crime'], nex: 35 })
    expect(treinoDe(e, 'crime')).toBe(10)
    expect(treinoDe({ ...e, nex: 70 }, 'crime')).toBe(15)
    expect(treinoDe({ ...e, nex: 5 }, 'crime')).toBe(5)
    expect(treinoDe({ ...e, nex: 70 }, 'artes')).toBe(0)
  })

  it('vagas de poder pelo NEX', () => {
    const chaves = (nex: number, origem = '') => vagasDePoder(com({ classe: 'Combatente', nex, origem })).map((v) => v.chave)
    expect(chaves(5)).toEqual([])
    expect(chaves(5, 'Cultista Arrependido')).toEqual(['origem'])
    expect(chaves(50)).toEqual(['15', '30', '45', 'versatilidade'])
    expect(chaves(99)).toHaveLength(7)
  })

  it('opções de uma vaga: sem as de outra classe, sem repetir', () => {
    const e = com({ classe: 'Combatente', nex: 50, trilha: 'Aniquilador', poderes: { '15': 'combatente-golpe-pesado' } })
    const [, v30, , versatil] = vagasDePoder(e)
    const ids = opcoesDaVaga(e, v30).map((p) => p.id)
    expect(ids).not.toContain('combatente-golpe-pesado')
    expect(ids).not.toContain('combatente-transcender')
    expect(ids).toContain('sangue-de-ferro')
    expect(ids.some((id) => id.startsWith('ocultista-'))).toBe(false)
    const deTrilha = opcoesDaVaga(e, versatil).filter((p) => p.tipo === 'trilha')
    expect(deTrilha.length).toBeGreaterThan(0)
    expect(deTrilha.every((p) => p.nex === 10 && p.trilha !== 'Aniquilador')).toBe(true)
  })

  it('confere os pré-requisitos que sabe ler', () => {
    const e = com({ classe: 'Combatente', nex: 30, base: { AGI: 1, FOR: 3, INT: 1, PRE: 1, VIG: 3 }, opcoesClasse: ['luta', 'fortitude'] })
    const [v15, v30] = vagasDePoder(e)
    const pede = (requisitos: string, v = v15) => conferirRequisito({ ...poderPorId('calejado')!, requisitos }, e, v)
    expect(pede('For 2')).toBe('ok')
    expect(pede('For 2, treinado em Luta')).toBe('ok')
    expect(pede('Agi 3, treinado em Luta ou Pontaria')).toBe('falta')
    expect(pede('treinado em Luta ou Pontaria')).toBe('ok')
    expect(pede('treinado em Luta e Pontaria')).toBe('falta')
    expect(pede('Vig 4 ou For 3')).toBe('ok')
    expect(pede('NEX 30%')).toBe('falta')
    expect(pede('NEX 30%', v30)).toBe('ok')
    for (const id of ['combatente-segurar-o-gatilho', 'hb-arcano-segurar-o-gatilho']) expect(conferirRequisito(poderPorId(id)!, e, v30)).toBe('falta')
    expect(pede('Sangue 1')).toBe('falta')
    expect(pede('Proteção Pesada')).toBe('falta')
    expect(pede('ter cicatrizes')).toBe('conferir')
    e.poderes = { '15': 'sangue-de-ferro' }
    expect(pede('Sangue 1', v30)).toBe('ok')
    for (const p of PODERES) expect(['ok', 'falta', 'conferir']).toContain(conferirRequisito(p, e, v15))
  })

  it('cota de rituais do Ocultista', () => {
    const cota = (nex: number) => cotaRituais(com({ classe: 'Ocultista', nex }))
    expect(cota(5)).toEqual({ total: 3, doCirculo: [3, 0, 0, 0] })
    expect(cota(25)).toEqual({ total: 7, doCirculo: [7, 1, 0, 0] })
    expect(cota(99)).toEqual({ total: 22, doCirculo: [22, 16, 10, 4] })
    expect(cotaRituais(com({ classe: 'Combatente' }))).toBeNull()
  })

  it('Arcano e Holista: perícias, graus e rituais do Homebrews 1.1', () => {
    const conta = (e: Parameters<typeof com>[0]) => {
      const { classe, livres, grau, repetidas } = periciasDaCriacao(com(e))
      return { classe, livres, grau, repetidas }
    }
    expect(conta({ classe: 'Arcano', origem: 'Artista', opcoesClasse: ['luta'] })).toEqual({ classe: ['ocultismo', 'luta'], livres: 2 + 1, grau: 2 + 1, repetidas: [] })
    expect(conta({ classe: 'Holista', origem: 'Artista' })).toEqual({ classe: ['ocultismo'], livres: 5 + 1, grau: 5 + 1, repetidas: [] })
    expect(conta({ classe: 'Holista', origem: 'Cultista Arrependido' })).toMatchObject({ livres: 5 + 1 + 1, repetidas: ['ocultismo'] })
    for (const classe of ['Arcano', 'Holista'] as const) {
      const cota = (nex: number) => cotaRituais(com({ classe, nex }))
      expect(cota(5)).toBeNull()
      expect(cota(10)).toEqual({ total: 2, doCirculo: [2, 0, 0, 0] })
      expect(cota(25)).toEqual({ total: 3, doCirculo: [3, 0, 0, 0] })
      expect(cota(60)).toEqual({ total: 7, doCirculo: [7, 4, 1, 0] })
      expect(cota(99)).toEqual({ total: 10, doCirculo: [10, 7, 4, 1] })
    }
    expect(poderesDaFicha(com({ classe: 'Holista', nex: 40 })).map((p) => p.poder.nome)).toEqual(['Estudo Individual', 'Marcado pelo Outro Lado', 'Expansão de Repertório', 'Estudo Ampliado'])
  })

  it('afinidade: pede no NEX 50%, aceita ficar sem, e o elemento vira o tema da ficha', () => {
    const pede = (e: Escolhas) => pendencias(e).some((p) => p.texto.includes('afinidade'))
    expect(pede(com({ classe: 'Combatente', nex: 45 }))).toBe(false)
    expect(pede(com({ classe: 'Combatente', nex: 50 }))).toBe(true)
    expect(pede(com({ classe: 'Combatente', nex: 50, afinidade: 'nenhuma' }))).toBe(false)
    expect(montarAgente(com({ nex: 50, afinidade: 'energia' }))).toMatchObject({ affinity: 'energia', theme: 'energia' })
    expect(montarAgente(com({ nex: 50, afinidade: 'nenhuma' }))).toMatchObject({ affinity: 'nenhuma', theme: '' })
    expect(arrumar(com({ nex: 45, afinidade: 'energia' })).afinidade).toBe('')
  })

  it('Versatilidade do Arcano alcança os poderes e as trilhas de Combatente; as outras vagas, não', () => {
    const e = com({ classe: 'Arcano', nex: 50 })
    const vagas = vagasDePoder(e)
    const classes = (chave: string) => new Set(opcoesDaVaga(e, vagas.find((v) => v.chave === chave)!).filter((p) => p.classe).map((p) => `${p.classe} ${p.tipo}`))
    expect(classes('30')).toEqual(new Set(['Arcano classe']))
    expect(classes('versatilidade')).toEqual(new Set(['Arcano classe', 'Arcano trilha', 'Combatente classe', 'Combatente trilha']))
  })

  it('mudar de classe tira o que não vale mais', () => {
    const e = arrumar({ ...bianca(), nex: 15, trilha: 'Infiltrador', poderes: { '15': 'especialista-hacker' }, classe: 'Ocultista', rituais: ['ancora-temporal', 'apagar-as-luzes'] })
    expect([e.trilha, e.poderes, e.perito]).toEqual(['', {}, []])
    expect(e.pericias).not.toContain('vontade')
    expect(e.rituais).toEqual(['apagar-as-luzes'])
  })
})

describe('ficha pronta', () => {
  it('Transcender tira a Sanidade daquele NEX, e o Cultista começa com metade', () => {
    const base = com({ classe: 'Combatente', nex: 15 })
    const san = (e: Escolhas) => calcular(montarAgente(e)).san.max
    expect(san(base)).toBe(12 + 2 * 3)
    expect(san({ ...base, poderes: { '15': 'sangue-de-ferro' } })).toBe(12 + 3)
    expect(san(com({ classe: 'Ocultista', origem: 'Cultista Arrependido', poderes: { origem: 'sangue-de-ferro' } }))).toBe(10)
  })

  it('números das origens', () => {
    const calc = (origem: string, nex = 5) => calcular(montarAgente(com({ classe: 'Combatente', origem, nex })))
    expect(calc('Policial').defesa).toBe(13)
    expect(calc('Desgarrado', 25).pv.max - calc('Policial', 25).pv.max).toBe(5)
    expect(calc('Vítima', 25).san.max - calc('Policial', 25).san.max).toBe(5)
    expect(calc('Universitário', 5).pe.max - calc('Policial', 5).pe.max).toBe(1)
    expect(calc('Universitário', 25).pe.max - calc('Policial', 25).pe.max).toBe(3)
  })

  it('equipamento: arma equipada vira ataque, proteção entra na Defesa, limites da patente', () => {
    const e = com({ classe: 'Combatente', itens: [{ id: 'espada', qtd: 1, equipado: true }, { id: 'protecao-leve', qtd: 1, equipado: true }, { id: 'corda', qtd: 2, equipado: true }] })
    const a = montarAgente(e)
    expect(a.attacks.map((x) => x.name)).toEqual(['Espada'])
    expect(a.attacks[0].itemId).toBe(a.inventory.items[0].id)
    expect(calcular(a).defesa).toBe(16)
    expect(a.inventory.items[2]).toMatchObject({ qty: 2, equipped: false })
    expect(resumoEquipamento(e)).toMatchObject({ carga: 5, cargaMax: 5, porCategoria: [2, 0, 0, 0], semProficiencia: [] })
    expect(semProficiencia(com({ classe: 'Ocultista' }), itemPorId('espada')!)).toBe(true)
    expect(semProficiencia(com({ classe: 'Combatente' }), itemPorId('protecao-pesada')!)).toBe(true)
    expect(textos({ ...e, itens: [{ id: 'espada', qtd: 3, equipado: false }] })).toContain('Itens de categoria I: 3 de 2 da patente')
  })

  it('NEX alto completo: sem pendência inesperada e trilha com os poderes certos', () => {
    const e = com({ nome: 'X', classe: 'Ocultista', origem: 'Acadêmico', nex: 65, trilha: trilhasDaClasse('Ocultista')[0].nome })
    expect(poderesDaFicha(e).filter((p) => p.poder.tipo === 'trilha')).toHaveLength(3)
    expect(textos(e).filter((t) => t.startsWith('Escolher:'))).toHaveLength(5)
  })

  it('rascunho vazio monta uma ficha válida e rascunho estragado volta ao padrão', () => {
    expect(montarAgente(novasEscolhas()).nex).toBe(5)
    const e = escolhasSchema.parse({ nome: 3, nex: 7, classe: 'Mago', base: { AGI: 'x' }, pericias: ['crime', 'crime', 'voar'], itens: [{ id: 1 }], trilha: 'Y' })
    expect(e).toMatchObject({ nome: '', nex: 5, classe: '', pericias: ['crime'], itens: [], trilha: 'Y' })
    expect(atributosFinais(e).AGI).toBe(1)
    expect(montarAgente({ ...e, itens: [{ id: 'nao-existe', qtd: 1, equipado: true }], rituais: ['nada'], poderes: { '15': 'nada' } }).inventory.items).toEqual([])
  })
})
