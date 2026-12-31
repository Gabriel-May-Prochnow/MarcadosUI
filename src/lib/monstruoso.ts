// As trilhas que recebem uma entidade no corpo: Monstruoso (combatente, especialista e ocultista) e Possuído
// (puro, testado). As contas entram por `habilidadesAutomaticas.ts`, os botões por `acoesDeHabilidade.ts` e o que
// se escolhe ao rolar por `opcoesDeRolagem.ts`. Sobrevivendo ao Horror, p. 17 a 21 e 28; Arquivos Secretos 7, p. 81 a 88.

import type { AcaoDaHabilidade, BotaoDaHabilidade } from './acoesDeHabilidade'
import { semAcento } from './texto'
import { PODERES } from './catalogo'
import { achar, nomeDaHabilidade } from './efeitoRolagem'
import type { EfeitoDeCena } from './efeitosDeCena'
import type { Agente, Habilidade } from './esquema'
import type { Automatica, Numeros } from './habilidadesAutomaticas'
import type { Definicao } from './opcoesDeRolagem'
import { PERICIAS, type Atributo } from './regras'

type Elemento = 'sangue' | 'morte' | 'conhecimento' | 'energia'
/** O atributo que cada entidade alimenta. */
const ATRIBUTO: Record<Elemento, Atributo> = { sangue: 'FOR', morte: 'VIG', conhecimento: 'INT', energia: 'AGI' }
const PRIMEIRAS = ['ser amaldicoado', 'ser experimentado', 'ser escarificado']

/** O elemento do Monstruoso: o escolhido na primeira habilidade ou, sem ele, o da afinidade. */
export function elementoDoMonstro(agente: Agente): Elemento | null {
  const escolha = PRIMEIRAS.flatMap((n) => achar(agente, n)?.choice || [])[0] ?? agente.affinity
  const e = semAcento(escolha).trim()
  return e in ATRIBUTO ? (e as Elemento) : null
}

const nivel = (agente: Agente) => (agente.nex >= 99 ? 20 : Math.max(1, Math.floor(agente.nex / 5)))
/** Quantas das habilidades seguintes da trilha a ficha tem. */
const passos = (agente: Agente, ...nomes: string[]) => nomes.filter((n) => achar(agente, n)).length
const em = (chaves: string[], n: number) => Object.fromEntries(chaves.map((c) => [c, n]))
/** Trocar Presença por outro atributo no total de PE. */
const peCom = (a: Agente, atributo: Atributo) => (a.attributes[atributo] - a.attributes.PRE) * nivel(a)

const COMBATENTE: Record<Elemento, { resiste: string[]; piora: string[]; mais: (a: Agente) => Numeros }> = {
  sangue: { resiste: ['Balístico', 'Sangue'], piora: ['ciencias', 'intuicao'], mais: () => ({}) },
  morte: { resiste: ['Perfuração', 'Morte'], piora: ['diplomacia', 'enganacao'], mais: (a) => ({ pv: a.attributes.FOR }) },
  conhecimento: { resiste: ['Balístico', 'Conhecimento'], piora: ['atletismo', 'acrobacia'], mais: (a) => ({ defesa: a.attributes.INT }) },
  energia: { resiste: ['Corte', 'Eletricidade', 'Fogo', 'Energia'], piora: ['investigacao', 'percepcao'], mais: (a) => ({ bloqueio: a.attributes.AGI }) },
}
/** As outras duas trilhas pioram estas. */
const SOCIAIS = ['diplomacia', 'enganacao', 'intuicao']
const doisDosDados = (agente: Agente) => (achar(agente, 'ser expurgado') ? 'd8' : 'd6')

