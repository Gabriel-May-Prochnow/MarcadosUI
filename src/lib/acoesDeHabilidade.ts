// Habilidades que fazem algo na própria ficha ao serem usadas: curar, dar PE temporários, cortar o dano pela
// metade ou valer até o fim da cena (puro, testado). Quem mexe na ficha é `rolagens.ts`.
// Livro de Regras, p. 24 a 35 e 114 a 116; Homebrews 1.1.

import { NOMES_DA_ACAO, type AcaoDaVez, type Limite } from './acoesDaVez'
import { achar, nomeDaHabilidade, vezes } from './efeitoRolagem'
import type { Agente, Habilidade } from './esquema'
import type { Emprestimo } from './emprestados'
import { semAcento } from './texto'
import { DA_MENTE } from './emprestados'
import { AS_PRESSAS, type ItemNaHora } from './itemNaHora'
import { dtDoPoder, PODERES_NO_ALVO } from './poderesNoAlvo'
import { ACOES_DO_MONSTRO } from './monstruoso'
import { custoDaHabilidade } from './gasto'
import type { Atributo } from './regras'
import { dadosDoFurtivo } from './opcoesDeRolagem'

export type BotaoDaHabilidade = { rotulo: string; custo: number; /** Sanidade máxima perdida para sempre. */ sanMax?: number; /** Sanidade perdida, em dados. */ san1?: string; /** Pontos de possessão que custa; menos que zero = recupera. */ pp?: number; /** Ação a mais na vez (`acoesDaVez.ts`). */ ganha?: AcaoDaVez; /** Quantas vezes o livro deixa usar: passar disso só avisa. */ limite?: Limite } & (
  | { faz: 'cura'; dados: string; recurso: 'pv' | 'san' | 'pe'; quem: 'alguem' | 'outra' | 'mim'; /** Não passa da metade do máximo. */ ateMetade?: boolean }
  | { faz: 'temporarios'; dados: string; /** O máximo que a habilidade dá por cena. */ maximo?: number; /** Não acabam com a cena. */ ficam?: boolean; /** Dá também o mesmo de Vida temporária. */ comVida?: boolean }
  /** `forca`: quantas vezes o efeito conta. */
  | { faz: 'cena'; forca: number; /** De `EFEITOS_DE_CENA`, e soma com o que já houver; sem ela, a própria habilidade. */ chave?: string }
  /** Tira 1 do máximo para sempre. */
  | { faz: 'sacrifica'; recurso: 'pv' | 'pe'; texto: string }
  /** Só paga e diz o que acontece. */
  | { faz: 'avisa'; texto: string }
  /** Pergunta o dano sofrido. `menos`: quanto segura; sem ele, a metade. */
  | { faz: 'metade'; menos?: number; usos?: string }
  /** Vida temporária. */
  | { faz: 'vida'; dados: string }
  /** Em vez de cair, fica com 1. `pv`: Vida que custa. */
  | { faz: 'fica1'; recurso: 'pv' | 'san'; pv?: number }
  /** Só rola: `diz` conta o que o resultado quer dizer. */
  | { faz: 'rola'; dados: string; diz: (total: number) => string }
  /** Só vale para os aliados. `porAliado`: o custo é por aliado, até tantos; na mesa, conta os escolhidos. `forca`: o número que vai junto. */
  | { faz: 'ajuda'; forca: number; porAliado?: number; /** Sai um dado de tática daqui. */ daTatica?: boolean }
  /** Guarda um bônus de interlúdio. */
  | { faz: 'guarda'; bonus: 'exercise' | 'reading' }
  /** Um item do catálogo surge na hora (`itemNaHora.ts`). */
  | { faz: 'item'; item: ItemNaHora }
  /** Habilidade, ritual ou perícia de outra pessoa, por um tempo (`emprestados.ts`). `san`: Sanidade que custa. */
  | { faz: 'empresta'; empresta: Emprestimo; san?: number }
  /** Tira da própria ficha todas estas condições. */
  | { faz: 'limpa'; condicoes: string[] }
  /** Atinge alguém: o mestre rola a resistência na mesa (`itensNaMesa.ts`, `PODERES_NO_ALVO`). */
  | { faz: 'alvo'; nome: string; dt: number | null }
  /** Põe estas condições na própria ficha. */
  | { faz: 'entra'; condicoes: string[] }
  /** Teste de atributo com DT. */
  | { faz: 'atributo'; atributo: Atributo; dt: number }
  /** Um teste com DT. `tatica`: ao passar, guarda dados de tática com tantos lados. */
  | { faz: 'teste'; pericia: string; dt: number; /** Somado à DT na hora. */ dtDado?: string; passa: Consequencia; falha: Consequencia; tatica?: number }
)

export interface Consequencia {
  texto: string
  /** Dados de Sanidade perdida. */
  san?: string
  /** Efeito que fica até o fim da cena (`efeitosDeCena.ts`). */
  cena?: string
}

export interface AcaoDaHabilidade {
  dica: string
  botoes: BotaoDaHabilidade[]
}

const nivel = (agente: Agente) => (agente.nex >= 99 ? 20 : Math.max(1, Math.floor(agente.nex / 5)))
const limitePe = (agente: Agente) => agente.peLimitOverride ?? nivel(agente)
const maisUma = (ganha: AcaoDaVez, custo: number, limite?: Limite): BotaoDaHabilidade => ({ rotulo: `Mais uma ${NOMES_DA_ACAO[ganha]}`, custo, ganha, limite, faz: 'avisa', texto: `Você tem mais uma ${NOMES_DA_ACAO[ganha]} neste turno.` })
const temporarios = (dados: string | number, limite?: number): BotaoDaHabilidade => ({ rotulo: `+${dados} PE`, custo: 0, faz: 'temporarios', dados: String(dados), maximo: limite })
const metade = (dica: string) => (_: Agente, h: Habilidade): AcaoDaHabilidade => ({ dica, botoes: [{ rotulo: 'Metade', custo: custoDaHabilidade(h) || 2, faz: 'metade' }] })
function planejar(agente: Agente, melhor: boolean): AcaoDaHabilidade {
  const { tactics, tacticsDie } = agente.restBonuses
  const lados = [6, ...(melhor ? [8, 10, 12].filter((_, i) => 3 * (i + 1) <= limitePe(agente)) : [])]
  return {
    dica: 'Uma ação de interlúdio, com um plano para uma ameaça: Tática DT 25. Dá 3 dados e mais 1 a cada 5 acima da DT, para testes, dano e cura do grupo.',
    botoes: [...(tactics ? [{ rotulo: `Dar 1 dos ${tactics} dados`, custo: 0, faz: 'ajuda' as const, forca: tacticsDie, daTatica: true }] : []), ...lados.map((l, i) => ({ rotulo: `Planejar, d${l}`, custo: 3 * i, faz: 'teste' as const, pericia: 'tatica', dt: 25, tatica: l, passa: { texto: '' }, falha: { texto: 'O plano não rende dados' } }))],
  }
}
/** Um botão por categoria de item, com Ocultismo DT 10, mais 5 por categoria. */
const porCategoria = (dica: string, passa: Consequencia, falha: Consequencia) => (agente: Agente, h: Habilidade): AcaoDaHabilidade => ({
  dica,
  botoes: ['0', 'I', 'II', 'III', 'IV'].map((nome, i) => ({ rotulo: `Categoria ${nome}`, custo: custoDaHabilidade(h) || 3, faz: 'teste' as const, pericia: 'ocultismo', dt: 10 + 5 * Math.max(0, i - (nomeDaHabilidade(h) === 'reproduzir maldicao' && achar(agente, 'maldicao suprema') ? 3 : 0)), passa, falha })),
})
const naHora = (rotulo: string, custo: number, item: ItemNaHora): BotaoDaHabilidade => ({ rotulo, custo, faz: 'item', item })
const cena = (dica: string, custoPadrao: number) => (_: Agente, h: Habilidade): AcaoDaHabilidade => ({ dica, botoes: [{ rotulo: 'Usar', custo: custoDaHabilidade(h) || custoPadrao, faz: 'cena', forca: 1 }] })

