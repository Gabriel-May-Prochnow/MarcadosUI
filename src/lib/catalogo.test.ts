import { describe, expect, it } from 'vitest'
import {
  ITENS,
  LIVROS,
  MODIFICACOES,
  aumentoDeCategoria,
  aplicarModificacao,
  bonusDeAtaque,
  conflitoModificacao,
  alvoDoItem,
  modificacaoDoCatalogo,
  PODERES,
  RITUAIS,
  TIPOS_PODER,
  habilidadeDoCatalogo,
  itemDoCatalogo,
  ritualDoCatalogo,
} from './catalogo'
import { agenteSchema, habilidadeSchema, itemSchema, modificacaoSchema, ritualSchema } from './esquema'
import { expressaoValida } from './dados'
import { AMEACAS } from './catalogo/ameacas'
import { SEM_TESTE_DE_ATAQUE } from './mesa/ameacas'
import {
  ALCANCES_ATAQUE,
  elementosOpressores,
  CHAVES_TIPOS_ITEM,
  ELEMENTOS,
  EMPUNHADURAS,
  EXECUCOES,
  PROFICIENCIAS_ARMA,
  TIPOS_ARMA,
  TIPOS_DANO,
} from './regras'

const LIVROS_VALIDOS: string[] = LIVROS.map((l) => l.chave)

function idsUnicos(lista: { id: string }[]) {
  const ids = lista.map((x) => x.id)
  expect(new Set(ids).size).toBe(ids.length)
  for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
}

/** Garante que o catálogo não carrega texto corrido (descrições dos livros). */
function semTextoLongo(valor: unknown, caminho = ''): void {
  if (typeof valor === 'string') {
    expect(valor.length, `${caminho} longo demais`).toBeLessThanOrEqual(60)
  } else if (Array.isArray(valor)) {
    valor.forEach((v, i) => semTextoLongo(v, `${caminho}[${i}]`))
  } else if (valor && typeof valor === 'object') {
    for (const [k, v] of Object.entries(valor)) semTextoLongo(v, `${caminho}.${k}`)
  }
}

function fonteValida([livro, pagina]: [string, number]) {
  expect(LIVROS_VALIDOS).toContain(livro)
  expect(Number.isInteger(pagina) && pagina > 0).toBe(true)
}

describe('catálogo de rituais', () => {
  it('tem os rituais dos dois livros', () => {
    expect(RITUAIS.filter((r) => r.fonte[0] === 'base')).toHaveLength(82)
    expect(RITUAIS.filter((r) => r.fonte[0] === 'sah')).toHaveLength(16)
  })

  it('tem entradas com a forma esperada', () => {
    idsUnicos(RITUAIS)
    for (const r of RITUAIS) {
      expect(r.nome.trim()).not.toBe('')
      expect(ELEMENTOS).toContain(r.elemento)
      expect([1, 2, 3, 4]).toContain(r.circulo)
      // Passagem de Conhecimento Expandido leva um dia inteiro; a tela aceita o que estiver escrito.
      expect([...EXECUCOES, '1 dia']).toContain(r.execucao)
      for (const f of r.formas ?? []) if (f) expect(expressaoValida(f), `${r.nome}: ${f}`).toBe(true)
      for (const c of r.custoExtra ?? []) expect(c).toBeGreaterThanOrEqual(0)
      fonteValida(r.fonte)
      semTextoLongo(r, r.id)
    }
  })

  it('converte para o esquema do agente com descrição vazia', () => {
    for (const r of RITUAIS) {
      const ritual = ritualDoCatalogo(r)
      expect(ritualSchema.parse(ritual)).toEqual(ritual)
      expect(ritual.description).toBe('')
      expect(ritual.catalogId).toBe(r.id)
    }
    const cicatrizacao = ritualDoCatalogo(RITUAIS.find((r) => r.id === 'cicatrizacao')!)
    expect(cicatrizacao.forms).toEqual({ normal: '3d8+3', discente: '5d8+5', verdadeiro: '7d8+7' })
    expect(cicatrizacao.extraCost).toEqual({ discente: 2, verdadeiro: 9 })
    expect(cicatrizacao.reference).toBe('Livro básico, p. 126')
  })
})

