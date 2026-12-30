// Da ameaça do catálogo para o token da mesa. Puro, testado no Vitest.

import { gerarCodigo } from '../campanhaMapeamento'
import type { AmeacaCatalogo } from '../catalogo/tipos'
import { lerAlcance } from './alcance'
import { LIMITE_ACOES, modeloSchema, type Modelo, type TesteMesa, type Token } from './cena'
import { ATRIBUTOS_CRIATURA, criaturaVazia, TESTES_CRIATURA, type Criatura } from './criatura'
import { pastaDoTipo } from './biblioteca'

/** Não têm teste de ataque no próprio livro: o dano delas é automático ou vem de outra ação. */
export const SEM_TESTE_DE_ATAQUE = [
  'silhueta',
  'mascara-do-desespero',
  'enxame-de-abelhas',
  'enxame-de-ratos',
  'sah-o-uivar',
  'sah-derretido',
  'sah-melancolia',
  'sah-rascunho',
  'sah-enxame-de-tocandiras',
  'as04-simulacro',
  'as05-interflorado',
  'as05-bilu',
  'as06-estimulo',
]

/** "3d20+10" → 3 dados e +10; "-2d20" (dois dados, fica o menor) → 0 dados. */
export function lerTesteAmeaca(texto: string): TesteMesa {
  const m = /^(-?)(\d+)d20([+-]\d+)?$/.exec(texto)
  if (!m) throw new Error(`Teste de ameaça ilegível: ${texto}`)
  return { dados: m[1] ? 0 : Number(m[2]), bonus: Number(m[3] ?? 0) }
}

/** "4d4+20 perfuração + 4d10 Sangue" → "4d4+20+4d10": só o que se rola. */
export function danoRolavel(dano: string): string {
  return dano.split(' + ').map((parte) => parte.split(' ')[0]).join('+')
}

/** "4d4+20 perfuração + 4d10 Sangue" → "perfuração + Sangue". */
export function tiposDoDano(dano: string): string {
  return dano.split(' + ').map((parte) => parte.split(' ').slice(1).join(' ')).join(' + ')
}

/** Lado, em quadrados, pelo tamanho no fim do tipo ("Criatura Grande"). */
export function ladoDaAmeaca(tipo: string): number {
  if (/Grande/.test(tipo)) return 2
  if (/Enorme/.test(tipo)) return 3
  if (/Colossal/.test(tipo)) return 6
  return 1
}

/** O catálogo mistura "Criatura Médio" e "Criatura Média": na tela, concorda. */
export function tipoDaAmeaca(tipo: string): string {
  return tipo.startsWith('Animal') ? tipo : tipo.replace(/(Médi|Pequen|Minúscul)o/, '$1a')
}

export function tokenDaAmeaca(a: AmeacaCatalogo): Pick<Token, 'nome' | 'tamanho' | 'pv' | 'defesa' | 'iniciativa' | 'acoes' | 'ameaca'> {
  return {
    nome: a.nome.slice(0, 60),
    tamanho: ladoDaAmeaca(a.tipo),
    pv: { atual: a.pv, max: a.pv },
    defesa: a.defesa,
    iniciativa: a.iniciativa ? lerTesteAmeaca(a.iniciativa) : null,
    acoes: a.ataques.slice(0, LIMITE_ACOES).map((x) => ({
      id: gerarCodigo(12),
      nome: `${x.nome}${x.quantidade > 1 ? ` ×${x.quantidade}` : ''}`.slice(0, 60),
      teste: lerTesteAmeaca(x.teste),
      dano: danoRolavel(x.dano),
      alcance: lerAlcance(x.alcance),
      vezes: x.quantidade,
      margem: x.margem ?? 20,
      multiplicador: x.multiplicador ?? 2,
      tipoDano: tiposDoDano(x.dano),
    })),
    ameaca: a.id,
  }
}

/** O contrário de `lerTesteAmeaca`. */
export const escreverTeste = ({ dados, bonus }: TesteMesa): string => `${dados || '-2'}d20${bonus ? (bonus > 0 ? `+${bonus}` : bonus) : ''}`

