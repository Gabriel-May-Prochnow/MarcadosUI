// Testes que o mestre deixa prontos nas notas e nos pinos. Ficam no próprio texto, entre colchetes, e a
// tela mostra cada um com o botão de pedir. Puro, testado no Vitest.
//   [Teste: Ouvir atrás da porta | Percepção | DT 20 | +1d20 | DT à mostra]

import { nomePericia, PERICIAS } from '../regras'
import { semAcento } from '../agentes'
import type { PedidoTeste } from './testes'

export type TestePreparado = Pick<PedidoTeste, 'motivo' | 'pericia' | 'dt' | 'verDt' | 'ajuste' | 'sucessos' | 'segredo'>

const TESTE = /\[\s*teste\s*:([^[\]]*)\]/gi

function ler(miolo: string): TestePreparado {
  const t: TestePreparado = { motivo: '', pericia: '', dt: null, verDt: false, ajuste: 0, sucessos: null, segredo: false }
  const motivo: string[] = []
  for (const parte of miolo.split('|').map((p) => p.trim()).filter(Boolean)) {
    const s = semAcento(parte)
    const pericia = PERICIAS.find((p) => semAcento(p.nome) === s)
    const dt = /^dt\s*(\d{1,2})$/.exec(s)
    const ajuste = /^([+\-−])\s*([12])\s*(?:d20|dados?)$/.exec(s)
    const sucessos = /^([1-9])\s*sucessos?$/.exec(s)
    if (pericia && !t.pericia) t.pericia = pericia.chave
    else if (dt && +dt[1]) t.dt = +dt[1]
    else if (ajuste) t.ajuste = ajuste[1] === '+' ? +ajuste[2] : -ajuste[2]
    else if (sucessos) t.sucessos = +sucessos[1]
    else if (s === 'dt a mostra') t.verDt = true
    else if (s === 'em segredo') t.segredo = true
    else motivo.push(parte)
  }
  t.motivo = motivo.join(', ').slice(0, 80)
  // O que não combina cai para o mais simples, para o botão sempre funcionar.
  if (t.dt === null) Object.assign(t, { sucessos: null, verDt: false })
  if (t.sucessos !== null || !t.pericia) t.segredo = false
  if (t.segredo) t.verDt = false
  return t
}

/** O teste como fica escrito na nota. */
export function escreverTeste(t: TestePreparado): string {
  const partes = [
    t.motivo.replace(/[[\]|]+/g, ' ').replace(/\s+/g, ' ').trim(),
    t.pericia && nomePericia(t.pericia),
    t.dt !== null && `DT ${t.dt}`,
    t.ajuste && `${t.ajuste > 0 ? '+' : '−'}${Math.abs(t.ajuste)}d20`,
    t.sucessos && `${t.sucessos} sucessos`,
    t.verDt && !t.segredo && 'DT à mostra',
    t.segredo && 'Em segredo',
  ]
  return `[Teste: ${partes.filter(Boolean).join(' | ')}]`
}

/** O texto em pedaços; os que são um teste trazem o que pedir. */
export function separarTestes(texto: string): { texto: string; teste?: TestePreparado }[] {
  const partes: { texto: string; teste?: TestePreparado }[] = []
  let fim = 0
  for (const m of texto.matchAll(TESTE)) {
    if (m.index > fim) partes.push({ texto: texto.slice(fim, m.index) })
    partes.push({ texto: m[0], teste: ler(m[1]) })
    fim = m.index + m[0].length
  }
  if (fim < texto.length) partes.push({ texto: texto.slice(fim) })
  return partes
}

export const testesEm = (texto: string) => separarTestes(texto).flatMap((p) => (p.teste ? [{ texto: p.texto, teste: p.teste }] : []))

/** O texto sem os testes, para os jogadores; a linha que só tinha um teste some. */
export function semTestes(texto: string): string {
  if (!testesEm(texto).length) return texto
  return texto
    .split('\n')
    .flatMap((l) => {
      const limpa = l.replace(TESTE, '')
      return limpa === l ? [l] : /^[\s\-*•]*$/.test(limpa) ? [] : [limpa.trimEnd()]
    })
    .join('\n')
}

/** Tira um teste do texto (o primeiro igual), com a linha se ela ficar vazia. */
export function tirarTeste(texto: string, escrito: string): string {
  const linhas = texto.split('\n')
  const i = linhas.findIndex((l) => l.includes(escrito))
  if (i < 0) return texto
  const resto = linhas[i].replace(escrito, () => '').trimEnd()
  // A hora posta sozinha na nota não conta como texto.
  linhas.splice(i, 1, ...(/^[\s\-*•]*(\d{1,2}:\d{2})?$/.test(resto) ? [] : [resto]))
  return linhas.join('\n')
}

/** Acrescenta o teste à anotação de um pino: no tópico vazio de "Testes:", se houver, ou no fim. */
export function acrescentarTeste(texto: string, escrito: string): string {
  const vazio = /(^|\n)(Testes:[ \t]*\n(?:[-*•][^\n]*\S[^\n]*\n)*[-*•])[ \t]*(?=\n|$)/i
  if (vazio.test(texto)) return texto.replace(vazio, (_, antes, topico) => `${antes}${topico} ${escrito}`)
  return `${texto.trimEnd()}${texto.trim() ? '\n' : ''}- ${escrito}`
}