describe('catálogo de itens', () => {
  it('tem entradas com a forma esperada', () => {
    idsUnicos(ITENS)
    expect(ITENS.length).toBeGreaterThan(150)
    for (const i of ITENS) {
      expect(CHAVES_TIPOS_ITEM).toContain(i.tipo)
      expect(i.categoria).toBeGreaterThanOrEqual(0)
      expect(i.categoria).toBeLessThanOrEqual(4)
      expect(i.espacos).toBeGreaterThanOrEqual(0)
      // Toda arma tem números de arma; itens amaldiçoados que são armas também podem ter.
      if (i.tipo === 'arma') expect(i.arma, i.nome).toBeDefined()
      if (i.arma) expect(['arma', 'amaldicoado'], i.nome).toContain(i.tipo)
      for (const e of i.arma?.tabelaDano ?? []) expect(expressaoValida(e), i.nome).toBe(true)
      if (i.arma?.danoAdicional) {
        expect(expressaoValida(i.arma.danoAdicional.dano), i.nome).toBe(true)
        expect(TIPOS_DANO).toContain(i.arma.danoAdicional.tipoDano)
      }
      if (i.elemento) expect(ELEMENTOS).toContain(i.elemento)
      if (i.arma) {
        expect(expressaoValida(i.arma.dano), i.nome).toBe(true)
        if (i.arma.danoSecundario) expect(expressaoValida(i.arma.danoSecundario)).toBe(true)
        expect(TIPOS_DANO).toContain(i.arma.tipoDano)
        expect(ALCANCES_ATAQUE).toContain(i.arma.alcance)
        expect(PROFICIENCIAS_ARMA).toContain(i.arma.proficiencia)
        expect(TIPOS_ARMA).toContain(i.arma.tipoArma)
        expect(EMPUNHADURAS).toContain(i.arma.empunhadura)
        const [margem, mult] = i.arma.critico
        expect(margem).toBeGreaterThanOrEqual(18)
        expect(mult).toBeGreaterThanOrEqual(2)
      }
      fonteValida(i.fonte)
      semTextoLongo(i, i.id)
    }
  })

  it('converte para o esquema do agente', () => {
    for (const i of ITENS) {
      const item = itemDoCatalogo(i)
      expect(itemSchema.parse(item)).toEqual(item)
      expect(item.description).toBe('')
    }
    const revolver = itemDoCatalogo(ITENS.find((i) => i.id === 'revolver')!)
    expect(revolver.weapon).toMatchObject({ damage: '2d6', critMargin: 19, critMult: 3, skill: 'pontaria', damageAttr: null })
    const faca = itemDoCatalogo(ITENS.find((i) => i.id === 'faca')!)
    expect(faca.weapon).toMatchObject({ skill: 'luta', damageAttr: 'FOR', range: 'Curto' })
    expect(itemDoCatalogo(ITENS.find((i) => i.id === 'protecao-pesada')!).defense).toBe(10)
  })
})

describe('catálogo de poderes', () => {
  it('tem entradas com a forma esperada', () => {
    idsUnicos(PODERES)
    expect(PODERES.length).toBeGreaterThan(250)
    for (const p of PODERES) {
      expect(TIPOS_PODER).toContain(p.tipo)
      if (p.tipo === 'trilha') expect(p.trilha).toBeTruthy()
      if (p.tipo === 'classe' || p.tipo === 'trilha') expect(p.classe).toBeTruthy()
      if (p.tipo === 'origem') expect(p.origem).toBeTruthy()
      // Transmissão: elemento novo dos Arquivos Secretos #5, fora da lista de elementos da ficha.
      if (p.tipo === 'paranormal') for (const el of p.elemento!.split(' e ')) expect([...ELEMENTOS, 'Transmissão']).toContain(el)
      if (p.custo) expect(p.custo).toMatch(/^\d+ PE$/)
      fonteValida(p.fonte)
      semTextoLongo(p, p.id)
    }
    // Cada trilha tem quatro habilidades (NEX 10, 40, 65 e 99) ou duas (sobrevivente).
    const trilhas = new Map<string, number>()
    for (const p of PODERES) {
      if (p.trilha) trilhas.set(`${p.classe}/${p.trilha}`, (trilhas.get(`${p.classe}/${p.trilha}`) ?? 0) + 1)
    }
    for (const [trilha, n] of trilhas) expect([2, 4], trilha).toContain(n)
  })

  it('converte para o esquema do agente, com automação conhecida', () => {
    for (const p of PODERES) {
      const h = habilidadeDoCatalogo(p)
      expect(habilidadeSchema.parse(h)).toEqual(h)
      expect(h.description).toBe('')
    }
    const sangue = habilidadeDoCatalogo(PODERES.find((p) => p.id === 'sangue-de-ferro')!)
    expect(sangue.automation).toEqual([{ target: 'pv.max', perNex: 2, flat: 0 }])
    expect(sangue.element).toBe('Sangue')
  })

  it('agentes antigos ganham os campos novos com padrão', () => {
    const a = agenteSchema.parse({
      abilities: [{ title: 'x' }],
      rituals: { list: [{ name: 'y' }] },
      inventory: { items: [{ name: 'z' }] },
    })
    expect(a.abilities[0]).toMatchObject({ catalogId: '', reference: '' })
    expect(a.rituals.list[0]).toMatchObject({ catalogId: '', reference: '' })
    expect(a.inventory.items[0]).toMatchObject({ catalogId: '', reference: '', defense: 0 })
  })
})