/** Os números de um token: os do catálogo ou os da criatura que o mestre fez, na mesma forma. */
export type NumerosAmeaca = Omit<AmeacaCatalogo, 'fonte' | 'vd' | 'defesa' | 'pv'> & { vd?: number; fonte?: AmeacaCatalogo['fonte'] }

export function numerosDaCriatura(nome: string, c: Criatura): NumerosAmeaca {
  const testes = Object.fromEntries(TESTES_CRIATURA.flatMap((k) => (c[k] ? [[k, escreverTeste(c[k])]] : [])))
  return { id: '', nome, vd: c.vd ?? undefined, tipo: c.tipo, elementos: c.elementos, atributos: c.atributos, deslocamento: c.deslocamento, presenca: c.presenca ?? undefined, resistencias: c.resistencias, vulnerabilidades: c.vulnerabilidades, imunidades: c.imunidades, ataques: [], ...testes }
}

/** `catalogo` null = ainda não foi lido. */
export function numerosDoToken(t: Pick<Token, 'nome' | 'ameaca' | 'criatura'>, catalogo: AmeacaCatalogo[] | null): NumerosAmeaca | undefined {
  return t.criatura ? numerosDaCriatura(t.nome, t.criatura) : catalogo?.find((a) => a.id === t.ameaca)
}

// ---------- Criaturas do mestre ----------

/** Rascunho para o editor. Id vazio = ainda não foi salva. */
export function criaturaNova(cor: string): Modelo {
  return modeloSchema.parse({ id: 'nova', nome: '', imagem: null, cor, x: 0, y: 0, tamanho: 1, jogadorMove: true, pv: { atual: 20, max: 20 }, defesa: 10, criatura: criaturaVazia(), pasta: pastaDoTipo('inimigo') })
}

/** Cópia de uma ameaça dos livros, para o mestre mudar. */
export function criaturaDaAmeaca(a: AmeacaCatalogo, cor: string): Modelo {
  const token = tokenDaAmeaca(a)
  const testes = Object.fromEntries(TESTES_CRIATURA.map((k) => [k, a[k] ? lerTesteAmeaca(a[k]) : null]))
  return {
    ...criaturaNova(cor),
    ...token,
    acoes: token.acoes.map((acao) => ({ ...acao, tipo: 'padrao' as const, texto: '' })),
    ameaca: null,
    criatura: {
      ...criaturaVazia(),
      ...testes,
      vd: a.vd,
      tipo: tipoDaAmeaca(a.tipo),
      elementos: [...a.elementos],
      atributos: Object.fromEntries(ATRIBUTOS_CRIATURA.map((k) => [k, a.atributos[k]])) as Criatura['atributos'],
      deslocamento: a.deslocamento ?? '',
      presenca: a.presenca ? { ...a.presenca } : null,
      resistencias: [...a.resistencias],
      vulnerabilidades: [...a.vulnerabilidades],
      imunidades: [...a.imunidades],
    },
  }
}

const semNumero = (nome: string) => nome.replace(/ \d{1,3}$/, '')

/** A criatura salva mudou: o token do mapa fica com os números novos, sem perder o dano que já levou. */
export function atualizarToken(t: Token, antes: Modelo | undefined, nova: Modelo) {
  const { tamanho, defesa, iniciativa, acoes, imagem, cor, formato, formatoEscolhido, criatura } = structuredClone(nova)
  const levou = t.pv ? t.pv.max - t.pv.atual : 0
  const pv = nova.pv && { max: nova.pv.max, atual: t.pv && t.pv.atual <= 0 ? t.pv.atual : Math.max(1, nova.pv.max - levou) }
  const nome = antes && semNumero(t.nome) === antes.nome ? nova.nome + t.nome.slice(antes.nome.length) : t.nome
  Object.assign(t, { nome: nome.slice(0, 60), tamanho, defesa, iniciativa, acoes, imagem, cor, formato, formatoEscolhido, pv, criatura: { ...criatura, modelo: nova.id } })
}
