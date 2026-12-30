// A colinha: o que cada condição faz, resumido com palavras nossas a partir das regras (Livro de Regras, p. 90, 310 e
// 311; nunca o texto do livro). Cada uma já traz tudo o que vale para ela, também o que vem das que ela inclui.
// Puro, testado no Vitest.

import { CONDICOES, nomeCondicao } from './condicoes'
import { contemTexto } from './agentes'

export type ChaveCondicao = (typeof CONDICOES)[number]['chave']

/** Os tipos do livro: servem para saber o que uma imunidade ou uma cura alcança. */
export const TIPOS_CONDICAO = {
  medo: 'Medo',
  mental: 'Mental',
  paralisia: 'Paralisia',
  sentidos: 'Sentidos',
  fadiga: 'Fadiga',
} as const
export type TipoCondicao = keyof typeof TIPOS_CONDICAO

export interface Explicacao {
  tipo?: TipoCondicao
  efeitos: string[]
  /** As que vêm junto; o que elas fazem já está em `efeitos`. */
  inclui?: ChaveCondicao[]
  /** Em que ela vira se a pessoa ficar assim outra vez. */
  piora?: ChaveCondicao
  /** Como acaba, quando não é só esperar o fim da cena. */
  acaba?: string
  /** Pode matar ou tirar o personagem do jogo: aparece em vermelho. */
  urgente?: boolean
}

const DESPREVENIDO = '−5 na Defesa e −1 dado em Reflexos'
const INDEFESO = ['−10 na Defesa e falha sozinho em Reflexos', 'Pode levar golpe de misericórdia']
const LENTO = 'Anda só metade e não corre nem faz investida'
const SEM_ACOES = 'Não faz nenhuma ação'

export const COLINHA: Record<ChaveCondicao, Explicacao> = {
  abalado: { tipo: 'medo', efeitos: ['−1 dado em todos os testes'], piora: 'apavorado' },
  agarrado: { tipo: 'paralisia', efeitos: ['−1 dado nos ataques, e só com armas leves', DESPREVENIDO, 'Não sai do lugar', 'Quem atira em um dos dois tem 50% de chance de acertar o outro'], inclui: ['desprevenido', 'imovel'] },
  alquebrado: { tipo: 'mental', efeitos: ['Habilidades e rituais custam +1 PE'] },
  apavorado: { tipo: 'medo', efeitos: ['−2 dados nas perícias', 'Precisa fugir do que causa o medo, até não ver mais ou passar do alcance médio', 'Sem ter como fugir, pode agir, mas não chega mais perto por vontade própria'] },
  asfixiado: { efeitos: ['Prende a respiração por um número de rodadas igual ao Vigor', 'Depois, Fortitude a cada rodada: DT 5, e +5 por teste já feito', 'Se falhar, cai inconsciente e perde 1d6 PV por rodada'], acaba: 'ao voltar a respirar', urgente: true },
  atordoado: { tipo: 'mental', efeitos: [SEM_ACOES, DESPREVENIDO], inclui: ['desprevenido'] },
  caido: { efeitos: ['−2 dados nos ataques corpo a corpo', 'Defesa: −5 contra ataques de perto, +5 contra os de longe', 'Só se arrasta: 1,5 m'], acaba: 'ao gastar uma ação de movimento para se levantar' },
  cego: { tipo: 'sentidos', efeitos: ['−2 dados nas perícias de Agilidade e Força', 'Não faz Percepção para ver', 'Todo alvo que ataca tem camuflagem total', DESPREVENIDO, LENTO, 'Também vale para quem está no escuro total'], inclui: ['desprevenido', 'lento'] },
  confuso: { tipo: 'mental', efeitos: ['No começo da vez, role 1d6:', '1: anda para um lado sorteado (1d8)', '2 ou 3: não faz nada', '4 ou 5: ataca quem estiver mais perto. Sozinho, acerta a si mesmo: role só o dano', '6: passou, age normalmente'] },
  debilitado: { efeitos: ['−2 dados em Agilidade, Força e Vigor'], piora: 'inconsciente' },
  desprevenido: { efeitos: [DESPREVENIDO, 'Também vale contra quem você não percebe'] },
  doente: { efeitos: ['Depende da doença'] },
  'em-chamas': { efeitos: ['Perde 1d6 PV de fogo no começo de cada vez'], acaba: 'com uma ação padrão para apagar, ou entrando na água', urgente: true },
  enjoado: { efeitos: ['Por rodada, só uma ação padrão ou uma de movimento, nunca as duas'] },
  enlouquecendo: { efeitos: ['Sanidade em 0', 'Começou a vez assim 3 vezes na mesma cena, mesmo não seguidas: vira NPC do mestre'], acaba: 'com Diplomacia (DT 20) ou recuperando 1 de Sanidade', urgente: true },
  enredado: { tipo: 'paralisia', efeitos: ['−1 dado nos ataques', '−2 na Defesa', LENTO], inclui: ['lento', 'vulneravel'] },
  envenenado: { efeitos: ['Depende do veneno: outra condição ou dano por rodada', 'Dano de venenos diferentes, ou do mesmo, sempre soma'], acaba: 'quando o veneno disser; se ele não disser, no fim da cena', urgente: true },
  esmorecido: { tipo: 'mental', efeitos: ['−2 dados em Intelecto e Presença'] },
  exausto: { tipo: 'fadiga', efeitos: ['−2 dados em Agilidade, Força e Vigor', '−2 na Defesa', LENTO], inclui: ['debilitado', 'lento', 'vulneravel'], piora: 'inconsciente' },
  fascinado: { tipo: 'mental', efeitos: ['Só olha para o que o fascinou: não faz mais nada', '−2 dados em Percepção'], acaba: 'com qualquer ação hostil contra ele, ou se alguém gastar uma ação padrão para sacudi-lo' },
  fatigado: { tipo: 'fadiga', efeitos: ['−1 dado em Agilidade, Força e Vigor', '−2 na Defesa'], inclui: ['fraco', 'vulneravel'], piora: 'exausto' },
  fraco: { efeitos: ['−1 dado em Agilidade, Força e Vigor'], piora: 'debilitado' },
  frustrado: { tipo: 'mental', efeitos: ['−1 dado em Intelecto e Presença'], piora: 'esmorecido' },
  imovel: { tipo: 'paralisia', efeitos: ['Não sai do lugar'] },
  inconsciente: { efeitos: [`${SEM_ACOES}, nem reação`, ...INDEFESO], inclui: ['indefeso'], acaba: 'se alguém gastar uma ação padrão para acordá-lo; caído por falta de PV, ao curar 1 PV' },
  indefeso: { efeitos: INDEFESO, inclui: ['desprevenido'] },
  lento: { tipo: 'paralisia', efeitos: [LENTO] },
  machucado: { efeitos: ['Está com metade dos PV ou menos', 'Sozinha não atrapalha, mas algumas habilidades dependem dela'], acaba: 'ao passar da metade dos PV' },
  morrendo: { efeitos: ['PV em 0', 'Começou a vez assim 3 vezes na mesma cena, mesmo não seguidas: morre'], acaba: 'com Medicina (DT 20) ou efeito que diga isso; só curar PV acorda, mas não tira', urgente: true },
  ofuscado: { tipo: 'sentidos', efeitos: ['−1 dado nos ataques e em Percepção'] },
  paralisado: { tipo: 'paralisia', efeitos: ['Só faz ações da mente', 'Não sai do lugar', ...INDEFESO], inclui: ['imovel', 'indefeso'] },
  pasmo: { tipo: 'mental', efeitos: [SEM_ACOES] },
  perturbado: { efeitos: ['Está com menos da metade da Sanidade', 'Na primeira vez em cada cena, ganha um efeito de insanidade, só de interpretação'], acaba: 'ao voltar à metade da Sanidade' },
  petrificado: { efeitos: [`${SEM_ACOES}, nem reação`, ...INDEFESO, 'Resistência a dano 10'], inclui: ['inconsciente'] },
  sangrando: { efeitos: ['No começo de cada vez, teste de Vigor (DT 20)', 'Se falhar, perde 1d6 PV e continua sangrando'], acaba: 'ao passar no teste', urgente: true },
  surdo: { tipo: 'sentidos', efeitos: ['−2 dados em Iniciativa', 'Não faz Percepção para ouvir', 'Conjurar rituais conta como condição ruim'] },
  surpreendido: { efeitos: [SEM_ACOES, DESPREVENIDO], inclui: ['desprevenido'] },
  vulneravel: { efeitos: ['−2 na Defesa'] },
}

