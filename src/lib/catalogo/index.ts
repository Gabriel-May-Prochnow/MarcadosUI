// Conversão das entradas do catálogo para o formato do agente (esquema.ts).
// A descrição sempre começa vazia: o texto fica com quem joga.

import { habilidadeSchema, itemSchema, modificacaoSchema, ritualSchema, type Habilidade, type Item, type Modificacao, type Ritual } from '../esquema'
import { LIVROS, type Fonte, type ItemCatalogo, type ModificacaoCatalogo, type PoderCatalogo, type RitualCatalogo } from './tipos'
import { PODERES_OFICIAIS } from './poderes'
import { PODERES_HOMEBREW } from './poderes-homebrew'

export { RITUAIS } from './rituais'
export { ITENS } from './itens'
export { MODIFICACOES } from './modificacoes'
export { PODERES_OFICIAIS, PODERES_HOMEBREW }
/** Poderes dos livros oficiais e do homebrew (fonte 'homebrew'). */
export const PODERES: PoderCatalogo[] = [...PODERES_OFICIAIS, ...PODERES_HOMEBREW]
export * from './tipos'

export function nomeLivro(chave: string): string {
  return LIVROS.find((l) => l.chave === chave)?.curto ?? chave
}

/** "Livro básico, p. 124". */
export function textoFonte([livro, pagina]: Fonte | readonly [string, number]): string {
  return `${nomeLivro(livro)}, p. ${pagina}`
}

/** Etiqueta curta do poder: classe, trilha + NEX, origem ou elemento. */
export function etiquetaPoder(p: PoderCatalogo): string {
  switch (p.tipo) {
    case 'trilha':
      return p.nex ? `${p.trilha} · NEX ${p.nex}%` : `${p.trilha} · Estágio ${p.estagio}`
    case 'origem':
      return `Origem: ${p.origem}`
    case 'paranormal':
      return p.elemento ?? 'Paranormal'
    case 'geral':
      return 'Poder geral'
    default:
      return p.classe ?? ''
  }
}

export function ritualDoCatalogo(r: RitualCatalogo): Ritual {
  const [normal, discente, verdadeiro] = r.formas ?? ['', '', '']
  const [extraD, extraV] = r.custoExtra ?? [0, 0]
  return ritualSchema.parse({
    name: r.nome,
    element: r.elemento,
    circle: r.circulo,
    execution: r.execucao,
    range: r.alcance,
    target: r.alvo ?? '',
    area: r.area ?? '',
    duration: r.duracao ?? '',
    effect: r.efeito ?? '',
    resistance: r.resistencia ?? '',
    forms: { normal, discente, verdadeiro },
    extraCost: { discente: extraD, verdadeiro: extraV },
    catalogId: r.id,
    reference: textoFonte(r.fonte),
  })
}

export function itemDoCatalogo(i: ItemCatalogo): Item {
  const a = i.arma
  return itemSchema.parse({
    name: i.nome,
    category: i.categoria,
    spaces: i.espacos,
    kind: i.tipo,
    group: i.grupo,
    type: i.elemento ?? '',
    defense: i.defesa ?? 0,
    weapon: a
      ? {
          damage: a.dano,
          secondaryDamage: a.danoSecundario ?? '',
          critMargin: a.critico[0],
          critMult: a.critico[1],
          damageType: a.tipoDano,
          range: a.alcance,
          proficiency: a.proficiencia,
          weaponType: a.tipoArma,
          grip: a.empunhadura,
          skill: a.tipoArma === 'Corpo a Corpo' ? 'luta' : 'pontaria',
          damageAttr: a.tipoArma === 'Corpo a Corpo' || a.tipoArma === 'Arremesso' ? 'FOR' : null,
          ammunition: a.municao ?? '',
        }
      : null,
    catalogId: i.id,
    reference: textoFonte(i.fonte),
  })
}

export function habilidadeDoCatalogo(p: PoderCatalogo): Habilidade {
  return habilidadeSchema.parse({
    title: p.nome,
    element: etiquetaPoder(p),
    automation: (p.automacao ?? []).map((a) => ({ target: a.target, perNex: a.perNex ?? 0, flat: a.flat ?? 0 })),
    catalogId: p.id,
    reference: [textoFonte(p.fonte), p.requisitos && `Pré-requisito: ${p.requisitos}`, p.custo]
      .filter(Boolean)
      .join(' · '),
  })
}

export function modificacaoDoCatalogo(m: ModificacaoCatalogo): Modificacao {
  return modificacaoSchema.parse({
    name: m.nome,
    kind: m.tipo,
    element: m.elemento ?? '',
    catalogId: m.id,
    reference: textoFonte(m.fonte),
  })
}

/** Aumento de categoria das modificações e maldições: +I por modificação; maldições +II a primeira e +I as seguintes. */
export function aumentoDeCategoria(mods: { kind: string }[]): number {
  const nMods = mods.filter((m) => m.kind === 'modificacao').length
  const nMald = mods.filter((m) => m.kind === 'maldicao').length
  return nMods + (nMald ? nMald + 1 : 0)
}
