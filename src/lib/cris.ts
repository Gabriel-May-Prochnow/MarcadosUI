// Conversão de fichas exportadas do C.R.I.S. (crisordemparanormal.com) para o formato deste site.
// O formato de origem foi lido de fichas reais (documento do Firestore como chega na página).
// Campos sem equivalente vão para `extras`, para não se perderem.

import { calcular } from './calculos'
import { agenteSchema, type Agente } from './esquema'
import {
  ALCANCES_ATAQUE,
  ALCANCES_RITUAL,
  ELEMENTOS,
  EXECUCOES,
  LIMITES_CREDITO,
  NOMES_ATRIBUTOS,
  NOMES_CLASSES,
  OPCOES_NEX,
  PATENTES,
  PERICIAS,
  TIPOS_DANO,
  type Atributo,
} from './regras'

type Bruto = Record<string, unknown>

/** Uma ficha do C.R.I.S. tem atributos com chaves dex/str/con e perícias em lista. */
export function pareceFichaCris(dado: unknown): dado is Bruto {
  if (!dado || typeof dado !== 'object' || Array.isArray(dado)) return false
  const d = dado as Bruto
  const attrs = d.attributes as Bruto | undefined
  return !!attrs && typeof attrs === 'object' && 'dex' in attrs && 'con' in attrs && Array.isArray(d.skills)
}

// ---------- utilitários ----------

const texto = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))

function numero(v: unknown, padrao = 0): number {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.').replace('%', ''))
  return Number.isFinite(n) ? n : padrao
}

const lista = (v: unknown): Bruto[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [])

const semAcento = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Devolve a opção da lista que bate (ignorando acentos/maiúsculas), ou o texto original. */
function normalizarOpcao(valor: unknown, opcoes: readonly string[]): string {
  const t = texto(valor).trim()
  return opcoes.find((o) => semAcento(o) === semAcento(t)) ?? t
}

/** Como normalizarOpcao, mas cai no padrão se não houver opção correspondente. */
function opcaoOuPadrao<T extends string>(valor: unknown, opcoes: readonly T[], padrao: T): T {
  const t = semAcento(texto(valor))
  return opcoes.find((o) => semAcento(o) === t) ?? padrao
}

const ENTIDADES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

/**
 * HTML do editor rico do C.R.I.S. → texto com marcação leve (**negrito**, *itálico*).
 * Parágrafos viram linhas, itens de lista viram "• ".
 */
