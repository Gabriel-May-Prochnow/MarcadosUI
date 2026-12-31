// Condições do sistema (só os nomes; os efeitos estão no livro) e como a ficha as guarda: Morrendo e
// Enlouquecendo têm campo próprio, por causa das marcas; as outras ficam na lista `active`.

export const CONDICOES = [
  { chave: 'abalado', nome: 'Abalado' },
  { chave: 'agarrado', nome: 'Agarrado' },
  { chave: 'alquebrado', nome: 'Alquebrado' },
  { chave: 'apaixonado', nome: 'Apaixonado' },
  { chave: 'apavorado', nome: 'Apavorado' },
  { chave: 'asfixiado', nome: 'Asfixiado' },
  { chave: 'atordoado', nome: 'Atordoado' },
  { chave: 'caido', nome: 'Caído' },
  { chave: 'cego', nome: 'Cego' },
  { chave: 'confuso', nome: 'Confuso' },
  { chave: 'debilitado', nome: 'Debilitado' },
  { chave: 'desprevenido', nome: 'Desprevenido' },
  { chave: 'doente', nome: 'Doente' },
  { chave: 'em-chamas', nome: 'Em chamas' },
  { chave: 'enjoado', nome: 'Enjoado' },
  { chave: 'enlouquecendo', nome: 'Enlouquecendo' },
  { chave: 'enredado', nome: 'Enredado' },
  { chave: 'envenenado', nome: 'Envenenado' },
  { chave: 'esmorecido', nome: 'Esmorecido' },
  { chave: 'exausto', nome: 'Exausto' },
  { chave: 'fascinado', nome: 'Fascinado' },
  { chave: 'fatigado', nome: 'Fatigado' },
  { chave: 'fraco', nome: 'Fraco' },
  { chave: 'frustrado', nome: 'Frustrado' },
  { chave: 'imovel', nome: 'Imóvel' },
  { chave: 'inconsciente', nome: 'Inconsciente' },
  { chave: 'indefeso', nome: 'Indefeso' },
  { chave: 'lento', nome: 'Lento' },
  { chave: 'machucado', nome: 'Machucado' },
  { chave: 'morrendo', nome: 'Morrendo' },
  { chave: 'ofuscado', nome: 'Ofuscado' },
  { chave: 'paralisado', nome: 'Paralisado' },
  { chave: 'pasmo', nome: 'Pasmo' },
  { chave: 'perturbado', nome: 'Perturbado' },
  { chave: 'petrificado', nome: 'Petrificado' },
  { chave: 'sangrando', nome: 'Sangrando' },
  { chave: 'surdo', nome: 'Surdo' },
  { chave: 'surpreendido', nome: 'Surpreendido' },
  { chave: 'tremulo', nome: 'Trêmulo' },
  { chave: 'vulneravel', nome: 'Vulnerável' },
] as const

const NOMES = new Map<string, string>(CONDICOES.map((c) => [c.chave, c.nome]))
export const nomeCondicao = (chave: string): string => NOMES.get(chave) ?? chave

/** O que a pessoa digitou: uma condição da lista, mesmo sem acento, ou um texto dela. */
export function chaveDaCondicao(texto: string): string {
  const limpo = texto.trim().replace(/\s+/g, ' ').slice(0, 40)
  const igual = new Intl.Collator('pt-BR', { sensitivity: 'base' })
  return CONDICOES.find((c) => igual.compare(c.nome, limpo) === 0)?.chave ?? limpo
}

interface CondicoesDaFicha {
  dying?: boolean
  maddening?: boolean
  active?: string[]
}

/** Todas as condições ligadas na ficha; Morrendo e Enlouquecendo vêm primeiro. */
export function condicoesDaFicha(c: CondicoesDaFicha): string[] {
  return [...new Set([...(c.dying ? ['morrendo'] : []), ...(c.maddening ? ['enlouquecendo'] : []), ...(c.active ?? [])])]
}

/** A lista com a condição ligada ou desligada. */
export function comCondicao(lista: string[], chave: string, ligar: boolean): string[] {
  const outras = lista.filter((c) => c !== chave)
  return ligar ? [...outras, chave] : outras
}

/** Liga ou desliga a condição na ficha (também no JSON cru do documento, onde a lista pode faltar). */
export function mudarCondicaoNaFicha(c: CondicoesDaFicha, chave: string, ligar: boolean) {
  if (chave === 'morrendo') c.dying = ligar
  else if (chave === 'enlouquecendo') c.maddening = ligar
  else c.active = comCondicao(c.active ?? [], chave, ligar)
}
