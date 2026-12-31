// Conversão das entradas do catálogo para o formato do agente (esquema.ts).
// A descrição começa vazia aqui; a janela do catálogo preenche com a da conta (descricoes.svelte.ts), quando houver.

import {
  habilidadeSchema,
  itemSchema,
  modificacaoSchema,
  ritualSchema,
  type Ataque,
  type Habilidade,
  type Item,
  type Modificacao,
  type Ritual,
} from '../esquema'
import { elementosOpressores } from '../regras'
import { MODIFICACOES } from './modificacoes'
import { LIVROS, type Fonte, type ItemCatalogo, type ModificacaoCatalogo, type PoderCatalogo, type RitualCatalogo } from './tipos'
import { PODERES_OFICIAIS } from './poderes'
import { PODERES_HOMEBREW } from './poderes-homebrew'

export { RITUAIS } from './rituais'
import { ITENS } from './itens'
export { ITENS }
export { MODIFICACOES }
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
          skill: a.pericia ?? (a.tipoArma === 'Corpo a Corpo' ? 'luta' : 'pontaria'),
          damageAttr: a.atributoDano ?? (a.tipoArma === 'Corpo a Corpo' || a.tipoArma === 'Arremesso' ? 'FOR' : null),
          ammunition: a.municao ?? '',
          additionalDamage: a.danoAdicional
            ? [
                {
                  id: `arma-${i.id}`,
                  value: a.danoAdicional.dano,
                  damageType: a.danoAdicional.tipoDano,
                  multipliesOnCrit: a.danoAdicional.multiplicaNoCritico ?? false,
                },
              ]
            : [],
          attackBonus: a.bonusAtaque ?? 0,
          attackDice: a.dadosAtaque ?? 0,
          damageTable: a.tabelaDano ?? [],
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
    // Poder novo na ficha: ninguém somou à mão ainda.
    automatic: true,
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

/** Alvo das modificações do catálogo para um tipo de item (null = todos). */
export function alvoDoItem(kind: string): ModificacaoCatalogo['alvo'] | null {
  if (kind === 'arma' || kind === 'municao' || kind === 'protecao') return kind
  if (kind === 'geral') return 'acessorio'
  return null
}

/**
 * Inclui (sinal 1) ou tira (sinal -1) uma modificação do catálogo de um item, ajustando a
 * categoria e os números fixos que o item guarda: espaços, Defesa, margem e multiplicador de crítico.
 * Altera o item recebido (rascunho do formulário).
 */
export function aplicarModificacao(item: Item, m: ModificacaoCatalogo, sinal: 1 | -1): void {
  const doCatalogo = (mods: Item['mods']) => mods.filter((x) => x.catalogId)
  const antes = aumentoDeCategoria(doCatalogo(item.mods))
  if (sinal === 1) item.mods.push(modificacaoDoCatalogo(m))
  else {
    const i = item.mods.findIndex((x) => x.catalogId === m.id)
    if (i < 0) return
    item.mods.splice(i, 1)
  }
  const depois = aumentoDeCategoria(doCatalogo(item.mods))
  item.category = Math.min(4, Math.max(0, item.category + depois - antes))
  const e = m.efeitos ?? {}
  if (e.espacos) item.spaces = Math.max(0, item.spaces + sinal * e.espacos)
  if (e.defesa && (item.kind === 'protecao' || m.alvo === 'acessorio')) item.defense = Math.max(0, item.defense + sinal * e.defesa)
  if (item.weapon) {
    if (e.margem) item.weapon.critMargin = Math.min(20, Math.max(1, item.weapon.critMargin - sinal * e.margem))
    if (e.multiplicador) item.weapon.critMult = Math.max(1, item.weapon.critMult + sinal * e.multiplicador)
  }
}

const ITEM_POR_ID = new Map(ITENS.map((i) => [i.id, i]))
export const itemPorId = (id: string) => ITEM_POR_ID.get(id)
const MODIFICACAO_POR_ID = new Map(MODIFICACOES.map((m) => [m.id, m]))
export const modificacaoPorId = (id: string) => MODIFICACAO_POR_ID.get(id)

/**
 * Motivo para não incluir a entrada no item, ou null se pode: entradas iguais não se acumulam,
 * algumas são incompatíveis entre si e um item não pode ter maldições de elementos opressores.
 */
export function conflitoModificacao(mods: Modificacao[], m: ModificacaoCatalogo): string | null {
  if (mods.some((x) => x.catalogId === m.id)) return `"${m.nome}" já está no item: iguais não se acumulam.`
  const incompativel = m.incompativel?.map(modificacaoPorId).find((x) => x && mods.some((y) => y.catalogId === x.id))
  if (incompativel) return `"${m.nome}" não pode estar no mesmo item que "${incompativel.nome}".`
  if (m.tipo === 'maldicao' && m.elemento) {
    const oposta = mods.find((x) => x.kind === 'maldicao' && x.element && elementosOpressores(x.element, m.elemento!))
    if (oposta)
      return `"${m.nome}" (${m.elemento}) não pode estar com "${oposta.name}" (${oposta.element}): elementos opressores.`
  }
  return null
}

/**
 * Bônus fixos que as modificações e maldições do catálogo dão ao ataque da arma:
 * bônus no teste, dano extra no dano principal (multiplicado no crítico, como Lancinante;
 * bônus fixos não multiplicam) e danos adicionais (não multiplicam). Efeitos condicionais ficam de fora.
 */
export function bonusDeAtaque(mods: Modificacao[]): Pick<Ataque, 'attackBonus' | 'extraDamage' | 'additionalDamage'> {
  let attackBonus = 0
  const extra: string[] = []
  const additionalDamage: Ataque['additionalDamage'] = []
  for (const mod of mods) {
    const m = mod.catalogId ? modificacaoPorId(mod.catalogId) : undefined
    if (!m || m.alvo !== 'arma' || !m.efeitos) continue
    const e = m.efeitos
    if (e.ataque) attackBonus += e.ataque
    if (e.dano) extra.push(String(e.dano))
    if (e.danoExtra && !e.condicional) {
      if (e.multiplicaNoCritico) extra.push(e.danoExtra)
      else additionalDamage.push({ id: `mod-${m.id}`, value: e.danoExtra, damageType: e.tipoDano ?? '', multipliesOnCrit: false })
    }
  }
  return { attackBonus, extraDamage: extra.join('+'), additionalDamage }
}