/** `treina`: "treina a perícia ou, se já for treinado, +2", de `habilidadesAutomaticas.ts`. */
export const automaticasDoMonstro = (treina: (pericia: string, mais?: (a: Agente, h: Habilidade) => Numeros, resumo?: string) => Automatica): Record<string, Automatica> => ({
  // Combatente
  'ser amaldicoado': {
    ...treina(
      'ocultismo',
      (a) => {
        const e = elementoDoMonstro(a)
        if (!e) return {}
        const { resiste, piora, mais } = COMBATENTE[e]
        const n = passos(a, 'ser macabro', 'ser assustador', 'ser aterrorizante')
        const tipos = e === 'energia' && achar(a, 'ser assustador') ? [...resiste, 'Químico'] : resiste
        return { ...mais(a), resiste: em(tipos, [5, 10, 15, 20][n]), dadosDe: em(piora, achar(a, 'ser macabro') ? -2 : -1) }
      },
      'resistência a dano, penalidades e o bônus do elemento, com a etapa do dia feita',
    ),
    escolha: 'elemento',
  },
  'ser macabro': {
    resumo: 'O atributo do elemento no total de PE, se for maior; Morte: +1 dado em Intimidação; Conhecimento: Intelecto em Enganação (o +1 em Intelecto é à mão)',
    numeros: (a) => {
      const e = elementoDoMonstro(a)
      if (!e) return {}
      return { pe: Math.max(0, peCom(a, ATRIBUTO[e])), ...(e === 'morte' ? { dadosDe: { intimidacao: 1 } } : e === 'conhecimento' ? { atributos: { enganacao: 'INT' } } : {}) }
    },
  },
  // Especialista
  'ser experimentado': {
    ...treina(
      'ocultismo',
      (a) => {
        const e = elementoDoMonstro(a)
        const pericias = em(SOCIAIS, -(achar(a, 'ser apavorante') ? 10 : achar(a, 'ser testado') ? 5 : 2))
        if (!e) return { pericias }
        const atributo = ATRIBUTO[e]
        for (const { chave } of PERICIAS) if (a.skills[chave].attr === atributo) pericias[chave] = (pericias[chave] ?? 0) + a.attributes[atributo]
        if (e === 'sangue') pericias.furtividade = (pericias.furtividade ?? 0) - (achar(a, 'ser apavorante') ? 5 : 2)
        return { pericias, pe: peCom(a, atributo) }
      },
      'o atributo do elemento nos testes dele e no total de PE, e penalidade em Diplomacia, Enganação e Intuição',
    ),
    escolha: 'elemento',
  },
  'ser testado': {
    resumo: 'Sangue: +1d6 de dano e resistência a dano 2; Energia: +2 na Defesa. Os dados de teste são escolhidos ao rolar',
    ataque: ({ agente }) => (elementoDoMonstro(agente) === 'sangue' ? { danoExtra: { dados: `1${doisDosDados(agente)}`, tipo: 'Sangue' } } : null),
    numeros: (a) => ({ sangue: { resiste: { Dano: 2 } }, energia: { defesa: 2 }, morte: {}, conhecimento: {}, nada: {} })[elementoDoMonstro(a) ?? 'nada'],
  },
  // Ocultista
  'ser escarificado': {
    resumo: '+2 em Ocultismo, penalidade em Diplomacia, Enganação e Intuição, e o atributo do elemento no total de PE e na DT dos rituais. O +1 no atributo é à mão',
    escolha: 'elemento',
    numeros: (a) => {
      const e = elementoDoMonstro(a)
      const pericias = { ocultismo: 2, ...em(SOCIAIS, -(achar(a, 'ser mutilado') ? 10 : achar(a, 'ser perfurado') ? 5 : 2)) }
      return e ? { pericias, pe: peCom(a, ATRIBUTO[e]), dtRituais: a.attributes[ATRIBUTO[e]] - a.attributes.PRE } : { pericias }
    },
  },
  'ser perfurado': {
    resumo: 'Rituais do seu elemento custam 1 PE a menos, se marcados na pele',
    // Tatuagem Ritualística já desconta os de alcance pessoal.
    ritual: (a, _, r) => (doElemento(a, r.element) && !(achar(a, 'tatuagem ritualistica')?.automatic && /pessoal/i.test(r.range)) ? { custo: -1 } : null),
  },
  'ser rasgado': {
    resumo: '+2 na DT dos rituais do seu elemento marcados na pele; Morte: Cicatrização custa 1 PE a menos, se você já a conhecia',
    ritual: (a, h, r) => (doElemento(a, r.element) ? { dt: 2, ...(semAcento(r.name).trim() === 'cicatrizacao' && !h.learned.includes('cicatrizacao') ? { custo: -1 } : {}) } : null),
  },
  // Possuído
  'as sombras dentro de mim': { resumo: '+1 dado em Acrobacia, Atletismo e Furtividade', cena: true, numeros: () => ({ dadosDe: em(['acrobacia', 'atletismo', 'furtividade'], 1) }) },
  'tornamo-nos um': {
    resumo: 'Presente da Obsessão: treino de +35 em Força, Vigor e Intimidação, e de −10 nas outras de Presença',
    cena: true,
    numeros: (a) => ({
      pericias: Object.fromEntries(
        PERICIAS.flatMap(({ chave }) => {
          const { attr, training } = a.skills[chave]
          if (attr === 'FOR' || attr === 'VIG' || chave === 'intimidacao') return [[chave, 35 - training]]
          return attr === 'PRE' ? [[chave, -10 - training]] : []
        }),
      ),
    }),
  },
})