describe('homebrew (não oficial)', () => {
  it('fica separado dos livros oficiais', () => {
    const hb = LIVROS.find((l) => l.chave === 'homebrew')!
    expect(hb.oficial).toBe(false)
    expect(LIVROS.filter((l) => l.oficial).map((l) => l.chave)).toEqual(['base', 'sah', 'as01', 'as02', 'as03', 'as04', 'as05', 'as06', 'as07', 'as09', 'as11'])
    const doHomebrew = PODERES.filter((p) => p.fonte[0] === 'homebrew')
    expect(doHomebrew.length).toBeGreaterThan(50)
    for (const p of doHomebrew) expect(p.id.startsWith('hb-')).toBe(true)
    // Nenhuma entrada oficial usa a fonte do homebrew, e vice-versa.
    for (const p of PODERES) expect(p.id.startsWith('hb-')).toBe(p.fonte[0] === 'homebrew')
    expect(habilidadeDoCatalogo(doHomebrew[0]).reference).toContain('não oficial')
  })
})

describe('catálogo de modificações e maldições', () => {
  it('tem entradas com a forma esperada', () => {
    idsUnicos(MODIFICACOES)
    expect(MODIFICACOES.filter((m) => m.tipo === 'maldicao' && ['base', 'sah'].includes(m.fonte[0]))).toHaveLength(35)
    for (const m of MODIFICACOES) {
      expect(['arma', 'municao', 'protecao', 'acessorio']).toContain(m.alvo)
      expect(m.categoria).toBe(m.tipo === 'maldicao' ? 2 : 1)
      expect(m.tipo === 'maldicao').toBe(m.elemento !== undefined)
      if (m.elemento) expect(ELEMENTOS).toContain(m.elemento)
      if (m.efeitos?.danoExtra) expect(expressaoValida(m.efeitos.danoExtra)).toBe(true)
      for (const id of m.incompativel ?? []) expect(MODIFICACOES.some((x) => x.id === id)).toBe(true)
      fonteValida(m.fonte)
      semTextoLongo(m, m.id)
    }
  })

  it('converte para o esquema do agente com descrição vazia', () => {
    for (const m of MODIFICACOES) {
      const mod = modificacaoDoCatalogo(m)
      expect(modificacaoSchema.parse(mod)).toEqual(mod)
      expect(mod.description).toBe('')
      expect(mod.catalogId).toBe(m.id)
    }
    const lanc = modificacaoDoCatalogo(MODIFICACOES.find((m) => m.id === 'arma-lancinante')!)
    expect(lanc).toMatchObject({ kind: 'maldicao', element: 'Sangue', reference: 'Livro básico, p. 146' })
  })

  it('calcula o aumento de categoria', () => {
    expect(aumentoDeCategoria([])).toBe(0)
    expect(aumentoDeCategoria([{ kind: 'modificacao' }, { kind: 'modificacao' }])).toBe(2)
    expect(aumentoDeCategoria([{ kind: 'maldicao' }])).toBe(2)
    expect(aumentoDeCategoria([{ kind: 'maldicao' }, { kind: 'maldicao' }, { kind: 'modificacao' }])).toBe(4)
  })
})

