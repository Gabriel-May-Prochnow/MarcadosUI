// Da ameaça do catálogo para o token da mesa. Puro, testado no Vitest.

import { gerarCodigo } from '../campanhaMapeamento'
import type { AmeacaCatalogo } from '../catalogo/tipos'
import { lerAlcance } from './alcance'
import { LIMITE_ACOES, type TesteMesa, type Token } from './cena'

/** Não têm teste de ataque no próprio livro: o dano delas é automático ou vem de outra ação. */
export const SEM_TESTE_DE_ATAQUE = ['silhueta', 'mascara-do-desespero', 'enxame-de-abelhas', 'enxame-de-ratos']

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
    })),
    ameaca: a.id,
  }
}