const doElemento = (a: Agente, elemento: string) => !!elementoDoMonstro(a) && semAcento(elemento).trim() === elementoDoMonstro(a)

// ---------- O corpo devorado (Ser Testado): pontos de atributo trocados por força, até o fim do dia ----------

const TROCAS: Record<Elemento, { chave: string; atributo: Atributo; verbo: string }> = {
  sangue: { chave: 'monstro:sangue', atributo: 'INT', verbo: 'Devorar' },
  morte: { chave: 'monstro:morte', atributo: 'FOR', verbo: 'Necrosar' },
  conhecimento: { chave: 'monstro:conhecimento', atributo: 'AGI', verbo: 'Inexistir' },
  energia: { chave: 'monstro:energia', atributo: 'VIG', verbo: 'Queimar' },
}
const trocados = (a: Agente, e: Elemento) => a.scene.effects.filter((x) => x === TROCAS[e].chave).length

export const EFEITOS_DO_MONSTRO: Record<string, EfeitoDeCena> = {
  'monstro:sangue': {
    nome: 'Intelecto devorado',
    resumo: 'Cada ponto: −1 em Intelecto, mais um dado de dano de Sangue e +2 de resistência a dano',
    numeros: (n) => ({ atributosMais: { INT: -n }, resiste: { Dano: 2 + 2 * n } }),
    ataque: (_, n, a) => ({ danoExtra: { dados: `${n}${doisDosDados(a)}`, tipo: 'Sangue' } }),
  },
  'monstro:morte': { nome: 'Força necrosada', resumo: 'Cada ponto: −1 em Força, mais um turno morrendo e mais 2d8 de Vida temporária por cena', numeros: (n) => ({ atributosMais: { FOR: -n } }) },
  'monstro:conhecimento': {
    nome: 'Agilidade inexistida',
    resumo: 'Cada ponto: −1 em Agilidade e +2 nos testes de Intelecto',
    numeros: (n, a) => ({ atributosMais: { AGI: -n }, pericias: em(PERICIAS.filter((p) => a.skills[p.chave].attr === 'INT').map((p) => p.chave), 2 * n) }),
  },
  'monstro:energia': { nome: 'Vigor queimado', resumo: 'Cada ponto: −1 em Vigor, +2 na Defesa e mais 1d4 no ataque, escolhido ao rolar', numeros: (n) => ({ atributosMais: { VIG: -n }, defesa: 2 * n }) },
}

// ---------- Botões ----------

const cura = (rotulo: string, dados: string, recurso: 'pv' | 'pe', custo = 0): BotaoDaHabilidade => ({ rotulo, custo, faz: 'cura', dados, recurso, quem: 'mim' })
const avisa = (rotulo: string, custo: number, texto: string): BotaoDaHabilidade => ({ rotulo, custo, faz: 'avisa', texto })
const so = (dica: string, ...botoes: BotaoDaHabilidade[]): AcaoDaHabilidade => ({ dica, botoes })
const SEM_ELEMENTO = so('Escolha o elemento na primeira habilidade da trilha.')
/** Uma ação para cada elemento. */
const porElemento = (faz: Record<Elemento, (a: Agente) => AcaoDaHabilidade>) => (a: Agente) => {
  const e = elementoDoMonstro(a)
  return e ? faz[e](a) : SEM_ELEMENTO
}
const limitePe = (a: Agente) => a.peLimitOverride ?? nivel(a)