describe('aplicar modificação do catálogo', () => {
  it('ajusta categoria e números e desfaz ao tirar', () => {
    const katana = itemDoCatalogo(ITENS.find((i) => i.id === 'katana')!)
    const perigosa = MODIFICACOES.find((m) => m.id === 'arma-perigosa')!
    const lanc = MODIFICACOES.find((m) => m.id === 'arma-lancinante')!
    aplicarModificacao(katana, perigosa, 1)
    aplicarModificacao(katana, lanc, 1)
    expect(katana.category).toBe(4)
    expect(katana.weapon!.critMargin).toBe(17)
    expect(katana.mods.map((m) => m.kind)).toEqual(['modificacao', 'maldicao'])
    aplicarModificacao(katana, lanc, -1)
    aplicarModificacao(katana, perigosa, -1)
    expect(katana.category).toBe(1)
    expect(katana.weapon!.critMargin).toBe(19)
    expect(katana.mods).toEqual([])

    const leve = itemDoCatalogo(ITENS.find((i) => i.id === 'protecao-leve')!)
    aplicarModificacao(leve, MODIFICACOES.find((m) => m.id === 'protecao-reforcada')!, 1)
    expect(leve).toMatchObject({ defense: 7, spaces: 3, category: 2 })
    expect(alvoDoItem('geral')).toBe('acessorio')
  })
})

describe('conflitos e bônus de ataque', () => {
  const pega = (id: string) => MODIFICACOES.find((m) => m.id === id)!
  const comMods = (...ids: string[]) => ids.map((id) => modificacaoDoCatalogo(pega(id)))

  it('barra iguais, incompatíveis e elementos opressores', () => {
    expect(conflitoModificacao(comMods('arma-cruel'), pega('arma-cruel'))).toMatch(/não se acumulam/)
    expect(conflitoModificacao(comMods('protecao-reforcada'), pega('protecao-discreta'))).toMatch(/Reforçada/)
    // Morte oprime Sangue; Sangue oprime Conhecimento.
    expect(conflitoModificacao(comMods('arma-erosiva'), pega('arma-lancinante'))).toMatch(/opressores/)
    expect(conflitoModificacao(comMods('arma-lancinante'), pega('arma-ritualistica'))).toMatch(/opressores/)
    // Morte e Conhecimento não se oprimem; modificação não tem elemento.
    expect(conflitoModificacao(comMods('arma-erosiva'), pega('arma-ritualistica'))).toBeNull()
    expect(conflitoModificacao(comMods('arma-erosiva'), pega('arma-cruel'))).toBeNull()
    expect(elementosOpressores('Energia', 'Morte')).toBe(true)
    expect(elementosOpressores('Energia', 'Sangue')).toBe(false)
  })

  it('soma os bônus fixos das modificações da arma', () => {
    const b = bonusDeAtaque(comMods('arma-certeira', 'arma-cruel', 'arma-lancinante', 'arma-antielemento'))
    expect(b.attackBonus).toBe(2)
    expect(b.extraDamage).toBe('2+1d8')
    expect(expressaoValida(`1d10+${b.extraDamage}`)).toBe(true)
    expect(b.additionalDamage).toEqual([])
    const erosiva = bonusDeAtaque(comMods('arma-erosiva'))
    expect(erosiva.additionalDamage).toEqual([{ id: 'mod-arma-erosiva', value: '1d8', damageType: 'Morte', multipliesOnCrit: false }])
    expect(bonusDeAtaque([{ ...comMods('arma-cruel')[0], catalogId: '' }]).extraDamage).toBe('')
  })
})