export function htmlParaTexto(html: unknown): string {
  const h = texto(html)
  if (!/[<&]/.test(h)) return h.trim()
  return h
    .replace(/\r/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<(strong|b)(\s[^>]*)?>\s*/gi, '**')
    .replace(/\s*<\/(strong|b)>/gi, '**')
    .replace(/<(em|i)(\s[^>]*)?>\s*/gi, '*')
    .replace(/\s*<\/(em|i)>/gi, '*')
    .replace(/<[^>]+>/g, '')
    .replace(/\*\*\*\*/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const cod = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
        return Number.isFinite(cod) ? String.fromCodePoint(cod) : m
      }
      return ENTIDADES[e.toLowerCase()] ?? m
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const ATRIBUTOS_CRIS: Record<string, Atributo> = { dex: 'AGI', str: 'FOR', int: 'INT', pre: 'PRE', con: 'VIG' }

function atributoPorNome(v: unknown): Atributo | null {
  const t = semAcento(texto(v))
  if (!t || t === 'nenhum') return null
  for (const [sigla, nome] of Object.entries(NOMES_ATRIBUTOS) as [Atributo, string][]) {
    if (t === semAcento(nome) || t === sigla.toLowerCase()) return sigla
  }
  return null
}

function periciaPorNome(v: unknown): string | null {
  const t = semAcento(texto(v))
  return PERICIAS.find((p) => semAcento(p.nome) === t)?.chave ?? null
}

const CATEGORIA: Record<string, number> = { '0': 0, I: 1, II: 2, III: 3, IV: 4 }

function nexValido(v: unknown): number {
  const n = numero(v, 5)
  if (n >= 99) return 99
  const arred = Math.max(5, Math.min(95, Math.floor(n / 5) * 5))
  return OPCOES_NEX.includes(arred) ? arred : 5
}

function treinoValido(v: unknown): number {
  const n = numero(v, 0)
  return [15, 10, 5, 0].find((t) => n >= t) ?? 0
}

/** Custo extra das formas, lido do texto ("Discente (+3 PE)"). */
function custoForma(descricao: string, forma: 'discente' | 'verdadeiro'): number {
  const m = descricao.match(new RegExp(`${forma}\\s*\\(\\s*\\+\\s*(\\d+)\\s*PE`, 'i'))
  return m ? Number(m[1]) : 0
}

/** Automações conhecidas do C.R.I.S. (id → efeito). As demais ficam só registradas. */
const AUTOMACOES: Record<string, { target: 'pv.max' | 'san.max' | 'pe.max' | 'defesa'; perNex: number; flat: number }> = {
  'sangue-de-ferro': { target: 'pv.max', perNex: 2, flat: 0 },
  'nex-10%-casca-grossa': { target: 'pv.max', perNex: 1, flat: 0 },
}

function tipoItem(v: unknown): 'arma' | 'municao' | 'protecao' | 'geral' | 'amaldicoado' {
  const t = semAcento(texto(v))
  if (t.includes('weapon')) return 'arma'
  if (t.includes('ammunition')) return 'municao'
  if (t.includes('protection') || t.includes('armor')) return 'protecao'
  if (t.includes('curse') || t.includes('cursed') || t.includes('paranormal')) return 'amaldicoado'
  return 'geral'
}

function proficienciaArma(v: unknown): string {
  const t = semAcento(texto(v))
  if (t.includes('tatic')) return 'Táticas'
  if (t.includes('pesad')) return 'Pesadas'
  return 'Simples'
}

// ---------- conversão ----------

export interface ResultadoConversao {
  agente: Agente
  avisos: string[]
}

export function converterFichaCris(d: Bruto): ResultadoConversao {
  const avisos: string[] = []
  const attrs = (d.attributes ?? {}) as Bruto
  const atributos = Object.fromEntries(
    Object.entries(ATRIBUTOS_CRIS).map(([k, sigla]) => [sigla, Math.trunc(numero(attrs[k], 0))]),
  )

  const skills: Record<string, { attr: Atributo; training: number; other: number }> = {}
  for (const s of lista(d.skills)) {
    const chave = periciaPorNome(s.name)
    if (!chave) {
      avisos.push(`Perícia desconhecida ignorada: ${texto(s.name)}`)
      continue
    }
    const padrao = PERICIAS.find((p) => p.chave === chave)!.atributo
    skills[chave] = {
      attr: (['AGI', 'FOR', 'INT', 'PRE', 'VIG'] as const).find((a) => a === texto(s.attribute)) ?? padrao,
      training: treinoValido(s.trainingDegree),
      other: Math.trunc(numero(s.otherBonus, 0)),
    }
  }

  const attacks = lista(d.attacks).map((a) => {
    const extra = texto(a.extraDamage).trim()
    return {
      id: texto(a.id) || undefined,
      name: texto(a.name),
      skill: periciaPorNome(a.skillUsed) ?? 'luta',
      attackBonus: Math.trunc(numero(a.attackBonus, 0)),
      damage: texto(a.damage) || '0',
      extraDamage: extra === '0' ? '' : extra,
      additionalDamage: lista(a.aditionalDamage).map((x) => ({
        id: texto(x.id) || undefined,
        value: texto(x.value),
        damageType: normalizarOpcao(x.damageType, TIPOS_DANO),
      })),
      damageAttr: atributoPorNome(a.damageAttribute),
      damageType: normalizarOpcao(a.damageType, TIPOS_DANO),
      critMargin: Math.trunc(numero(a.criticalRange, 20)),
      critMult: Math.max(1, Math.trunc(numero(a.criticalMult, 2))),
      range: normalizarOpcao(a.range, ALCANCES_ATAQUE) || '-',
    }
  })

  const abilities = lista(d.powers).map((p) => {
    const auto = p.isAutomationOn !== false && p.hasAutomation ? AUTOMACOES[texto(p.automationId)] : undefined
    if (p.hasAutomation && !auto) avisos.push(`Automação "${texto(p.automationId)}" de "${texto(p.name)}" não reconhecida`)
    return {
      id: texto(p.id) || undefined,
      title: texto(p.name),
      element: normalizarOpcao(p.element, ELEMENTOS),
      description: htmlParaTexto(p.description),
      image: texto(p.pictureURL),
      automation: auto ? [auto] : [],
    }
  })

  const rituais = lista(d.rituals).map((r) => {
    const descricao = htmlParaTexto(r.description)
    return {
      id: texto(r.id) || undefined,
      name: texto(r.name),
      element: normalizarOpcao(r.element, ELEMENTOS),
      circle: Math.min(4, Math.max(1, Math.trunc(numero(r.circle, 1)))),
      execution: normalizarOpcao(r.execution, EXECUCOES),
      range: normalizarOpcao(r.range, ALCANCES_RITUAL),
      area: texto(r.area),
      target: texto(r.target),
      duration: texto(r.duration),
      effect: texto(r.effect),
      resistance: texto(r.save),
      description: descricao,
      forms: { normal: texto(r.normalDice), discente: texto(r.discenteDice), verdadeiro: texto(r.verdadeiroDice) },
      extraCost: { discente: custoForma(descricao, 'discente'), verdadeiro: custoForma(descricao, 'verdadeiro') },
    }
  })

  const items = lista(d.inventory).map((i) => {
    const kind = tipoItem(i.itemType)
    const corpoACorpo = semAcento(texto(i.type)).includes('corpo')
    const arma =
      kind === 'arma'
        ? {
            damage: texto(i.damage) || '1d6',
            secondaryDamage: texto(i.secondaryDamage),
            critMargin: Math.trunc(numero(i.criticalRange, 20)),
            critMult: Math.max(1, Math.trunc(numero(i.criticalMult, 2))),
            damageType: normalizarOpcao(i.damageType, TIPOS_DANO),
            range: normalizarOpcao(i.range, ALCANCES_ATAQUE) || '-',
            proficiency: proficienciaArma(i.proficiencie),
            weaponType: texto(i.type) || 'Corpo a Corpo',
            grip: texto(i.handling) || 'Uma Mão',
            skill: corpoACorpo ? 'luta' : 'pontaria',
            damageAttr: corpoACorpo || semAcento(texto(i.type)).includes('arremesso') ? ('FOR' as const) : null,
            ammunition: texto(i.ammunitionName),
          }
        : null
    return {
      id: texto(i.id) || undefined,
      name: texto(i.name),
      qty: 1,
      category: CATEGORIA[texto(i.category).trim().toUpperCase()] ?? 0,
      spaces: Math.max(0, numero(i.slots, 0)),
      kind,
      group: texto(i.tag),
      type: kind === 'arma' ? '' : texto(i.type),
      description: htmlParaTexto(i.description),
      equipped: i.equipped === true,
      image: texto(i.pictureURL),
      mods: lista(i.mods).map((m) => ({
        id: texto(m.id) || undefined,
        name: texto(m.name),
        kind: texto(m.modType) === 'curse' ? ('maldicao' as const) : ('modificacao' as const),
        element: normalizarOpcao(m.element, ELEMENTOS),
        description: htmlParaTexto(m.description),
      })),
      weapon: arma,
    }
  })

  const limites = (d.itemsLimit ?? {}) as Bruto
  const descricao = (d.description ?? {}) as Bruto
  const marcas = (v: unknown) => {
    const m = Array.isArray(v) ? v.map(Boolean).slice(0, 3) : []
    while (m.length < 3) m.push(false)
    return m
  }
  const timestamp = (d.timestamp as Bruto | undefined)?.__timestamp

  const bruto = {
    id: texto(d.id) || undefined,
    createdAt: typeof timestamp === 'string' ? timestamp : undefined,
    ruleVersion: d.isSobrevivendoAoHorror ? 'sobrevivendo' : 'base',
    info: {
      name: texto(d.name),
      player: texto(d.player),
      origin: texto(d.backgroundName),
      class: texto(d.className),
      photoUrl: texto(d.sheetPictureURL),
      classCalc: opcaoOuPadrao(d.statsClass, NOMES_CLASSES, 'Combatente'),
    },
    attributes: atributos,
    nex: nexValido(d.nex),
    movement: { meters: numero(d.movement, 9) },
    resources: {
      pv: { current: numero(d.currentPv, 0) },
      san: { current: numero(d.currentSan, 0) },
      pe: { current: numero(d.currentPe, 0) },
      pd: { current: numero(d.currentPd, 0) },
    },
    conditions: {
      dying: d.deathMode === true,
      deathMarks: marcas(d.deathMarks),
      maddening: d.madnessMode === true,
      madnessMarks: marcas(d.madnessMarks),
    },
    optionalRules: {
      determination: d.isPdOn === true,
      nexLevel: d.isNexLevelOn === true,
      nexText: texto(d.nexString),
    },
    sharing: {
      private: d.private === true,
      gmCanEdit: d.canDMEdit !== false,
      anyoneCanEdit: d.canAnyoneEdit === true,
    },
    defense: { equip: Math.trunc(numero(d.protectionDefense, 0)), other: Math.trunc(numero(d.bonusDefense, 0)) },
    protection: texto(d.currentProtection),
    resistances: texto(d.resistances),
    proficiencies: texto(d.proficiencies),
    skills,
    attacks,
    abilities,
    rituals: { list: rituais },
    inventory: {
      prestige: Math.trunc(numero(d.prestigePoints, 0)),
      rank: opcaoOuPadrao(d.patent, PATENTES, 'Recruta'),
      creditLimit: opcaoOuPadrao(d.creditsLimit, LIMITES_CREDITO, 'Baixo'),
      itemLimits: {
        I: Math.trunc(numero(limites.I, 0)),
        II: Math.trunc(numero(limites.II, 0)),
        III: Math.trunc(numero(limites.III, 0)),
        IV: Math.trunc(numero(limites.IV, 0)),
      },
      items,
    },
    description: {
      notes: htmlParaTexto(descricao.anotation),
      appearance: htmlParaTexto(descricao.physical),
      personality: htmlParaTexto(descricao.personal),
      history: htmlParaTexto(descricao.history),
      goal: htmlParaTexto(descricao.goal),
    },
    source: {
      system: 'cris',
      id: texto(d.id),
      ownerUid: texto(d.uid),
      campaignId: texto(d.campaignDocId),
      importedAt: new Date().toISOString(),
    },
    extras: Object.fromEntries(
      ['resistencias', 'imunidades', 'vulnerabilidades', 'skinDice', 'resultDiceBorderColor', 'initiativeValue', 'pdMarks', 'pdMode']
        .filter((k) => k in d)
        .map((k) => [k, d[k]]),
    ),
  }

  const agente = agenteSchema.parse(bruto)

  // Onde o número salvo no C.R.I.S. difere do que calculamos, ele vira valor manual (override),
  // para a ficha importada mostrar exatamente os mesmos números.
  const c = calcular(agente)
  const forcar = (salvo: unknown, calculado: number): number | null => {
    if (salvo === undefined || salvo === null || salvo === '') return null
    const n = numero(salvo, NaN)
    return Number.isFinite(n) && n !== calculado ? n : null
  }
  agente.resources.pv.maxOverride = forcar(d.maxPv, c.pv.calculado)
  agente.resources.san.maxOverride = forcar(d.maxSan, c.san.calculado)
  agente.resources.pe.maxOverride = forcar(d.maxPe, c.pe.calculado)
  agente.peLimitOverride = forcar(d.peTurn, c.nivel)
  agente.rituals.dt = forcar(d.ritualsDc, c.dtRituaisCalculada)
  agente.defense.blockOverride = forcar(d.block, c.bloqueioCalculado)
  agente.defense.evadeOverride = forcar(d.evade, c.esquivaCalculada)
  agente.inventory.maxLoadOverride = forcar(d.maxLoad, c.cargaMax)
  const c2 = calcular(agente)
  agente.resources.pd.maxOverride = forcar(d.maxPd, c2.pd.calculado)

  if (numero(d.nex, 5) !== agente.nex) avisos.push(`NEX "${texto(d.nex)}" ajustado para ${agente.nex}%`)
  if (agente.info.photoUrl.startsWith('https://firebasestorage')) {
    avisos.push('A foto ainda aponta para o servidor do C.R.I.S. e vai sumir quando o site fechar')
  }

  return { agente, avisos }
}
