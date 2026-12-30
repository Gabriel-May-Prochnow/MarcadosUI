// Manobras de combate e outros confrontos: um teste contra o de quem é o alvo, e o que acontece se vencer (puro,
// testado). Livro de Regras, p. 41, 42 e 85 a 87. Quem rola na ficha é `rolagens.ts`; na mesa, o navegador do
// mestre rola pelo alvo (`Confronto.svelte`). A mesa reconhece o confronto pelo começo do rótulo da rolagem.

import type { Agente } from './esquema'
import { achar } from './efeitoRolagem'

export interface Resultado {
  /** O que acontece, para o mestre. */
  texto: string
  /** Condições que entram no alvo; `rodadas` = quanto duram. */
  entram?: { chave: string; rodadas?: number }[]
  /** Condição que sai de quem fez o teste. */
  sai?: string
  /** Metros que o alvo anda para longe. */
  empurra?: number
}

export interface Confronto {
  chave: string
  nome: string
  contra: 'luta' | 'reflexos' | 'vontade'
  /** Manobra de combate: teste de ataque corpo a corpo. */
  manobra?: true
  explica: string
  /** `dif`: por quanto venceu. */
  venceu: (dif: number) => Resultado
}

export const CONFRONTOS: Confronto[] = [
  { chave: 'agarrar', nome: 'Agarrar', contra: 'luta', manobra: true, explica: 'Só desarmado, com uma mão. O alvo fica agarrado e se solta com ação padrão.', venceu: () => ({ texto: 'Fica agarrado', entram: [{ chave: 'agarrado' }] }) },
  { chave: 'derrubar', nome: 'Derrubar', contra: 'luta', manobra: true, explica: 'O alvo cai. Por 5 ou mais, também anda 1,5 m para onde você quiser.', venceu: (dif) => ({ texto: dif >= 5 ? 'Cai, e quem derrubou pode empurrar 1,5 m' : 'Cai', entram: [{ chave: 'caido' }], ...(dif >= 5 ? { empurra: 1.5 } : {}) }) },
  { chave: 'desarmar', nome: 'Desarmar', contra: 'luta', manobra: true, explica: 'O alvo solta um item. Por 5 ou mais, ele vai parar a 1,5 m.', venceu: (dif) => ({ texto: dif >= 5 ? 'Solta o item, que vai parar a 1,5 m' : 'Solta o item, que cai no lugar' }) },
  { chave: 'empurrar', nome: 'Empurrar', contra: 'luta', manobra: true, explica: '1,5 m, e mais 1,5 m a cada 5 de diferença.', venceu: (dif) => ({ texto: 'É empurrado', empurra: 1.5 * (1 + Math.floor(dif / 5)) }) },
  { chave: 'quebrar', nome: 'Quebrar', contra: 'luta', manobra: true, explica: 'Acerta um item que o alvo segura. Se vencer, role o dano da arma.', venceu: () => ({ texto: 'O item é atingido: role o dano, e o material dele desconta uma parte' }) },
  { chave: 'atropelar', nome: 'Atropelar', contra: 'luta', manobra: true, explica: 'Durante o movimento, se o alvo resistir. Se vencer, ele cai e você segue.', venceu: () => ({ texto: 'Cai, e quem atropelou segue em frente', entram: [{ chave: 'caido' }] }) },
  { chave: 'esmagar', nome: 'Apertar', contra: 'luta', manobra: true, explica: 'Só em quem você já agarrou: dano de um ataque desarmado, sem precisar acertar a Defesa.', venceu: () => ({ texto: 'Leva o dano de um ataque desarmado, de impacto' }) },
  { chave: 'soltar', nome: 'Soltar-se', contra: 'luta', manobra: true, explica: 'Ação padrão, contra quem agarrou você.', venceu: () => ({ texto: 'Não segura mais', sai: 'agarrado' }) },
  { chave: 'fintar', nome: 'Fintar', contra: 'reflexos', explica: 'Ação padrão, em alcance curto.', venceu: () => ({ texto: 'Fica desprevenido, só contra o próximo ataque de quem fintou', entram: [{ chave: 'desprevenido', rodadas: 1 }] }) },
  { chave: 'assustar', nome: 'Assustar', contra: 'vontade', explica: 'Ação padrão, em alcance curto.', venceu: (dif) => ({ texto: dif >= 10 ? 'Fica apavorado por uma rodada, e abalado até o fim da cena' : 'Fica abalado até o fim da cena', entram: [{ chave: 'abalado' }, ...(dif >= 10 ? [{ chave: 'apavorado', rodadas: 1 }] : [])] }) },
]

export const MANOBRAS = CONFRONTOS.filter((c) => c.manobra)

export const confrontoPor = (chave: string): Confronto | undefined => CONFRONTOS.find((c) => c.chave === chave)

/** "Derrubar: Luta", "Fintar: Enganação". */
export const confrontoDoRotulo = (rotulo: string): Confronto | undefined => CONFRONTOS.find((c) => rotulo.startsWith(`${c.nome}: `))

/** Só com a mão livre: arma nenhuma entra. */
export const semArma = (chave: string) => chave === 'agarrar' || chave === 'esmagar'

/** Técnicas de Contenção soma em toda manobra. */
export const bonusDeManobra = (agente: Pick<Agente, 'abilities'>): number => (achar(agente as Agente, 'tecnicas de contencao') ? 5 : 0)

/** Golpe de misericórdia: o que o d4 diz. */
export const morreNoGolpe = (d4: number): string => (d4 === 1 ? 'Morre na hora' : d4 < 4 ? 'Morre na hora, se for um NPC sem importância' : 'Não morre na hora: leva só o dano')