/** Null = condição escrita à mão, que só o grupo sabe o que faz. */
export const explicacaoDe = (chave: string): Explicacao | null => (Object.hasOwn(COLINHA, chave) ? COLINHA[chave as ChaveCondicao] : null)

/** Procura no nome, no tipo e no que ela faz. Quem tem o texto no nome vem primeiro. */
export function procurarCondicoes(busca: string, tipo: TipoCondicao | null = null): ChaveCondicao[] {
  const chaves = CONDICOES.map((c) => c.chave).filter((c) => !tipo || COLINHA[c].tipo === tipo)
  if (!busca.trim()) return chaves
  const noNome = chaves.filter((c) => contemTexto(nomeCondicao(c), busca))
  const noTexto = chaves.filter((c) => {
    const e = COLINHA[c]
    return !noNome.includes(c) && contemTexto([e.tipo ? TIPOS_CONDICAO[e.tipo] : '', ...e.efeitos, e.acaba ?? ''].join(' '), busca)
  })
  return [...noNome, ...noTexto]
}

/** As condições de agora e quem está com cada uma, na ordem da lista; as escritas à mão ficam no fim. */
export function emUso(tokens: { nome: string; condicoes: string[] }[]): { chave: string; quem: string[] }[] {
  const ordem = (c: string) => CONDICOES.findIndex((x) => x.chave === c) + 1 || Infinity
  const chaves = [...new Set(tokens.flatMap((t) => t.condicoes))].sort((a, b) => (ordem(a) === ordem(b) ? 0 : ordem(a) - ordem(b)))
  return chaves.map((chave) => ({ chave, quem: tokens.filter((t) => t.condicoes.includes(chave)).map((t) => t.nome || 'Token sem nome') }))
}
