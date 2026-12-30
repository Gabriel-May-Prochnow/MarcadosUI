// Medo em jogo (Sobrevivendo ao Horror, p. 87 a 89), regra opcional: as visões que o mestre usa e o efeito que
// vem quando o dano mental leva a Sanidade a 0. Puro, testado no Vitest.

/** Situações que dão medo, das mais leves às piores. `anula`: quem passa não perde nada; nas outras, metade. */
export const VISOES = [
  { nome: 'Visão inquietante', exemplo: 'Um corpo num quarto', dt: 15, dano: '1d4', anula: true },
  { nome: 'Visão perturbadora', exemplo: 'Fotos de um crime violento', dt: 20, dano: '1d6', anula: false },
  { nome: 'Visão assustadora', exemplo: 'Sinais de uma criatura', dt: 25, dano: '2d6', anula: false },
  { nome: 'Visão sinistra', exemplo: 'Paredes que sangram', dt: 30, dano: '4d4', anula: false },
  { nome: 'Visão macabra', exemplo: 'Uma casa feita de carne', dt: 35, dano: '4d8', anula: false },
  { nome: 'Visão aterrorizante', exemplo: 'Uma cidade torturada', dt: 40, dano: '4d12', anula: false },
] as const

export interface EfeitoDeMedo {
  nome: string
  texto: string
  condicao?: string
  /** Chave em `EFEITOS_DE_CENA`. */
  cena?: string
}

export const EFEITOS_DE_MEDO: Record<number, EfeitoDeMedo> = {
  2: { nome: 'Encorajamento', texto: 'O medo traz o melhor de você: recupera Sanidade e ganha +1d20 num teste da cena.', cena: 'medo:coragem' },
  3: { nome: 'Adrenalina', texto: '+5 em ataque e dano até o fim da cena. Para fazer algo que não seja agredir, Vontade DT 20.', cena: 'medo:adrenalina' },
  4: { nome: 'Hesitação', texto: 'Atordoado por uma rodada.', condicao: 'atordoado' },
  5: { nome: 'Fraqueza', texto: 'Fica fraco.', condicao: 'fraco' },
  6: { nome: 'Lapso', texto: 'Fica frustrado, e a memória da última hora falha.', condicao: 'frustrado' },
  7: { nome: 'Ansiedade', texto: 'Falha sozinho no próximo teste. Uma ação padrão gasta à toa também serve.', cena: 'medo:ansiedade' },
  8: { nome: 'Desorientação', texto: 'Fica desprevenido.', condicao: 'desprevenido' },
  9: { nome: 'Desespero', texto: 'Falha em todo teste de Vontade.', cena: 'medo:desespero' },
  10: { nome: 'Histeria', texto: '−1d20 em todos os testes', cena: 'medo:histeria' },
  11: { nome: 'Abalo', texto: 'Fica abalado.', condicao: 'abalado' },
  12: { nome: 'Alucinação', texto: 'Em cada teste, se o maior d20 for ímpar, falha.', cena: 'medo:alucinacao' },
  13: { nome: 'Susto', texto: 'Fica apavorado.', condicao: 'apavorado' },
  14: { nome: 'Confusão', texto: 'Fica confuso.', condicao: 'confuso' },
  15: { nome: 'Paralisia', texto: 'Paralisado, e depois abalado.', condicao: 'paralisado' },
  16: { nome: 'Pavor', texto: 'Gasta tudo para fugir da fonte do medo. Longe dela, volta a agir, abalado.', cena: 'medo:pavor' },
  17: { nome: 'Desmaio', texto: 'Cai inconsciente.', condicao: 'inconsciente' },
  18: { nome: 'Trauma', texto: 'Paralisado, e pode perder para sempre 1 ponto de atributo.', condicao: 'paralisado' },
  19: { nome: 'Loucura', texto: 'Fica enlouquecendo.', condicao: 'enlouquecendo' },
  20: { nome: 'Choque', texto: 'O corpo não aguenta: 0 de Vida e morrendo.', condicao: 'morrendo' },
}

export interface MedoSentido {
  effect: number
  /** Ainda vale. */
  active: boolean
}

/** O efeito com este total: o que a pessoa já tem dá lugar ao seguinte. */
export function qualMedo(total: number, sentidos: MedoSentido[]): number {
  let n = Math.max(2, Math.min(20, total))
  while (n < 20 && sentidos.some((s) => s.active && s.effect === n)) n++
  return n
}

/** Soma à rolagem: +1 por efeito já sofrido na cena, e +5 na rolagem de quem se entrega. */
export const somaDoMedo = (sentidos: MedoSentido[], entregar: boolean) => (entregar ? Math.max(0, sentidos.length - 1) + 5 : sentidos.length)

/** Efeitos que somem quando a Sanidade volta; o de coragem e o de adrenalina duram a cena. */
export const passaComSanidade = (n: number) => n > 3 && n < 19