describe('catálogo de ameaças', () => {
  const TESTE = /^-?\d+d20([+-]\d+)?$/
  const DANO = /^\d+d\d+([+-]\d+)? [A-Za-zÀ-ú]+( \+ \d+d\d+([+-]\d+)? [A-Za-zÀ-ú]+)?$/

  it('tem entradas com a forma esperada', () => {
    idsUnicos(AMEACAS)
    for (const a of AMEACAS) {
      expect(Number.isInteger(a.vd) && a.vd > 0, a.id).toBe(true)
      expect(a.tipo, a.id).toMatch(/^(Criatura|Pessoa|Animal|Relíquia) /)
      expect(a.defesa, a.id).toBeGreaterThan(0)
      expect(a.pv, a.id).toBeGreaterThan(0)
      if (a.machucado !== undefined) expect(a.machucado, a.id).toBeLessThanOrEqual(a.pv)
      for (const k of ['fortitude', 'reflexos', 'vontade', 'percepcao', 'iniciativa'] as const)
        if (a[k] !== undefined) expect(a[k], `${a.id}.${k}`).toMatch(TESTE)
      for (const v of Object.values(a.atributos)) if (v !== null) expect(Number.isInteger(v) && v >= 0 && v <= 7, a.id).toBe(true)
      for (const el of a.elementos) expect([...ELEMENTOS, 'Transmissão'], a.id).toContain(el)
      if (a.presenca) {
        expect(a.presenca.dano, a.id).toMatch(/^\d+d\d+$/)
        expect(a.presenca.nexImune, a.id).toBeLessThanOrEqual(99)
      }
      for (const x of a.ataques) {
        expect(x.teste, a.id).toMatch(TESTE)
        expect(x.dano, a.id).toMatch(DANO)
        expect(expressaoValida(x.dano.split(' ')[0]), a.id).toBe(true)
        expect(x.quantidade, a.id).toBeGreaterThanOrEqual(1)
      }
      fonteValida(a.fonte)
      semTextoLongo(a, a.id)
    }
  })

  it('tem as ameaças de cada livro', () => {
    const porLivro = (l: string) => AMEACAS.filter((a) => a.fonte[0] === l).length
    // Livro de Regras: 48 criaturas (com as 4 relíquias e a degolificada) e 18 pessoas e animais.
    expect(porLivro('base')).toBe(66)
    expect(porLivro('sah')).toBe(30)
  })

  it('em todos os livros, só fica sem ataques quem não tem teste de ataque', () => {
    const sem = AMEACAS.filter((a) => !a.ataques.length).map((a) => a.id)
    expect(sem.sort()).toEqual([...SEM_TESTE_DE_ATAQUE].sort())
  })
})

describe('catálogo sem repetição', () => {
  // Mesmo nome no mesmo livro só se for outra coisa (ex.: trilha de outra classe).
  const chaves = <T,>(lista: T[], chave: (x: T) => string) => {
    const vistos = lista.map(chave)
    return vistos.filter((c, i) => vistos.indexOf(c) !== i)
  }
  it('não repete nome no mesmo livro', () => {
    expect(chaves(RITUAIS, (r) => `${r.nome}/${r.fonte[0]}`)).toEqual([])
    expect(chaves(ITENS, (i) => `${i.nome}/${i.fonte[0]}`)).toEqual([])
    expect(chaves(MODIFICACOES, (m) => `${m.nome}/${m.alvo}/${m.fonte[0]}`)).toEqual([])
    expect(chaves(PODERES, (p) => `${p.nome}/${p.classe ?? ''}/${p.trilha ?? ''}/${p.fonte[0]}`)).toEqual([])
    expect(chaves(AMEACAS, (a) => `${a.nome}/${a.fonte[0]}`)).toEqual([])
  })

  it('identifica os Arquivos Secretos pelo prefixo do id', () => {
    for (const x of [...RITUAIS, ...ITENS, ...MODIFICACOES, ...PODERES, ...AMEACAS])
      if (x.fonte[0].startsWith('as')) expect(x.id.startsWith(`${x.fonte[0]}-`), x.id).toBe(true)
  })
})

describe('armas amaldiçoadas do catálogo', () => {
  it('levam os números de arma e o dano paranormal para o item', () => {
    const faca = ITENS.find((i) => i.id === 'as02-faca-predadora')!
    const item = itemDoCatalogo(faca)
    expect(item.kind).toBe('amaldicoado')
    expect(item.weapon).toMatchObject({ damage: '1d4', critMargin: 19, critMult: 3, damageType: 'Perfuração', range: 'Curto' })
    expect(item.weapon!.additionalDamage).toEqual([{ id: 'arma-as02-faca-predadora', value: '2d10', damageType: 'Sangue', multipliesOnCrit: false }])
    expect(ITENS.filter((i) => i.tipo === 'amaldicoado' && i.arma).length).toBe(16)
    const machado = itemDoCatalogo(ITENS.find((i) => i.id === 'as02-machado-do-mutilador')!)
    expect(machado.weapon!.additionalDamage[0].multipliesOnCrit).toBe(true)
    const arcabuz = itemDoCatalogo(ITENS.find((i) => i.id === 'arcabuz-dos-moretti')!)
    expect(arcabuz.weapon).toMatchObject({ attackBonus: 2, damageTable: ['2d4', '2d6', '2d8', '2d10', '2d12', '2d20'] })
    expect(itemDoCatalogo(ITENS.find((i) => i.id === 'as02-a-antena')!).weapon!.attackDice).toBe(-1)
  })
})