export const ACOES_DO_MONSTRO: Record<string, (a: Agente, h: Habilidade) => AcaoDaHabilidade> = {
  'ser amaldicoado': () => so('Faça a etapa ritualística uma vez por dia. Sem ela, desligue o que soma sozinho: você sofre de fome e sede.'),
  'ser macabro': porElemento({
    sangue: (a) => so('Com uma ação de movimento: 1d8 de Vida por PE, até a sua Força.', ...Array.from({ length: Math.max(0, Math.min(a.attributes.FOR, limitePe(a))) }, (_, i) => cura(`${i + 1}d8 de Vida`, `${i + 1}d8`, 'pv', i + 1))),
    morte: () => so('Você só morre ao começar o quarto turno morrendo na mesma cena, e não precisa comer nem beber.'),
    conhecimento: () => so('Intelecto também em Enganação.'),
    energia: () => so('Ao acertar de perto, gaste PE para somar dano de Energia: escolha ao rolar o ataque.'),
  }),
  'ser assustador': porElemento({
    sangue: () => so('A mordida é uma arma natural: adicione em Combate, com 1d8 de perfuração. O ataque a mais com ela custa 1 PE, ao rolar.', { rotulo: 'Ignorar crítico ou furtivo', custo: 0, faz: 'rola', dados: '1d2', diz: (n) => (n === 2 ? 'Ignore o dano a mais.' : 'O dano a mais vale.') }),
    morte: () => so('Ao fazer um acerto crítico ou zerar um inimigo. Morrendo, no começo do turno: Vigor DT 15 para acordar com 1 de Vida.', cura('+2 PE', '2', 'pe')),
    conhecimento: (a) => so(`Deixe de ser treinado em uma perícia e ganhe ${Math.max(0, a.attributes.INT)} dados. Cada um dá +1d20 num teste, escolhido ao rolar. A perícia volta no fim do próximo interlúdio.`),
    energia: () => so('Toque numa fonte de eletricidade, com uma ação de movimento. Ela descarrega e queima.', cura('Celular: 1d4 PE', '1d4', 'pe'), cura('Moto ou carro: 2d4 PE', '2d4', 'pe'), cura('Casa: 4d4 PE', '4d4', 'pe')),
  }),
  'ser aterrorizante': porElemento({
    sangue: () => so('Cada vez que a mordida causa dano. Ao sofrer dano, Vontade DT 10 + o dano, ou a próxima ação é Forma Monstruosa.', cura('+5 de Vida', '5', 'pv'), cura('Crítico: +10', '10', 'pv')),
    morte: () => so('Imune a dano de Morte. Se morrer, volta no dia seguinte, menos por fogo ou Energia.'),
    conhecimento: () => so('Percepção às cegas. O ritual de 4º círculo aprendido aqui apaga a sua memória da cena.'),
    energia: () => so('Paira a 1,5 m do chão, 12 m por ação, e não usa itens vestidos.'),
  }),
  'ser experimentado': (a) => {
    const n = 1 + passos(a, 'ser testado', 'ser expurgado', 'ser apavorante')
    const morte = elementoDoMonstro(a) === 'morte'
    const vida = achar(a, 'ser apavorante') ? '4d6' : '2d6'
    return so('Uma vez por dia, com ação completa. Sem o experimento, desligue o que soma sozinho.', cura(`Experimento: ${n}d8+${n}`, `${n}d8+${n}`, 'pv'), ...(morte ? [{ rotulo: `${vida} de Vida temporária`, custo: 0, faz: 'vida', dados: vida } as BotaoDaHabilidade] : []))
  },
  'ser testado': (a) => {
    const e = elementoDoMonstro(a)
    if (!e) return SEM_ELEMENTO
    const { chave, atributo, verbo } = TROCAS[e]
    const n = trocados(a, e)
    const nome = { AGI: 'Agilidade', FOR: 'Força', INT: 'Intelecto', PRE: 'Presença', VIG: 'Vigor' }[atributo]
    const dadosDeVida = `${2 * (1 + n)}d8`
    return so(
      `${EFEITOS_DO_MONSTRO[chave].resumo}. Vale até o fim do dia: fica em "Nesta cena" até você tirar.`,
      ...(e === 'morte' ? [{ rotulo: `${dadosDeVida} de Vida temporária`, custo: 0, faz: 'vida', dados: dadosDeVida } as BotaoDaHabilidade] : []),
      ...(a.attributes[atributo] > n ? [{ rotulo: `${verbo} 1 de ${nome}`, custo: 0, faz: 'cena', forca: 1, chave } as BotaoDaHabilidade] : []),
    )
  },
  'ser expurgado': porElemento({
    sangue: () => so('O dado a mais no ataque e o ataque com o braço são escolhidos ao rolar.'),
    morte: () => so('Ao tocar num item pela primeira vez com o braço.', avisa('Envelhecer', 3, 'O item sofre 50 de dano de Morte.'), avisa('Ver o passado', 3, 'Você vê a última pessoa que pegou o item, por 1 minuto.')),
    conhecimento: () => so('Ação completa. Tocar a cabeça de quem resiste pede um ataque corpo a corpo.', avisa('Em mim', 3, 'Detecção de Ameaças, forma Discente, até o fim da cena.'), avisa('Em outro ser', 3, 'Mergulho Mental por 3 rodadas, sem teste de resistência.')),
    energia: () => so('Ação de movimento. +5 nos testes com o braço, se o mestre concordar.', avisa('Atravessar com o braço', 2, 'O braço passa por superfícies sólidas até o fim da cena.')),
  }),
  'ser escarificado': (a) => {
    const dado = ['1d4', '1d6', '1d8', '1d12'][passos(a, 'ser perfurado', 'ser rasgado', 'ser mutilado')]
    return so('Uma vez por dia, com ação completa. Sem a escarificação, desligue o que soma sozinho.', cura(`Escarificação: ${dado} PE`, dado, 'pe'))
  },
  'ser perfurado': () => so('Uma vez por cena, sob a condição do seu elemento, um ritual marcado sai como reação. +5 para manter a concentração nos marcados.'),
  'ser rasgado': porElemento({
    sangue: () => so('Ao conjurar um ritual de Sangue, com ação de movimento, 2d8+2 da sua Vida dão a um aliado ao lado +1 dado em testes de Força, Agilidade e Vigor na cena.'),
    morte: () => so('Depois de outro ritual de Morte, Cicatrização sai com uma ação de movimento.'),
    conhecimento: () => so('Ao conjurar um ritual de Conhecimento, com ação de movimento.', avisa('Perguntar do alvo', 2, 'O mestre responde a 5 perguntas com sim ou não. Se o alvo for você, vê o que é invisível até o fim da cena.')),
    energia: () => so('Ao conjurar um ritual de Energia, com ação de movimento. Some a Defesa à mão.', avisa('Saltar 3 m', 3, 'Defesa igual aos PE do ritual, por 1 rodada.')),
  }),
  // Possuído
  'poder nao desejado': (a) => {
    const resta = pontosDePossessao(a) - a.possession
    return so(
      `${resta} de ${pontosDePossessao(a)} pontos de possessão. Até ${Math.max(1, a.attributes.PRE)} por turno. Dormir recupera ${recuperaDePossessao(a)}.`,
      ...(resta > 0 ? [{ ...cura('10 de Vida', '10', 'pv'), pp: 1 }, { ...cura('2 PE', '2', 'pe'), pp: 1 }] : []),
      ...(a.possession > 0 ? [{ rotulo: 'Recuperar 1 ponto', custo: 0, faz: 'avisa', texto: 'Recuperou 1 ponto de possessão.', pp: -1 } as BotaoDaHabilidade] : []),
    )
  },
  'as sombras dentro de mim': (_, h) => so('Por uma rodada. Em cena de furtividade, a sua visibilidade sobe 1 a menos nela. Tire em "Nesta cena" depois.', { rotulo: 'Usar', custo: h.cost ?? 2, faz: 'cena', forca: 1 }),
  'tornamo-nos um': (a) => {
    const presente: Record<string, AcaoDaHabilidade> = {
      sangue: so('Uma vez por rodada, mesmo inconsciente. Os bônus de perícia valem até o começo do seu próximo turno.', cura('50 de Vida', '50', 'pv', 6), { rotulo: 'Bônus nas perícias', custo: 0, faz: 'cena', forca: 1 }),
      morte: so('Uma vez por rodada, mesmo inconsciente.', avisa('Turno a mais', 6, 'Você age de novo no fim da rodada.')),
      conhecimento: so('Uma vez por cena: um poder qualquer até o fim dela. A DT sobe 5 a cada uso na missão.', ...[0, 1, 2].map((n) => ({ rotulo: `${n + 1}ª vez: DT ${15 + 5 * n}`, custo: 6, faz: 'teste', pericia: 'vontade', dt: 15 + 5 * n, passa: { texto: 'Você recebe o poder' }, falha: { texto: 'Você recebe o poder, mas perde Sanidade', san: `${n + 1}d6` } }) as BotaoDaHabilidade)),
      energia: so('Uma vez por rodada, em alcance médio, mesmo sem ver o lugar.', avisa('Teletransportar', 6, 'Você surge no ponto escolhido.')),
    }
    return presente[a.affinity] ?? so('O presente vem do elemento da sua afinidade: escolha na ficha.')
  },
}