/** Botões que atingem alguém: rótulo, nome em `PODERES_NO_ALVO` e, se for outro, o custo. */
const noAlvo = (dica: string, ...botoes: [rotulo: string, nome: string, custo?: number][]) => (agente: Agente, h: Habilidade): AcaoDaHabilidade => ({
  dica,
  botoes: botoes.map(([rotulo, nome, custo]) => ({ rotulo, custo: custo ?? (custoDaHabilidade(h) || 3), faz: 'alvo', nome, dt: PODERES_NO_ALVO[nome].dt === null ? null : dtDoPoder(agente) })),
})

export const ACOES: Record<string, (agente: Agente, h: Habilidade) => AcaoDaHabilidade> = {
  paramedico(agente, h) {
    const mais = agente.nex >= 99 ? 3 : agente.nex >= 65 ? 2 : agente.nex >= 40 ? 1 : 0
    const extra = achar(agente, 'tecnica medicinal') && agente.attributes.INT > 0 ? `+${agente.attributes.INT}` : ''
    const base = custoDaHabilidade(h) || 2
    const dado = achar(agente, 'medico da salvacao') ? 'd12' : 'd10'
    return {
      dica: 'Você ou um aliado ao lado, com kit de medicina. Ação padrão.',
      botoes: Array.from({ length: mais + 1 }, (_, i) => ({ rotulo: `${2 + i}${dado}${extra}`, custo: base + i, faz: 'cura' as const, dados: `${2 + i}${dado}${extra}`, recurso: 'pv' as const, quem: 'alguem' as const })),
    }
  },
  acalentar: ({ attributes }) => {
    const dados = `1d6${attributes.PRE > 0 ? `+${attributes.PRE}` : ''}`
    return { dica: 'Sanidade de quem você acalmou.', botoes: [{ rotulo: dados, custo: 0, faz: 'cura', dados, recurso: 'san', quem: 'outra' }] }
  },
  'sadismo paranormal': () => ({ dica: 'Ao ficar machucado, uma vez por cena.', botoes: [{ rotulo: '+1d6 PE', custo: 0, faz: 'cura', dados: '1d6', recurso: 'pe', quem: 'mim' }] }),
  'duro de matar': (agente, h) => metade(agente.nex >= 85 ? 'Qualquer dano. Gasta a reação.' : 'Dano não paranormal. Gasta a reação.')(agente, h),
  'abracar a dor': metade('Dano não paranormal. Gasta a reação.'),
  'gladiador paranormal': (agente) => ({ dica: `Ao acertar em corpo a corpo. Até ${limitePe(agente)} por cena.`, botoes: [temporarios(2, limitePe(agente))] }),
  'potencial reaproveitado': (agente) => ({ dica: 'Ao passar num teste de resistência, uma vez por rodada.', botoes: [temporarios(vezes(agente, 'potencial reaproveitado') > 1 ? 3 : 2)] }),
  'absorver agonia': () => ({ dica: 'Ao zerar inimigos com um ritual: o círculo dele.', botoes: [1, 2, 3, 4].map((c) => ({ ...temporarios(c), rotulo: `${c}º` })) }),
  'vislumbres do passado': () => ({ dica: 'Se passar no teste de Intelecto, DT 10.', botoes: [temporarios('1d4')] }),
  sanguessuga: (agente) => ({ dica: 'Ao acertar um Ataque Furtivo. Dá o mesmo de Vida temporária.', botoes: [{ ...temporarios(dadosDoFurtivo(agente.nex)), rotulo: `+${dadosDoFurtivo(agente.nex)} PE e Vida`, comVida: true } as BotaoDaHabilidade] }),
  'sentido tatico': cena('Intelecto na Defesa, em Fortitude, Reflexos e Vontade.', 2),
  'discurso motivador': (agente, h) => {
    const base = custoDaHabilidade(h) || 4
    return {
      dica: 'Você e os aliados em alcance curto. Cada aliado soma o dado na ficha dele.',
      botoes: [1, ...(agente.nex >= 65 ? [2] : [])].map((forca) => ({ rotulo: `+${forca}d20`, custo: base * forca, faz: 'cena' as const, forca })),
    }
  },
  // Um item na hora.
  improvisar: (_, h) => ({ dica: 'Ação completa. Um equipamento geral, 2 PE a mais por categoria, que some no fim da cena.', botoes: [naHora('Escolher o item', custoDaHabilidade(h) || 2, { quais: 'geral', porCategoria: 2, some: true })] }),
  'preparado para tudo': () => ({ dica: 'Ação de movimento, 3 PE por categoria. Tudo menos armas, e o item fica.', botoes: [naHora('Escolher o item', 0, { quais: 'semArma', porCategoria: 3 })] }),
  'achado conveniente': (_, h) => ({ dica: 'Ação completa. Até a categoria III, menos paranormais; some no fim da cena.', botoes: [naHora('Escolher o item', custoDaHabilidade(h) || 5, { quais: 'comum', ate: 3, some: true })] }),
  'profissao perigo': (_, h) => ({ dica: 'Uma vez por missão: troca um item seu por um operacional, de categoria e espaços iguais ou menores.', botoes: [naHora('Trocar um item', custoDaHabilidade(h) || 4, { quais: 'operacional', troca: true })] }),
  'o calor do momento': (_, h) => ({ dica: 'Um explosivo feito às pressas, mesmo no meio da luta. Ao usar, 25% de chance de explodir na sua mão.', botoes: [naHora('Escolher o explosivo', custoDaHabilidade(h) || 4, { quais: 'explosivo', sufixo: AS_PRESSAS })] }),
  // De outra pessoa, por um tempo.
  'truque de mestre': (_, h) => ({ dica: 'Imita uma habilidade que um aliado usou nesta cena, mesmo sem os pré-requisitos. Usar a habilidade tem o custo dela.', botoes: [{ rotulo: 'Escolher a habilidade', custo: custoDaHabilidade(h) || 5, faz: 'empresta', empresta: { quais: 'poder', ate: 'scene' } }] }),
  multifacetado: () => ({ dica: 'Uma vez por cena: as habilidades de uma trilha até NEX 65%. Custa 5 de Sanidade, que só volta no fim da missão, e a trilha não se repete na missão.', botoes: [{ rotulo: 'Imitar a trilha', custo: 0, san: 5, limite: 'cena', faz: 'empresta', empresta: { quais: 'trilha', ate: 'scene' } }] }),
  'transmissao de poder': (_, h) => ({ dica: 'Uma vez por cena, com ação de movimento: um poder de alguém em alcance curto que também tenha Transmissão de Poder.', botoes: [{ rotulo: 'Escolher o poder', custo: custoDaHabilidade(h) || 3, limite: 'cena', faz: 'empresta', empresta: { quais: 'poder', ate: 'scene' } }] }),
  'transmissao de ritual': (_, h) => ({ dica: 'Uma vez por cena, com ação de movimento: um ritual de alguém em alcance curto que também tenha Transmissão de Ritual.', botoes: [{ rotulo: 'Escolher o ritual', custo: custoDaHabilidade(h) || 3, limite: 'cena', faz: 'empresta', empresta: { quais: 'ritual', ate: 'scene' } }] }),
  'transmissao de pericia': (_, h) => ({ dica: 'Uma vez por cena: use os dados e o bônus que a outra pessoa tem na perícia.', botoes: [{ rotulo: 'Usar os valores', custo: custoDaHabilidade(h) || 2, limite: 'cena', faz: 'empresta', empresta: { quais: 'pericia', ate: 'scene' } }] }),
  'reprogramacao mental': (_, h) => ({ dica: 'Uma ação de interlúdio dos dois. A outra pessoa fica com o poder até o próximo interlúdio dela: use depois de terminar este.', botoes: [{ rotulo: 'Escolher o poder', custo: custoDaHabilidade(h) || 5, faz: 'empresta', empresta: { quais: 'ensinado', ate: 'rest', outro: true } }] }),
  'dead man switch': (agente) => ({ dica: vezes(agente, 'dead man switch') > 1 ? 'Ao ficar machucado: o seu treino em duas perícias, para até três pessoas em alcance médio. Dê uma por vez.' : 'Ao ficar machucado: alguém em alcance médio usa o seu treino numa perícia, até você se recuperar.', botoes: [{ rotulo: 'Dar o treino', custo: 0, faz: 'empresta', empresta: { quais: 'treino', ate: 'scene', outro: true } }] }),
  // Em grupo
  'sincronia paranormal': ({ attributes: { PRE } }) => ({
    dica: 'Ação padrão para começar, e 1 PE no começo de cada rodada para manter. Divida os dados do turno entre quem participa, em perícias de Intelecto e Presença.',
    botoes: [{ rotulo: 'Começar', custo: 2, faz: 'avisa', texto: `Vocês estão em sincronia: ${Math.max(0, PRE)}d20 por rodada para dividir.` }, { rotulo: 'Manter', custo: 1, faz: 'avisa', texto: `Mais uma rodada: ${Math.max(0, PRE)}d20 para dividir.` }, ...Array.from({ length: Math.max(0, Math.min(6, PRE)) }, (_, i) => ({ rotulo: `Dar +${i + 1}d20`, custo: 0, faz: 'ajuda' as const, forca: i + 1 })), { rotulo: 'Ficar com +1d20', custo: 0, faz: 'cena', chave: 'ajuda:sincronia', forca: 1 }],
  }),
  'sincronia conectiva': (_, h) => ({
    dica: 'Reação. Cada um que entra paga, e vale até o fim da cena.',
    botoes: [{ rotulo: 'Entrar', custo: custoDaHabilidade(h) || 3, faz: 'avisa', texto: 'Vocês podem usar a Iniciativa de qualquer um do grupo, gastar os PE uns dos outros e sofrer dano não mental ou outra perda no lugar de alguém.' }],
  }),
  'conexao comunicativa': () => ({ dica: 'Você fala pela mente com quem também tem este poder, a até 90 m.', botoes: [] }),
  'a sanidade esta la fora': (_, h) => ({ dica: 'Ação de movimento: tira todas as condições de medo e mentais, de você ou de alguém ao lado.', botoes: [{ rotulo: 'Em mim', custo: custoDaHabilidade(h) || 5, faz: 'limpa', condicoes: DA_MENTE }, { rotulo: 'Em alguém', custo: custoDaHabilidade(h) || 5, faz: 'ajuda', forca: 1 }] }),
  'resgatar da morte': (_, h) => ({ dica: 'Primeiros socorros que dão certo sem teste. Só uma vez na cena para cada pessoa.', botoes: [{ rotulo: 'Socorrer', custo: custoDaHabilidade(h) || 2, faz: 'ajuda', forca: 1 }] }),
  reanimacao: (_, h) => ({ dica: 'Uma vez por cena, com ação completa: traz de volta quem morreu nesta cena, menos por dano massivo.', botoes: [{ rotulo: 'Reanimar', custo: custoDaHabilidade(h) || 10, limite: 'cena', faz: 'ajuda', forca: 1 }] }),
  'manipular entropia': (agente, h) => ({ dica: `Quando alguém em alcance curto faz um teste de perícia: ${vezes(agente, 'manipular entropia') > 1 ? 'os dados que você escolher são rolados' : 'um dado é rolado'} de novo.`, botoes: [{ rotulo: 'Rolar 1d20', custo: custoDaHabilidade(h) || 2, faz: 'rola', dados: '1d20', diz: (n) => `Troque o dado escolhido por ${n}.` }, ...(vezes(agente, 'manipular entropia') > 1 ? [{ rotulo: 'Mais um dado', custo: 0, faz: 'rola' as const, dados: '1d20', diz: (n: number) => `Troque outro dado por ${n}.` }] : [])] }),
  'ruido de comunicacao': (_, h) => ({ dica: 'Reação, uma vez por rodada, em alcance curto: os dados a mais de um teste viram a menos, e os a menos viram a mais.', botoes: [{ rotulo: 'Inverter', custo: custoDaHabilidade(h) || 3, limite: 'rodada', faz: 'avisa', texto: 'O teste é rolado com os dados a mais ou a menos trocados.' }] }),
  'vontade sobre-humana': () => ({ dica: 'Você continua agindo mesmo morrendo. Quem tentar salvar você tem −5 em Medicina.', botoes: [] }),
  'xeque-mate': (_, h) => ({ dica: 'Uma vez por missão, ou quando um aliado morre: um inimigo em alcance curto fica pasmo por 3 turnos, enquanto você olhar para ele.', botoes: [{ rotulo: 'Usar', custo: custoDaHabilidade(h) || 8, faz: 'avisa', texto: 'O inimigo está pasmo: 3 turnos, enquanto você olhar.' }] }),
  // Interlúdio
  'rato de biblioteca': () => ({ dica: 'Uma vez por cena, onde há muitos livros: alguns minutos, ou uma rodada na investigação.', botoes: [{ rotulo: 'Ler', custo: 0, faz: 'guarda', bonus: 'reading' }, { rotulo: 'Revisar o caso', custo: 0, faz: 'avisa', texto: 'Faça um teste para achar uma pista que passou: role a perícia dela.' }] }),
  'fome do outro lado': () => ({
    dica: 'Uma ação de interlúdio e um ingrediente. A DT é 15 mais 1d20, e o prato vale até o fim da próxima cena. Quem come perde 1 de Sanidade máxima.',
    botoes: [
      { rotulo: 'Cozinhar', custo: 0, faz: 'teste', pericia: 'profissao', dt: 15, dtDado: '1d20', passa: { texto: 'O prato dá resistência 10 ao elemento da criatura' }, falha: { texto: 'O prato deixa vulnerável ao elemento da criatura' } },
      ...['Sangue', 'Morte', 'Conhecimento', 'Energia'].map((e) => ({ rotulo: `Comi, de ${e}`, custo: 0, sanMax: 1, faz: 'cena' as const, chave: `prato:${e.toLowerCase()}`, forca: 1 })),
    ],
  }),
  'improvisar componentes': () => ({ dica: 'Uma vez por cena, com uma ação completa, se o mestre permitir.', botoes: [{ rotulo: 'Investigação, DT 15', custo: 0, faz: 'teste', pericia: 'investigacao', dt: 15, passa: { texto: 'Você acha componentes de um elemento à escolha' }, falha: { texto: 'Nada serve aqui' } }] }),
  'provisoes de emergencia': () => ({ dica: 'Uma vez por missão, com uma ação de interlúdio.', botoes: [{ rotulo: 'Buscar o esconderijo', custo: 0, faz: 'avisa', texto: 'Escolha equipamentos novos, como no começo da missão, pela sua patente de então.' }] }),
  'tatica de abordagem': (agente) => planejar(agente, !!achar(agente, 'especialista tatico') || vezes(agente, 'tatica de abordagem') > 1),
  // Dá Tática de Abordagem; com o poder escolhido de novo, dados maiores, no cartão dele.
  'especialista tatico': (agente) => (achar(agente, 'tatica de abordagem') ? { dica: 'Os dados maiores estão em Tática de Abordagem.', botoes: [] } : planejar(agente, false)),
  'compreensao de maldicoes': porCategoria('Uma ação de interlúdio com o item amaldiçoado.', { texto: 'Você entende o item' }, { texto: 'Sem nova tentativa com este item', san: '2d4+2' }),
  'reproduzir maldicao': porCategoria('Uma ação de interlúdio para memorizar e outra para aplicar. Escolha a categoria do item que recebe.', { texto: 'O item recebe a maldição até o fim da missão', san: '1d8+1' }, { texto: 'A maldição não pega', san: '2d8+2' }),
  'invencao paranormal': () => ({
    dica: 'Ação padrão. A DT sobe 5 a cada ativação na mesma missão. Uma ação de interlúdio conserta e zera.',
    botoes: [0, 1, 2, 3].map((n) => ({ rotulo: `${n + 1}ª vez: DT ${15 + 5 * n}`, custo: 0, faz: 'teste' as const, pericia: 'profissao', dt: 15 + 5 * n, passa: { texto: 'O ritual do invento acontece, sem gastar PE' }, falha: { texto: 'O invento enguiçou' } })),
  }),
  // As ajudas: na mesa, valem na ficha do aliado (`ajudas.ts`).
  'inspirar confianca': (_, h) => ({ dica: 'Um aliado rola de novo o teste que acabou de fazer. Gasta a reação.', botoes: [{ rotulo: 'Usar', custo: custoDaHabilidade(h) || 2, faz: 'ajuda', forca: 1 }] }),
  estrategista: ({ attributes: { INT } }) => ({ dica: 'Ação padrão, 1 PE por aliado: cada um ganha uma ação de movimento no próximo turno.', botoes: Array.from({ length: Math.max(1, INT) }, (_, i) => ({ rotulo: `${i + 1} ${i ? 'aliados' : 'aliado'}`, custo: i + 1, faz: 'ajuda' as const, forca: 1, porAliado: i + 1 })) }),
  'oficial comandante': (_, h) => ({ dica: 'Ação padrão. Cada aliado em alcance médio ganha uma ação padrão no próximo turno.', botoes: [{ rotulo: 'Usar', custo: custoDaHabilidade(h) || 5, faz: 'ajuda', forca: 1 }] }),
  'aura de confianca': () => ({ dica: 'Aliados a até 18 m: +5 em Iniciativa e contra presença perturbadora. Você não recebe.', botoes: [{ rotulo: 'Avisar os aliados', custo: 0, faz: 'ajuda', forca: 1 }] }),
  'desafiar o ego': ({ attributes: { PRE } }, h) => ({ dica: `No ataque de um aliado, com a reação: +${PRE} de dano se acertar. Se errar, desfaça para ter o PE de volta.`, botoes: [{ rotulo: 'Usar', custo: custoDaHabilidade(h) || 1, faz: 'ajuda', forca: Math.max(1, PRE) }] }),
  'tracado conjuratorio': cena('Um símbolo de 1,5 m no chão, com uma ação completa. Vale só dentro dele: +2 em Ocultismo, nas resistências e na DT dos seus rituais.', 1),
  'encarar a morte': cena('Em cenas de ação, o limite de PE por turno é maior.', 0),
  'campo protetor': cena('Ao usar esquiva: +5 na Defesa. Tire no começo do seu próximo turno.', 1),
  resgate: cena('Ao curar um aliado: +5 na Defesa para os dois. Tire no começo do seu próximo turno.', 0),
  // Sobrevivendo ao Horror e Arquivos Secretos
  'saude sobrenatural': (agente, h) => ({ dica: 'Uma vez por cena, com ação de movimento.', botoes: [{ rotulo: `+${agente.attributes.PRE * 10} de Vida temporária`, custo: custoDaHabilidade(h) || 3, faz: 'vida', dados: String(agente.attributes.PRE * 10) }] }),
  'sangue prazeroso': (agente) => ({ dica: vezes(agente, 'sangue prazeroso') > 1 ? 'Com Afinidade, ao ficar machucado. Uma vez por cena.' : 'Com Afinidade, também dá 20 de Vida temporária.', botoes: vezes(agente, 'sangue prazeroso') > 1 ? [{ rotulo: '+20 de Vida temporária', custo: 0, faz: 'vida', dados: '20' }] : [] }),
  'sangue vivo': (agente) => {
    const cura = vezes(agente, 'sangue vivo') > 1 ? 5 : 2
    return { dica: 'No começo de cada turno seu, depois de ficar machucado na cena. Só até a metade da Vida.', botoes: [{ rotulo: `+${cura} de Vida`, custo: 0, faz: 'cura', dados: String(cura), recurso: 'pv', quem: 'mim', ateMetade: true }] }
  },
  'escapar da morte': (agente) => ({ dica: vezes(agente, 'escapar da morte') > 1 ? 'Uma vez por cena. Com Afinidade, o dano que derrubaria você é evitado; use o botão se for dano massivo.' : 'Uma vez por cena, com dano que derrubaria você. Não vale em dano massivo.', botoes: [{ rotulo: 'Ficar com 1 de Vida', custo: 0, faz: 'fica1', recurso: 'pv' }] }),
  'so mais um passo': (_, h) => ({ dica: 'Uma vez por rodada, com dano que derrubaria você. Não vale em dano massivo.', botoes: [{ rotulo: 'Ficar com 1 de Vida', custo: custoDaHabilidade(h) || 5, faz: 'fica1', recurso: 'pv' }] }),
  'chagas da resistencia': () => ({ dica: 'Quando a Sanidade chegaria a 0. Custa 10 de Vida.', botoes: [{ rotulo: 'Ficar com 1 de Sanidade', custo: 0, faz: 'fica1', recurso: 'san', pv: 10 }] }),
  'folego de emergencia': ({ attributes: { VIG } }) => {
    const mais = VIG > 0 ? `+${VIG}` : ''
    return {
      dica: 'Uma vez por cena, machucado e com ameaça por perto. Ação de movimento.',
      botoes: [
        { rotulo: `2d8${mais} de Vida`, custo: 0, faz: 'cura', dados: `2d8${mais}`, recurso: 'pv', quem: 'mim' },
        { rotulo: `1d8${mais} PE`, custo: 0, faz: 'cura', dados: `1d8${mais}`, recurso: 'pe', quem: 'mim' },
      ],
    }
  },
  'acostumado ao extremo': (agente) => {
    const usos = agente.scene.effects.filter((x) => x === 'acostumado ao extremo').length
    return { dica: 'Dano de fogo, de frio ou mental: 5 a menos. Cada uso na mesma cena custa 1 PE a mais.', botoes: [{ rotulo: 'Tirar 5', custo: 1 + usos, faz: 'metade', menos: 5, usos: 'acostumado ao extremo' }] }
  },
  'placas sanguinolentas': (agente) => ({
    dica: 'Ao conjurar um ritual de Sangue: o círculo dele na Defesa. Tire no começo do seu próximo turno.',
    botoes: [1, 2, 3, 4].map((c) => ({ rotulo: `${c}º: +${c + (vezes(agente, 'placas sanguinolentas') > 1 ? 2 : 0)}`, custo: 0, faz: 'cena' as const, forca: c })),
  }),
  'cicatrizes expostas': cena('Ao expor a cicatriz, com ação de movimento: +1d8 de dano, e −1 dado em Vontade e no que pede calma.', 0),
  'sangue corrosivo': (agente, h) => {
    const dados = vezes(agente, 'sangue corrosivo') > 1 ? '2d10' : '1d10'
    return {
      dica: 'Até o fim da cena, quem fere você de perto também sofre dano de Sangue.',
      botoes: [
        { rotulo: 'Usar', custo: custoDaHabilidade(h) || 1, faz: 'cena', forca: 1 },
        { rotulo: `Rolar ${dados}`, custo: 0, faz: 'rola', dados, diz: (n) => `${n} de dano de Sangue em quem feriu você.` },
      ],
    }
  },
  'anatomia insana': (agente) => ({
    dica: vezes(agente, 'anatomia insana') > 1 ? 'Com Afinidade, você é imune a acertos críticos e ataques furtivos.' : 'Contra o dano a mais de um crítico ou ataque furtivo.',
    botoes: vezes(agente, 'anatomia insana') > 1 ? [] : [{ rotulo: 'Rolar 1d4', custo: 0, faz: 'rola', dados: '1d4', diz: (n) => (n % 2 ? 'Ímpar: o dano a mais vale.' : 'Par: ignore o dano a mais.') }],
  }),
  'explorador da nevoa': cena('Se a Membrana do lugar estiver danificada ou pior: rituais custam 1 PE a menos, e você perde 1 de Sanidade.', 2),
  'instinto de fuga': cena('Quando começa uma perseguição ou algo parecido: +2 em todas as perícias.', 0),
  'poder da amizade': cena('Com o seu melhor amigo à vista, em alcance médio: +2 em todas as perícias.', 0),
  'a culpa e das estrelas': () => ({
    dica: 'No começo da cena. Se sair um dos seus números da sorte, toque em "Deu sorte".',
    botoes: [
      { rotulo: 'Rolar 1d6', custo: 1, faz: 'rola', dados: '1d6', diz: (n) => `Saiu ${n}. É um dos seus números da sorte?` },
      { rotulo: 'Deu sorte: +2', custo: 0, faz: 'cena', forca: 1 },
    ],
  }),
  'leitura fria': () => ({ dica: 'Uma vez por interlúdio: 2 para cada pergunta sem resposta. Ficam até gastar ou acabar a missão.', botoes: [2, 4, 6].map((n) => ({ ...temporarios(n), ficam: true }) as BotaoDaHabilidade) }),
  'minha teoria absurda': () => ({ dica: 'Uma ação de interlúdio, se o mestre gostar das teorias. Ficam até gastar.', botoes: [{ ...temporarios('1d4+1'), ficam: true } as BotaoDaHabilidade] }),
  ...ACOES_DO_MONSTRO,
  'estudar a presa': cena('Quando a cena tem um ser do tipo que você estudou. Tire em "Nesta cena" contra os outros.', 0),
  'analise combativa': cena('Contra uma ameaça que você investigou com Ciente das Cicatrizes.', 0),
  'deixe os sussurros guiarem': cena('Uma vez por cena, com uma rodada. Cada teste que falhar tira 1 de Sanidade: tire à mão.', 2),
  'acido corrosivo': (agente, h) => ({ dica: 'O dano sem arma vira químico. Com uma arma corpo a corpo na mão, some à mão: ela se desfaz no fim da cena, se não for amaldiçoada.', botoes: [{ rotulo: 'Usar', custo: custoDaHabilidade(h) || 1, faz: 'cena', forca: 1 }] }),
  'remoer memorias': (_, h) => ({ dica: 'No lugar de um teste de Intelecto ou Presença, uma vez por cena.', botoes: [{ rotulo: 'Intelecto, DT 15', custo: custoDaHabilidade(h) || 2, faz: 'atributo', atributo: 'INT', dt: 15 }] }),
  'aura de pavor': (agente, h) => ({ dica: `Alguém em alcance médio fica apavorado; Vontade DT ${10 + limitePe(agente) + agente.attributes.PRE + (vezes(agente, 'aura de pavor') > 1 ? 5 : 0)} reduz para abalado. Ação de movimento.`, botoes: [{ rotulo: 'Usar', custo: custoDaHabilidade(h) || 2, faz: 'avisa', texto: `Vontade DT ${10 + limitePe(agente) + agente.attributes.PRE + (vezes(agente, 'aura de pavor') > 1 ? 5 : 0)}.` }] }),
  'cai dentro': (agente, h) => ({ dica: 'Quando alguém em alcance curto ataca um aliado seu. Gasta a reação.', botoes: [{ rotulo: 'Provocar', custo: custoDaHabilidade(h) || 1, faz: 'avisa', texto: `Vontade DT ${10 + limitePe(agente) + agente.attributes.VIG}: na falha, ele ataca você.` }] }),
  'proteger refens': (_, h) => ({ dica: 'Fique no lugar de um ser a até 3 m; se for dano, pague de novo para a metade. Gasta a reação.', botoes: [{ rotulo: 'Ficar no lugar', custo: custoDaHabilidade(h) || 2, faz: 'avisa', texto: 'Você é o alvo agora.' }, { rotulo: 'Metade', custo: custoDaHabilidade(h) || 2, faz: 'metade' }] }),
  'analise conturbada': () => ({ dica: 'Em investigação, com uma ação padrão. Cada um que aceita soma o resultado em testes de Intelecto e Presença na cena, e perde o mesmo de Sanidade.', botoes: [{ rotulo: 'Rolar 1d6', custo: 0, faz: 'rola', dados: '1d6', diz: (n) => `+${n} em Intelecto e Presença até o fim da cena, e −${n} de Sanidade.` }] }),
  'sobrepor imprevisivel': (_, h) => ({ dica: 'No começo da rodada: par soma na sua iniciativa, ímpar tira.', botoes: [{ rotulo: 'Rolar 1d20', custo: custoDaHabilidade(h) || 2, faz: 'rola', dados: '1d20', diz: (n) => (n % 2 ? `Tire ${n} da iniciativa.` : `Some ${n} na iniciativa.`) }] }),
  'equipe de trauma': (agente, h) => ({ dica: 'Num aliado ao lado, com uma ação padrão. Não tira morrendo.', botoes: [{ rotulo: 'Usar', custo: custoDaHabilidade(h) || 2, faz: 'avisa', texto: achar(agente, 'veterano da equipe de trauma') ? 'O aliado perde até três condições.' : 'O aliado perde uma condição.' }] }),
  'determinacao inquestionavel': (_, h) => ({ dica: 'Uma vez por cena, com uma ação padrão. Condições de medo, mentais ou de paralisia.', botoes: [{ rotulo: 'Tirar uma condição', custo: custoDaHabilidade(h) || 5, faz: 'avisa', texto: 'Tire a condição escolhida.' }] }),
  'medico da salvacao': (_, h) => ({ dica: 'Paramédico já rola d12. Uma vez por rodada, com 3 PE a mais, ele vira ação de movimento.', botoes: [{ rotulo: 'Ação de movimento', custo: custoDaHabilidade(h) || 3, faz: 'avisa', texto: 'Paramédico com uma ação de movimento.' }] }),
  'drone em combate': (agente) => ({ dica: 'Quando o drone corre risco de dano. Para ligar a ajuda dele, use o item no Inventário.', botoes: [{ rotulo: 'Manter intacto', custo: achar(agente, 'drone de eficiencia maxima') ? 1 : achar(agente, 'drone em interludio') ? 2 : 3, faz: 'avisa', texto: 'O drone continua inteiro.' }] }),
  'parede de carne': () => ({ dica: 'Quem está ao seu lado tem cobertura leve. Cada um tira quando se afastar.', botoes: [{ rotulo: 'Dar +5 na Defesa', custo: 0, faz: 'ajuda', forca: 1 }] }),
  'palavras-chave': (agente) => ({ dica: 'Depois de passar num teste para acalmar: 1 de Sanidade por PE, na pessoa que você trata.', botoes: Array.from({ length: Math.min(6, limitePe(agente)) }, (_, i) => ({ rotulo: `+${i + 1}`, custo: i + 1, faz: 'avisa' as const, texto: `A pessoa recupera ${i + 1} de Sanidade.` })) }),
  'barreira do oculto': (agente) => ({ dica: 'Ao conjurar um ritual do elemento escolhido. Dura 1 rodada: tire em "Nesta cena".', botoes: Array.from({ length: Math.min(6, limitePe(agente)) }, (_, i) => ({ rotulo: `+${2 * (i + 1)} na Defesa`, custo: i + 1, faz: 'cena' as const, chave: 'regra:barreira', forca: i + 1 })) }),
  'resistir a pressao': (_, h) => ({ dica: 'Uma vez por investigação: o mestre soma 1 rodada à urgência. O +2 é de todos, só nessa rodada: tire em "Nesta cena".', botoes: [{ rotulo: 'Mais uma rodada', custo: custoDaHabilidade(h) || 5, faz: 'cena', chave: 'regra:pressao', forca: 1 }] }),
  'grao-mestre em elemento': (agente, h) => {
    const custo = custoDaHabilidade(h) || 1
    const de = semAcento(`${h.choice} ${h.title.match(/\((.+)\)/)?.[1] ?? ''}`)
    const CONTRA = { sangue: 'debilitado', morte: 'enjoado', conhecimento: 'esmorecido', energia: 'desprevenido' }
    const EM_MIM: Record<string, BotaoDaHabilidade> = {
      sangue: { rotulo: 'Em mim: +2d4 de dano', custo, faz: 'cena', chave: 'mestre:sangue', forca: 1 },
      morte: { rotulo: 'Em mim: 3d8+3 de Vida temp.', custo, faz: 'vida', dados: '3d8+3' },
      conhecimento: { rotulo: 'Em mim: +2 em perícias', custo, faz: 'cena', chave: 'mestre:conhecimento', forca: 1 },
      energia: { rotulo: 'Em mim: +6 m', custo, faz: 'avisa', texto: '+6 m de deslocamento até o fim da cena.' },
    }
    const elementos = (Object.keys(CONTRA) as (keyof typeof CONTRA)[]).filter((e) => de.includes(e))
    return {
      dica: 'Ao conjurar um ritual do elemento escolhido, em um alvo só. O bônus dura a cena e também serve a um aliado; a condição dura 1 rodada e ignora imunidade.',
      botoes: (elementos.length ? elementos : (Object.keys(CONTRA) as (keyof typeof CONTRA)[])).flatMap((e) => [EM_MIM[e], { rotulo: `Inimigo ${CONTRA[e]}`, custo, faz: 'avisa' as const, texto: `O alvo fica ${CONTRA[e]} por 1 rodada.` }]),
    }
  },
  cicatrizado: () => ({
    dica: 'Uma vez por sessão, como reação. O ponto não volta. Contra o perigo que marcou você, −1 dado nas resistências.',
    botoes: [
      { rotulo: 'Perder 1 de Vida máxima', custo: 0, faz: 'sacrifica', recurso: 'pv', texto: 'Ignore um dano mental ou um gasto de PE.' },
      { rotulo: 'Perder 1 PE máximo', custo: 0, faz: 'sacrifica', recurso: 'pe', texto: 'Reduza um dano físico à metade.' },
    ],
  }),
  esoterico: (_, h) => ({ dica: 'Ação padrão, em alcance curto.', botoes: [{ rotulo: 'Sentir o paranormal', custo: custoDaHabilidade(h) || 1, faz: 'avisa', texto: 'O mestre diz o que você sente por perto.' }] }),
  // Ações a mais: na mesa, entram na conta da vez (`acoesDaVez.ts`).
  'posicao de combate': (_, h) => ({ dica: 'Só no primeiro turno de cada cena de ação.', botoes: [maisUma('movimento', custoDaHabilidade(h) || 2, 'cena')] }),
  'surto de adrenalina': (_, h) => ({ dica: 'Uma vez por rodada.', botoes: [maisUma('padrao', custoDaHabilidade(h) || 5), maisUma('movimento', custoDaHabilidade(h) || 5)] }),
  'sempre alerta': () => ({ dica: 'No começo de cada cena de combate.', botoes: [maisUma('padrao', 0, 'cena')] }),
  'surto temporal': (agente, h) => ({ dica: vezes(agente, 'surto temporal') > 1 ? 'Com Afinidade, uma vez por turno.' : 'No seu turno, uma vez por cena.', botoes: [maisUma('padrao', custoDaHabilidade(h) || 3, vezes(agente, 'surto temporal') > 1 ? 'rodada' : 'cena')] }),
  'acao extra': (_, h) => ({ dica: 'Uma vez por rodada.', botoes: [maisUma('padrao', custoDaHabilidade(h) || 3)] }),
  'surto mortal': (_, h) => ({ dica: 'Uma vez por rodada.', botoes: [maisUma('completa', custoDaHabilidade(h) || 6)] }),
  peao: (_, h) => ({ dica: 'Uma vez por cena.', botoes: [maisUma('movimento', custoDaHabilidade(h) || 2)] }),
  'presenca brutal': () => ({ dica: 'Uma vez por cena: dois rituais diferentes com a mesma ação padrão.', botoes: [{ rotulo: 'Segundo ritual', custo: 0, ganha: 'padrao', faz: 'avisa', texto: 'Conjure o segundo ritual, diferente do primeiro. A ação a mais só serve para isso.' }] }),
  standoff: () => ({ dica: 'Na primeira rodada, um ritual de 1º círculo é ação livre. O +5 em Iniciativa já soma.', botoes: [{ rotulo: 'Ritual de 1º círculo livre', custo: 0, ganha: 'padrao', limite: 'cena', faz: 'avisa', texto: 'Conjure o ritual de 1º círculo. A ação a mais só serve para isso.' }] }),
  'movimento tatico': (_, h) => ({ dica: 'Até o fim do turno.', botoes: [{ rotulo: 'Ignorar terreno difícil', custo: custoDaHabilidade(h) || 1, faz: 'avisa', texto: 'Terreno difícil e escalar não custam deslocamento a mais neste turno.' }] }),
  'saque rapido': () => ({ dica: 'Sacar ou guardar um item é ação livre. Recarregar também, uma vez por rodada, só armas de disparo.', botoes: [{ rotulo: 'Recarregar', custo: 0, faz: 'avisa', texto: 'Recarregou como ação livre.' }] }),
  // Rituais.
  'en passant': (_, h) => ({ dica: 'Uma vez por rodada, quando um aliado ao seu lado é atacado. Com Xeque, em alcance curto.', botoes: [{ rotulo: 'Ritual como reação', custo: custoDaHabilidade(h) || 4, faz: 'avisa', texto: 'Conjure um ritual em um inimigo, como reação, e reposicione-se para flanquear.' }] }),
  'reter ritual de combate': (agente) => ({ dica: 'Regra opcional. Reação, quando algo faria você deixar de reter: 1 PE por ritual.', botoes: Array.from({ length: Math.min(4, limitePe(agente)) }, (_, i) => ({ rotulo: `${i + 1} ${i ? 'rituais' : 'ritual'}`, custo: i + 1, faz: 'avisa' as const, texto: `${i ? 'Os rituais passam' : 'O ritual passa'} a durar a cena.` })) }),
  'foco gravitacional': () => ({
    dica: 'O item escolhido já não ocupa espaço. Com Afinidade, vale em três.',
    botoes: [
      { rotulo: 'Empunhar o item', custo: 0, faz: 'rola', dados: '1d100', diz: (n) => (n <= 25 ? 'Até 25: o item sai voando e para em alcance curto, onde o mestre escolher.' : 'O item fica na sua mão.') },
    ],
  }),
  'traco de inconsistencia': (agente) => (vezes(agente, 'traco de inconsistencia') > 1
    ? { dica: 'Com Afinidade, nenhuma câmera capta você, e a sua voz sai distorcida.', botoes: [] }
    : { dica: 'Reação, quando alguém fotografa ou filma você.', botoes: [{ rotulo: 'Sumir da câmera', custo: 2, faz: 'avisa', texto: 'Sua identidade não aparece na foto ou no vídeo.' }] }),
  // Arquivos Secretos 3 e 4
  'ritmo contagiante': (agente, h) => {
    const forca = agente.scene.effects.filter((x) => x === nomeDaHabilidade(h)).length
    return { dica: 'No começo do combate, você e os aliados em alcance médio. A cada acerto crítico seu, mais 1.', botoes: [{ rotulo: forca ? `Crítico: +${5 + forca} na Defesa` : 'Começar: +5 na Defesa', custo: 0, faz: 'cena', forca: forca + 1 }] }
  },
  'mosh pit': () => ({ dica: 'O seu bônus aparece ao atacar. Aqui, avise quem também flanqueia ou está ao lado do alvo.', botoes: [1, 2, 3, 4, 5].map((n) => ({ rotulo: `Avisar: +${n}d6`, custo: 0, faz: 'ajuda' as const, forca: n })) }),
  'frase de efeito': (_, h) => ({ dica: 'O seu aparece ao atacar. Aqui, para o acerto crítico de um aliado em alcance curto.', botoes: [{ rotulo: 'Crítico de um aliado', custo: custoDaHabilidade(h) || 2, faz: 'ajuda', forca: _.attributes.PRE }] }),
  'entrada triunfal': () => ({ dica: 'Uma vez por sessão. O seu bônus aparece ao rolar. Aqui, como reação, ele vai para um aliado em alcance longo.', botoes: [{ rotulo: 'Passar para um aliado', custo: 0, faz: 'ajuda', forca: 1 }] }),
  'guardiao da tropa': (agente, h) => ({
    dica: vezes(agente, 'guardiao da tropa') > 1 ? 'Reação, quando um aliado em alcance curto é o único alvo.' : 'Reação, quando um aliado ao seu lado é o único alvo.',
    botoes: [
      { rotulo: 'Sofrer por ele', custo: custoDaHabilidade(h) || 2, faz: 'avisa', texto: 'O ataque ou efeito vem para você. Se errar ou se você passar no teste, recupere 1 de Sanidade.' },
      { rotulo: 'Não me afetou: +1 de Sanidade', custo: 0, faz: 'cura', dados: '1', recurso: 'san', quem: 'mim' },
    ],
  }),
  'recuperacao flagelante': (agente) => ({ dica: `Até ${Math.min(3, vezes(agente, 'recuperacao flagelante'))} por interlúdio: a Vida paga com Poder do Flagelo volta também com cura.`, botoes: [{ rotulo: 'Usar com uma cura', custo: 0, faz: 'avisa', texto: 'Esta cura também recupera a Vida que você pagou com Poder do Flagelo.' }] }),
  'causar culpa': noAlvo('Ação padrão, um alvo em alcance curto.', ['Causar Culpa', 'Causar culpa']),
  'arrogancia diabolica': noAlvo('Ação padrão, um alvo em alcance médio. Quem passa no teste ainda sofre 2d6 de dano mental, que nada reduz.', ['Causar', 'Arrogância diabólica'], ['Passou: 2d6 mental', 'Arrogância: resistiu', 0]),
  'despertar obsessao': noAlvo('Ação padrão, em alcance curto. A pessoa escolhe: encarar ou desviar o olhar.', ['Encarou', 'Obsessão: encarou'], ['Desviou o olhar', 'Obsessão: desviou']),
  'odio suprimido': (agente, h) => {
    const { botoes } = noAlvo('', ['Explodir: Fortitude', 'Ódio suprimido: golpe'], ['Junto: Reflexos', 'Ódio suprimido: disparo', 0])(agente, h)
    return { dica: 'Ação completa, todos em alcance curto fazem os dois testes. Depois, você cai e fica exausto.', botoes: [...botoes, { rotulo: 'Depois: caído e exausto', custo: 0, faz: 'entra', condicoes: ['caido', 'exausto'] }] }
  },
  'estimular hedonismo': noAlvo('Ação padrão, um alvo em alcance curto.', ['Estimular', 'Estimular hedonismo']),
  'sinestesia paranormal': () => ({ dica: 'Ao entrar numa cena com a Membrana danificada ou pior. Escolha dois pares de perícias que trocam de atributo entre si.', botoes: [{ rotulo: 'Aceitar: 1d6 de Sanidade', custo: 0, san1: '1d6', faz: 'cena', chave: 'poder:sinestesia', forca: 1 }] }),
  'forcas para enfrentar': cena('Quando a cena lembra o seu trauma e deixa você abalado: imune a medo até ela acabar. Tire o Abalado.', 2),
  'luta ou fuga': () => ({ dica: 'Quando surge uma referência à sua premonição.', botoes: [temporarios(2)] }),
}

/** "Uma vez por cena" ou "por rodada", escrito na própria dica. */
const limiteDaDica = (dica: string): Limite | undefined => (/uma vez por cena/i.test(dica) ? 'cena' : /uma vez por rodada/i.test(dica) ? 'rodada' : undefined)

/** null = a habilidade só gasta PE, ou nada. */
export function acaoDaHabilidade(agente: Agente, h: Habilidade): AcaoDaHabilidade | null {
  const bruta = ACOES[nomeDaHabilidade(h)]?.(agente, h) ?? null
  const limite = bruta && limiteDaDica(bruta.dica)
  const acao = bruta && limite ? { ...bruta, botoes: bruta.botoes.map((b) => ({ ...b, limite: b.limite ?? limite })) } : bruta
  if (!acao || !agente.optionalRules.determination) return acao
  // Sem PE na ficha: tudo o que fala deles vale para os PD.
  const comPD = (t: string) => t.replace(/\bPE\b/g, 'PD')
  return { dica: comPD(acao.dica), botoes: acao.botoes.map((b) => ({ ...b, rotulo: comPD(b.rotulo) })) }
}