const PARANORMAIS = new Set(PODERES.filter((p) => p.tipo === 'paranormal').map((p) => nomeDaHabilidade({ title: p.nome })))
/** Pontos de possessão: 3, mais 2 por poder que veio de Transcender. Os gastos ficam em `possession`. */
export const pontosDePossessao = (a: Agente) => 3 + 2 * a.abilities.filter((h) => nomeDaHabilidade(h) === 'transcender' || PARANORMAIS.has(nomeDaHabilidade(h))).length
export const recuperaDePossessao = (a: Agente) => (!achar(a, 'poder nao desejado') ? 0 : achar(a, 'as sombras dentro de mim') ? 2 : 1)

// ---------- Ao rolar ----------

export const OPCOES_DO_MONSTRO: Record<string, Definicao> = {
  'ser amaldicoado': {
    dica: 'Depois de bloquear, no contra-ataque.',
    opcoes: (c) => (c.arma?.tipo === 'Corpo a Corpo' && elementoDoMonstro(c.agente) === 'sangue' && c.agente.attributes.VIG > 0 ? [{ id: 'monstro-contra', rotulo: `Contra-ataque: +${c.agente.attributes.VIG} de dano`, custo: 0, texto: `contra-ataque, +${c.agente.attributes.VIG} de dano`, efeito: { dano: c.agente.attributes.VIG }, exclusivo: 'motivo' }] : []),
  },
  'ser macabro': {
    dica: 'Ao acertar corpo a corpo, até a sua Agilidade.',
    opcoes: (c) =>
      c.arma?.tipo === 'Corpo a Corpo' && elementoDoMonstro(c.agente) === 'energia'
        ? Array.from({ length: Math.max(0, Math.min(c.agente.attributes.AGI, limitePe(c.agente))) }, (_, i) => ({ id: `monstro-choque-${i + 1}`, rotulo: `+${i + 1}d6 de Energia`, custo: i + 1, texto: `+${i + 1}d6 de Energia`, efeito: { danoExtra: { dados: `${i + 1}d6`, tipo: 'Energia' } }, exclusivo: 'choque', aoAcertar: true }))
        : [],
  },
  'ser assustador': {
    dica: 'Do elemento da sua trilha.',
    opcoes: (c) => {
      const e = elementoDoMonstro(c.agente)
      if (e === 'sangue' && c.ataque && /mordida/i.test(c.ataque.name)) return [{ id: 'monstro-mordida', rotulo: 'Ataque a mais', custo: 1, texto: 'junto de outro ataque', exclusivo: 'motivo' }]
      return e === 'conhecimento' ? [{ id: 'monstro-dado', rotulo: '+1d20', custo: 0, texto: '+1d20, gasta um dos seus dados', efeito: { dados: 1 } }] : []
    },
  },
  'ser testado': {
    dica: 'Com o experimento do dia feito.',
    opcoes: (c) => {
      const e = elementoDoMonstro(c.agente)
      const nome = 'Ser Testado'
      if (e === 'conhecimento' && !c.ataque && c.atributo === 'INT') return [{ id: 'monstro-testado', rotulo: '+1d6', custo: 0, texto: '+1d6', efeito: { somaDado: { dados: '1d6', nome } } }]
      if (e !== 'energia' || !c.ataque) return []
      const n = trocados(c.agente, 'energia')
      const dados = `1d6${n ? `+${n}d4` : ''}`
      return [{ id: 'monstro-testado', rotulo: `+${dados}`, custo: 0, texto: `+${dados}`, efeito: { somaDado: { dados, nome } } }]
    },
  },
  'ser expurgado': {
    dica: 'Com o experimento do dia feito.',
    opcoes: (c) =>
      c.arma?.tipo === 'Corpo a Corpo' && elementoDoMonstro(c.agente) === 'sangue'
        ? [
            { id: 'monstro-braco', rotulo: '+1d8 no ataque', custo: 0, texto: '+1d8', efeito: { somaDado: { dados: '1d8', nome: 'Ser Expurgado' } } },
            ...(c.arma.semArma ? [{ id: 'monstro-braco-extra', rotulo: 'Ataque a mais com o braço', custo: 1, texto: 'ataque a mais', exclusivo: 'motivo' }] : []),
          ]
        : [],
  },
}
