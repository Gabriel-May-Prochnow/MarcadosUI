// Mensagens trocadas direto entre o navegador do mestre e o de cada jogador. Tudo que chega é
// conferido aqui: quem tem o link pode mandar qualquer coisa. Puro, testado no Vitest.

import { z } from 'zod'
import { rolarExpressao, rolarTeste, type Aleatorio } from '../dados'
import { CHAVES_AJUDA } from '../ajudas'
import { peleSchema } from '../dados3d/peles'
import { MAX_PECAS, type DadoJogado } from '../dados3d/solidos'
import { casoSchema, mudancaSchema } from './casos'
import { contadorSchema, LIMITE_CONTADORES } from './contadores'
import { LETRAS_COMO, TIPOS_ACAO } from './investigacao'
import { TIPOS_FURTIVAS } from './furtividade'
import { TIPOS_CORRIDA } from './perseguicao'
import { cenaSchema, consertar, focoSchema, LIMITE_PONTOS, LIMITE_LUZES, LIMITE_TOKENS } from './cena'

/** Tamanho do diário do grupo e das anotações do mestre. */
export const LETRAS_DIARIO = 50_000
/** O que um jogador escreve no diário de cada vez. */
export const LETRAS_TRECHO = 2000
export const LETRAS_BILHETE = 1000
/** Maior mensagem de um jogador, em letras: cabe um desenho com todos os pontos. */
export const LETRAS_DO_JOGADOR = 20_000
/** Sons ao mesmo tempo: uma música, um ambiente e alguns efeitos. */
export const LIMITE_SONS = 6
/** Além deles, a música da lista e o tema de um personagem. */
const SONS_DA_MUSICA = 2
/** Imagens que os jogadores podem rever. */
export const LIMITE_PISTAS = 40
/** Mapa animado: vai inteiro para cada jogador, direto do mestre. */
export const LIMITE_VIDEO = 100 * 1024 * 1024
/** Números de um rastro em cada mensagem. */
export const LIMITE_RASTRO = 60
const id = z.string().min(1).max(40)
const posicao = z.number().min(-100_000).max(100_000)
const hash = z.string().regex(/^[0-9a-f]{64}$/)
/** De que versão do arquivo são os bytes: metade de uma não continua a outra. */
const versao = z.string().min(1).max(40)
const mover = z.object({ t: z.literal('mover'), id, x: posicao, y: posicao })
/** Por onde passou o ponteiro de quem aponta (x e y alternados); vazio = soltou. */
const pontosDoRastro = z.array(posicao).max(LIMITE_RASTRO).refine((p) => p.length % 2 === 0)
/** Régua em uso ou arrasto de um token; null = terminou. */
const ponto = z.object({ x: posicao, y: posicao })
const medida = z.object({ de: ponto, ate: ponto, /** Curvas do caminho, na ordem. */ cantos: z.array(ponto).max(30).optional() }).nullable()

const pedidoRolagem = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('soma'), expressao: z.string().min(1).max(60) }),
  /** Fica o maior d20 (regra do teste). */
  z.object({ tipo: z.literal('teste'), dados: z.number().int().min(0).max(20), bonus: z.number().int().min(-99).max(99) }),
])

const doJogador = z.discriminatedUnion('t', [
  z.object({ t: z.literal('ola'), nome: z.string().trim().min(1).max(40), /** Esta janela: ao reconectar, a ligação antiga dela sai. */ janela: id.optional() }),
  /** `junto`: tokens levados no mesmo arrasto, que mandam a própria posição. `n`: número deste movimento. */
  mover.extend({ junto: z.array(id).max(LIMITE_TOKENS).optional(), n: z.number().int().min(0).optional() }),
  z.object({ t: z.literal('tchau') }),
  /** Terminou a vez deste token, que é de quem manda. */
  z.object({ t: z.literal('passar'), id }),
  /** Rola a iniciativa que o mestre pediu para este token. */
  z.object({ t: z.literal('iniciativa'), id }),
  /** Rola o teste de Presença Perturbadora que o mestre pediu para este token. */
  z.object({ t: z.literal('presenca'), pedido: id, id, /** Estigmado: troca a perda já rolada por Vida. */ vida: z.boolean().optional() }),
  /** Na vez deste token, deixa para agir depois; e a hora de agir. */
  z.object({ t: z.literal('esperar'), id, como: z.enum(['atrasar', 'preparar']) }),
  z.object({ t: z.literal('agir'), id }),
  /** Como este token se defende do próximo ataque. */
  z.object({ t: z.literal('defesa'), id, como: z.enum(['bloqueio', 'esquiva']).nullable() }),
  /** Quem este jogador está mirando; null = ninguém. */
  z.object({ t: z.literal('alvo'), id: id.nullable() }),
  z.object({ t: z.literal('apontar'), x: posicao, y: posicao }),
  z.object({ t: z.literal('rastro'), pontos: pontosDoRastro }),
  z.object({ t: z.literal('regua'), medida }),
  /** Virar a imagem de um token que quem pede pode mover. */
  z.object({ t: z.literal('virar'), id, eixo: z.enum(['horizontal', 'vertical']) }),
  /** Acender, apagar ou apontar a luz que um token de quem pede leva. */
  z.object({ t: z.literal('luz'), id, acesa: z.boolean().optional(), rumo: z.number().min(0).max(360).optional() }),
  z.object({ t: z.literal('desenho'), cor: z.string().regex(/^#[0-9a-f]{6}$/i), largura: z.number().min(0.5).max(200), pontos: z.array(posicao).min(4).max(LIMITE_PONTOS) }),
  /** Apaga os desenhos de quem pede. */
  z.object({ t: z.literal('apagarDesenhos') }),
  z.object({ t: z.literal('rolar'), pedido: pedidoRolagem }),
  /** Aparência dos dados 3D de quem manda. */
  z.object({ t: z.literal('pele'), pele: peleSchema }),
  /** PV atuais de um token de quem pede. */
  z.object({ t: z.literal('pv'), id, atual: z.number().int().min(-9999).max(9999), temporarios: z.number().int().min(0).max(9999).optional() }),
  /** Trocar a figura de um token de quem pede; a imagem vai no outro canal. */
  z.object({ t: z.literal('figura'), id, imagem: hash }),
  /** Acrescenta um trecho ao diário do grupo. */
  z.object({ t: z.literal('escrever'), texto: z.string().trim().min(1).max(LETRAS_TRECHO) }),
  /** Recado só para o mestre. */
  z.object({ t: z.literal('bilhete'), texto: z.string().trim().min(1).max(LETRAS_BILHETE) }),
  z.object({
    t: z.literal('pedir'),
    imagem: hash,
    /** Do mapa animado, manda também (`previa`) ou só (`arquivo` falso) a imagem parada. */
    previa: z.boolean().optional(),
    arquivo: z.boolean().optional(),
    /** O que já chegou antes de a ligação cair: o resto continua daí. */
    tem: z.object({ versao, bytes: z.number().int().min(1).max(LIMITE_VIDEO) }).optional(),
    /** Este aparelho não abre vídeo WebM. */
    semWebm: z.boolean().optional(),
  }),
  /** Rola o teste que o mestre pediu para esta ficha. */
  z.object({ t: z.literal('teste'), id, ficha: z.string().min(1).max(128), pericia: z.string().max(40) }),
  /** O que este personagem faz na rodada de investigação. */
  z.object({ t: z.literal('investigar'), ficha: z.string().min(1).max(128), tipo: z.enum(TIPOS_ACAO), pericia: z.string().max(40), como: z.string().max(LETRAS_COMO), alvo: z.string().max(128).nullable(), poder: z.boolean().optional() }),
  /** Usa uma habilidade na investigação, na perseguição ou na furtividade; quem cobra os PE é o mestre. */
  z.object({ t: z.literal('poder'), ficha: z.string().min(1).max(128), cena: z.enum(['investigacao', 'tensao']), chave: z.string().max(60) }),
  /** O que este personagem faz nesta rodada da perseguição. */
  z.object({ t: z.literal('correr'), ficha: z.string().min(1).max(128), acao: z.enum(TIPOS_CORRIDA), pericia: z.string().max(40), alvo: z.string().max(128).nullable(), atalho: z.boolean(), poder: z.boolean().optional() }),
  /** O que este personagem faz nesta rodada da cena de furtividade. */
  z.object({ t: z.literal('furtivo'), ficha: z.string().min(1).max(128), acao: z.enum(TIPOS_FURTIVAS), alvo: z.string().max(128).nullable(), poder: z.boolean().optional() }),
  /** Mudou de ideia antes de o mestre resolver. */
  z.object({ t: z.literal('desistir'), id }),
  /** Usou uma habilidade que ajuda os aliados; já pagou na própria ficha. */
  z.object({ t: z.literal('ajudar'), ficha: z.string().min(1).max(128), ajuda: z.enum(CHAVES_AJUDA), forca: z.number().int().min(1).max(100), alvos: z.array(id).min(1).max(20), efeito: z.string().max(200).optional() }),
  /** Mexeu no quadro do caso. */
  z.object({ t: z.literal('quadro'), caso: id, mudanca: mudancaSchema }),
  /** Não precisa mais do resto deste arquivo. */
  z.object({ t: z.literal('largar'), imagem: hash }),
])

/** O que caiu em cada dado. */
const dadosJogados = z.array(z.object({ value: z.number().int().min(1).max(1000), sides: z.number().int().min(2).max(1000), kept: z.boolean() })).max(MAX_PECAS)

/** O que muda os dados do ataque (`posicao.ts`). */
const ajustes = z.array(z.object({ motivo: z.string().max(40), dados: z.number().int().min(-5).max(5) })).max(12)

const alvo = z.object({ quem: z.string().max(40), id })
export type Alvo = z.infer<typeof alvo>

/** Perseguição ou furtividade, na parte de quem recebe. */
const daTensao = { id, nome: z.string(), rodada: z.number(), rolando: z.boolean(), minhas: z.array(z.string()).max(50), agir: z.array(z.string()).max(50) }
const tensaoSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('perseguicao'),
    ...daTensao,
    presa: z.boolean(),
    /** O próximo acaso, só para quem pressente. */
    pressagio: z.string().max(300).default(''),
    meta: z.number(),
    limite: z.number(),
    pericia: z.string(),
    evento: z.object({ atalho: z.boolean(), nome: z.string(), teste: z.string(), dt: z.number() }).nullable(),
    quem: z.array(z.object({ ficha: z.string(), nome: z.string(), folego: z.number().optional(), espreita: z.boolean().optional(), sucessos: z.number(), falhas: z.number(), esforcos: z.number(), escolheu: z.enum(TIPOS_CORRIDA).nullable(), fim: z.enum(['venceu', 'perdeu']).nullable() })).max(50),
    feitos: z.array(z.object({ id, rodada: z.number(), ficha: z.string(), nome: z.string(), acao: z.enum(TIPOS_CORRIDA), pericia: z.string(), total: z.number().nullable(), passou: z.boolean(), nota: z.string() })).max(60),
    /** O que cada personagem de quem recebe pode escolher agora. */
    opcoes: z.array(z.object({ ficha: z.string(), acoes: z.array(z.enum(TIPOS_CORRIDA)), pericias: z.array(z.string()).max(60) })).max(50),
  }),
  z.object({
    tipo: z.literal('furtividade'),
    ...daTensao,
    evento: z.string(),
    pressagio: z.string().max(300).default(''),
    grupo: z.boolean(),
    distraiu: z.boolean(),
    quem: z.array(z.object({ ficha: z.string(), nome: z.string(), visibilidade: z.number(), agiu: z.boolean(), visto: z.boolean() })).max(50),
    feitos: z.array(z.object({ id, rodada: z.number(), nome: z.string(), texto: z.string(), total: z.number().nullable(), passou: z.boolean().nullable() })).max(60),
  }),
])
export type TensaoDoJogador = z.infer<typeof tensaoSchema>

const doMestre = z.discriminatedUnion('t', [
  /** `meus`: tokens que quem recebe pode mover; `olhos`: tokens pelos quais ele enxerga. */
  z.object({ t: z.literal('cena'), cena: cenaSchema, meus: z.array(id).max(LIMITE_TOKENS).default([]), olhos: z.array(id).max(LIMITE_TOKENS).default([]), /** Personagens de quem recebe, mesmo quando não pode mover. */ seus: z.array(id).max(LIMITE_TOKENS).default([]), /** Tokens cujos PV quem recebe pode mudar. */ pvs: z.array(id).max(LIMITE_TOKENS).default([]), /** Tokens cuja figura quem recebe pode trocar. */ figuras: z.array(id).max(LIMITE_TOKENS).default([]), /** É a vez de um token de quem recebe. */ suaVez: z.boolean().default(false), /** Na vez de quem recebe, o que muda os dados do ataque dele em quem ele mira: de perto e de longe. */ ajustes: z.object({ perto: ajustes, longe: ajustes }).default({ perto: [], longe: [] }), /** Um token de quem recebe joga logo depois. */ proximo: z.boolean().default(false), /** Tokens de quem recebe à espera da iniciativa que o mestre pediu. */ rolar: z.array(id).max(LIMITE_TOKENS).default([]), /** Testes de Presença Perturbadora que os personagens de quem recebe ainda não fizeram; sem o nome da criatura que ele não vê. */ presencas: z.array(z.object({ pedido: id, id, nome: z.string().max(60), criatura: z.string().max(60), dt: z.number().int().min(1).max(999) })).max(LIMITE_TOKENS).default([]), /** No combate, as defesas especiais dos personagens de quem recebe: quanto valem (null = sem treinamento), a escolhida e se já usou nesta rodada. */ defesas: z.array(z.object({ id, bloqueio: z.number().nullable(), esquiva: z.number().nullable(), como: z.enum(['bloqueio', 'esquiva']).nullable(), usada: z.boolean() })).max(LIMITE_TOKENS).default([]), /** Os jogadores podem desenhar. */ desenhar: z.boolean().default(false), /** Último movimento de quem recebe que já está nesta cena. */ movido: z.number().int().min(0).optional(), /** Luzes de tokens que quem recebe não vê. */ luzes: z.array(z.object({ x: posicao, y: posicao, tamanho: z.number().min(0).max(1000), luz: z.number().min(0.1).max(100_000), foco: focoSchema.optional() })).max(LIMITE_TOKENS + LIMITE_LUZES).default([]), /** Os mapas animados se mexem para os jogadores; se não, eles só recebem a imagem parada. */ animacoes: z.boolean().default(true), /** O mestre segurou os tokens dos jogadores. */ parados: z.boolean().default(false), /** Quem cada jogador está mirando. */ alvos: z.array(alvo).max(50).default([]) }),
  /** O mestre fechou ou recarregou a página; com `tirado`, ele tirou quem recebe da mesa. */
  z.object({ t: z.literal('tchau'), tirado: z.boolean().optional() }),
  /** Imagem que o mestre mostra a todos por cima do mapa; null = parou de mostrar. */
  z.object({ t: z.literal('mostrar'), imagem: hash.nullable(), video: z.boolean().default(false) }),
  /** Resultado do teste de Presença Perturbadora de um personagem de quem recebe; os outros jogadores não veem. */
  z.object({
    t: z.literal('presenca'),
    pedido: id,
    id,
    nome: z.string().max(60),
    dt: z.number().int().min(1).max(999),
    total: z.number().int().min(-9999).max(9999),
    passou: z.boolean(),
    perda: z.number().int().min(0).max(9999),
    /** O que a resistência mental segurou. */
    resistiu: z.number().int().min(0).max(9999).default(0),
    sigla: z.enum(['SAN', 'PD']),
    /** O dono da ficha não deixa o mestre mudar: a pessoa desconta à mão. */
    aMao: z.boolean(),
    /** Pode perder Vida no lugar (Estigmado), e já escolheu isso. */
    vida: z.boolean().default(false),
    emVida: z.boolean().optional(),
    dados: dadosJogados.optional(),
    pele: peleSchema.optional(),
  }),
  /** Testes pedidos, investigação e contadores: só a parte de quem recebe. */
  z.object({
    t: z.literal('jogo'),
    testes: z.array(z.object({
      id,
      titulo: z.string().max(200),
      dt: z.number().nullable(),
      ajuste: z.number(),
      /** Teste em grupo: quantos sucessos faltam juntar ao todo. */
      sucessos: z.number().nullable(),
      feitos: z.number(),
      falhas: z.number(),
      fim: z.enum(['feito', 'sucesso', 'falha']).nullable(),
      pericias: z.array(z.string()).max(60),
      /** Fichas de quem recebe que podem rolar agora, e todas as dele no teste. */
      rolar: z.array(z.string()).max(50),
      minhas: z.array(z.string()).max(50),
      jogadas: z.array(z.object({ ficha: z.string(), nome: z.string(), pericia: z.string(), total: z.number(), passou: z.boolean().nullable() })).max(60),
    })).max(20),
    investigacao: z.object({
      id,
      nome: z.string(),
      rodada: z.number(),
      rodadas: z.number(),
      acabou: z.boolean(),
      quem: z.array(z.object({ ficha: z.string(), nome: z.string(), acoes: z.number(), espera: z.boolean(), /** No próximo teste de procurar pistas. */ bonus: z.number() })).max(50),
      agir: z.array(z.string()).max(50),
      minhas: z.array(z.string()).max(50),
      pedidos: z.array(z.object({ id, ficha: z.string(), tipo: z.enum(TIPOS_ACAO), pericia: z.string() })).max(100),
      feitos: z.array(z.object({ id, nome: z.string(), tipo: z.enum(TIPOS_ACAO), pericia: z.string(), como: z.string(), rodada: z.number(), total: z.number().nullable(), passou: z.boolean().nullable(), nota: z.string().max(200).optional() })).max(60),
      /** O que dá para fazer agora. */
      acoes: z.array(z.enum(TIPOS_ACAO)).default([]),
      imprevistos: z.array(z.object({ d: z.number(), nome: z.string(), texto: z.string(), feito: z.boolean(), resultado: z.string().max(4000).optional() })).max(20).default([]),
      pressagio: z.string().max(400).default(''),
    }).nullable(),
    /** Habilidades de quem recebe que valem agora numa destas cenas. */
    poderes: z.array(z.object({ ficha: z.string(), cena: z.enum(['investigacao', 'tensao']), chave: z.string(), nome: z.string(), custo: z.number(), dica: z.string(), acao: z.string(), pode: z.boolean() })).max(100).default([]),
    tensao: tensaoSchema.nullable().default(null),
    /** Perícias das fichas de quem recebe. */
    fichas: z.array(z.object({ id: z.string(), nome: z.string(), pericias: z.array(z.object({ chave: z.string(), dados: z.number(), bonus: z.number(), treinada: z.boolean() })).max(60) })).max(50),
    contadores: z.array(contadorSchema).max(LIMITE_CONTADORES),
    quadroLivre: z.boolean(),
  }),
  /** O quadro do caso, sem o que o mestre escondeu; null = não há. */
  z.object({ t: z.literal('caso'), caso: casoSchema.nullable(), /** Hash da imagem de quem recebe que não pôde ser guardada. */ recusada: hash.optional() }),
  /** Recado do mestre só para quem recebe. */
  z.object({ t: z.literal('bilhete'), texto: z.string().max(LETRAS_BILHETE) }),
  /** Um aliado ajudou o personagem de quem recebe. */
  z.object({ t: z.literal('ajuda'), titulo: z.string().max(120), texto: z.string().max(200) }),
  /** Imagens já mostradas que os jogadores podem rever, da mais antiga à mais nova. */
  z.object({ t: z.literal('pistas'), pistas: z.array(hash).max(LIMITE_PISTAS) }),
  /** Sons que o mestre está tocando. `ha`: milissegundos desde que começou; `n` muda quando recomeça. */
  z.object({
    t: z.literal('sons'),
    sons: z.array(z.object({ imagem: hash, n: z.number().int().min(0), repetir: z.boolean(), volume: z.number().min(0).max(1), ha: z.number().min(0), /** Entra e sai aos poucos; com um tema tocando, a música fica baixinha. */ papel: z.enum(['musica', 'tema']).optional() })).max(LIMITE_SONS + SONS_DA_MUSICA),
    /** A próxima música da lista, para já ir chegando. */
    proxima: hash.optional(),
    /** Música do YouTube: cada um a vê e ouve num quadro na própria tela. */
    video: z
      .object({
        video: z.string().regex(/^([\w-]{11})?$/),
        lista: z.string().regex(/^([\w-]{10,60})?$/),
        n: z.number().int().min(0),
        indice: z.number().int().min(0).max(10_000),
        segundos: z.number().min(0).max(1_000_000),
        tocando: z.boolean(),
        volume: z.number().min(0).max(1),
        ha: z.number().min(0),
      })
      .refine((v) => v.video || v.lista)
      .optional(),
  }),
  /** Aparências com som ou imagem próprios de quem está na mesa: cada um pede os arquivos que ainda não tem. */
  z.object({ t: z.literal('pelesDosDados'), peles: z.array(peleSchema).max(50) }),
  z.object({ t: z.literal('diario'), texto: z.string().max(LETRAS_DIARIO) }),
  /** Com a mesa pausada, os jogadores não veem o mapa nem recebem o que muda nele. */
  z.object({ t: z.literal('pausa'), ligada: z.boolean() }),
  /** Parte do mapa que o mestre quer que todos vejam: centro e lados. */
  z.object({ t: z.literal('camera'), x: posicao, y: posicao, l: z.number().min(1).max(1_000_000), a: z.number().min(1).max(1_000_000) }),
  mover,
  z.object({ t: z.literal('apontar'), x: posicao, y: posicao, nome: z.string().max(40) }),
  z.object({ t: z.literal('rastro'), quem: id, nome: z.string().max(40), pontos: pontosDoRastro }),
  z.object({ t: z.literal('regua'), quem: id, nome: z.string().max(40), medida }),
  z.object({ t: z.literal('pessoas'), nomes: z.array(z.string().max(40)).max(50) }),
  z.object({
    t: z.literal('rolagem'),
    rolagem: z.object({
      nome: z.string().max(200),
      titulo: z.string().max(200),
      resultado: z.string().max(80),
      critico: z.boolean(),
      /** Tokens da ficha que rolou: o resultado aparece em cima deles. */
      tokens: z.array(id).max(20),
      /** Para mostrar os dados 3D: o que caiu em cada um e a aparência dos de quem rolou. */
      dados: dadosJogados.optional(),
      pele: peleSchema.optional(),
    }),
  }),
])

export type MensagemJogador = z.infer<typeof doJogador>
export type MensagemMestre = z.infer<typeof doMestre>
export type Camera = Omit<Extract<MensagemMestre, { t: 'camera' }>, 't'>
export type Medida = NonNullable<z.infer<typeof medida>>
export const pontosDaMedida = (m: Medida) => [m.de, ...(m.cantos ?? []), m.ate]
/** A medida com uma curva onde ela está agora. */
export function comCurva(m: Medida): Medida {
  const antes = m.cantos?.at(-1) ?? m.de
  return (m.cantos?.length ?? 0) >= 30 || (antes.x === m.ate.x && antes.y === m.ate.y) ? m : { ...m, cantos: [...(m.cantos ?? []), { ...m.ate }] }
}
export type PresencaPedida = Extract<MensagemMestre, { t: 'cena' }>['presencas'][number]
export type ResultadoPresenca = Omit<Extract<MensagemMestre, { t: 'presenca' }>, 't'>
export type JogoDoJogador = Omit<Extract<MensagemMestre, { t: 'jogo' }>, 't'>
export type RolagemMesa = Extract<MensagemMestre, { t: 'rolagem' }>['rolagem']

export type PedidoRolagem = z.infer<typeof pedidoRolagem>

/** Dados demais para mostrar em 3D não vão na mensagem. */
export const dadosDaMesa = (dados: DadoJogado[]) => (dados.length && dados.length <= MAX_PECAS ? dados : undefined)

/** Rola um pedido feito na mesa; null se a expressão não valer. */
export function rolarNaMesa(pedido: PedidoRolagem, aleatorio?: Aleatorio): Pick<RolagemMesa, 'titulo' | 'resultado' | 'critico' | 'dados'> | null {
  try {
    const teste = pedido.tipo === 'teste'
    const r = teste ? rolarTeste(pedido.dados, pedido.bonus, aleatorio) : rolarExpressao(pedido.expressao, { aleatorio })
    const partes = r.detalhe.replace(/ = -?\d+$/, '')
    return { titulo: `${teste ? 'Teste' : pedido.expressao} ${partes}`.slice(0, 200), resultado: String(r.total), critico: 'natural' in r && r.natural === 20, dados: dadosDaMesa(r.dados.map((d) => ({ value: d.valor, sides: d.lados, kept: d.mantido }))) }
  } catch {
    return null
  }
}

/** Resultado de uma rolagem do log, em poucas palavras. */
export function resultadoCurto(r: { total: number; attack: number | null; damage: number | null; dice?: unknown[] }): string {
  // Um item usado sem dados nem teste, como a granada de fumaça.
  if (r.dice && !r.dice.length && !r.total && r.damage === null) return 'usou'
  if (r.attack !== null) return r.damage === null ? String(r.attack) : `${r.attack} · dano ${r.damage}`
  return String(r.damage ?? r.total)
}

/** Vários resultados na mesma linha, sem passar do tamanho que a mensagem aceita. */
export function resultadosCurtos(lista: string[], letras = 80): string {
  let texto = lista[0] ?? ''
  for (const r of lista.slice(1)) {
    if (`${texto}; ${r}`.length > letras - 2) return `${texto}…`
    texto += `; ${r}`
  }
  return texto
}

// ---------- Mensagens compridas ----------
// Um canal de dados só garante mensagens pequenas; uma cena cheia de desenhos passa disso.

const TAMANHO_PARTE = 16_000

/** Divide o texto em partes: `+` = tem mais, `.` = última. */
export function partir(texto: string): string[] {
  const partes: string[] = []
  let i = 0
  do {
    let fim = Math.min(i + TAMANHO_PARTE, texto.length)
    // Não corta um emoji ao meio: cada metade sozinha se perderia no envio.
    if (fim < texto.length && /[\uD800-\uDBFF]/.test(texto[fim - 1])) fim--
    partes.push((fim < texto.length ? '+' : '.') + texto.slice(i, fim))
    i = fim
  } while (i < texto.length)
  return partes
}

/** Junta as partes de volta; passa do limite, descarta a mensagem inteira. */
export class Juntador {
  private partes: string[] = []
  private tamanho = 0

  constructor(
    private limite: number,
    private aoCompletar: (texto: string) => void,
  ) {}

  receber(dado: unknown) {
    if (typeof dado !== 'string') return
    this.tamanho += dado.length
    if (this.tamanho <= this.limite) this.partes.push(dado.slice(1))
    else this.partes = []
    if (dado[0] === '+') return
    const [texto, coube] = [this.partes.join(''), this.tamanho <= this.limite]
    this.partes = []
    this.tamanho = 0
    if (coube) this.aoCompletar(texto)
  }
}

function ler<T>(esquema: z.ZodType<T>, texto: unknown): T | null {
  if (typeof texto !== 'string') return null
  try {
    const r = esquema.safeParse(JSON.parse(texto))
    return r.success ? r.data : null
  } catch {
    return null
  }
}

/** Mensagem vinda de um jogador, ou null se não for válida. */
export const lerDoJogador = (texto: unknown): MensagemJogador | null => ler(doJogador, texto)
/** Mensagem vinda do mestre, ou null se não for válida. Numa cena, só o que estiver estragado fica de fora. */
export function lerDoMestre(texto: unknown): MensagemMestre | null {
  if (typeof texto !== 'string') return null
  try {
    const bruto: unknown = JSON.parse(texto)
    const r = doMestre.safeParse(bruto)
    if (r.success) return r.data
    return (bruto as { t?: unknown } | null)?.t === 'cena' ? consertar(doMestre, bruto) : null
  } catch {
    return null
  }
}

// ---------- Imagens em pedaços ----------

/** Pedaço que todos os navegadores aceitam num canal de dados. */
export const TAMANHO_PEDACO = 16 * 1024
export const LIMITE_IMAGEM = 25 * 1024 * 1024
/** Figura de token mandada por um jogador ao mestre. */
export const LIMITE_FIGURA = 2 * 1024 * 1024
/** Documento que um jogador põe no quadro do caso. */
export const LIMITE_DOCUMENTO = 6 * 1024 * 1024
export const LIMITE_SOM = 25 * 1024 * 1024
export const TIPOS_SOM = ['audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/webm'] as const
export const TIPOS_VIDEO = ['video/mp4', 'video/webm'] as const
/** Só formatos de foto e vídeo: nada que possa levar código (SVG, HTML). */
export const TIPOS_IMAGEM = ['image/webp', 'image/png', 'image/jpeg'] as const
/** Só como mapa: nos outros lugares a imagem vira uma parada. */
export const TIPO_GIF = 'image/gif'

const cabecalho = z.object({
  imagem: hash,
  tipo: z.enum([...TIPOS_IMAGEM, TIPO_GIF, ...TIPOS_VIDEO, ...TIPOS_SOM]),
  tamanho: z.number().int().min(1).max(LIMITE_VIDEO),
  /** Som ou imagem dos dados de quem manda. */
  doDado: z.boolean().optional(),
  /** Documento de um jogador para o quadro do caso. */
  doQuadro: z.boolean().optional(),
  /** Imagem parada de um mapa animado, para já dar para jogar. */
  previa: z.boolean().optional(),
  versao: versao.optional(),
  /** Os bytes começam daqui, porque o começo já tinha chegado. */
  desde: z.number().int().min(0).optional(),
})
export type Cabecalho = z.infer<typeof cabecalho>

/** De quanto em quanto o que chegou é guardado. */
const TAMANHO_PARTE_ARQUIVO = 512 * 1024

/** Junta os pedaços de cada imagem: um cabeçalho em texto e depois os bytes, uma imagem por vez. */
export class ReceptorImagens {
  private atual: Cabecalho | null = null
  private pedacos: ArrayBuffer[] = []
  private recebido = 0
  /** Até onde já saiu em partes. */
  private saiu = 0

  constructor(
    private aoCompletar: (c: Cabecalho, bytes: ArrayBuffer[]) => void,
    private limite = LIMITE_VIDEO,
    /** Quanto já chegou, de 0 a 1; só avisa quando muda de um em um por cento. */
    private aoAndar: (c: Cabecalho, parte: number) => void = () => {},
    /** Arquivo com `versao`: vai saindo em partes, para dar para continuar depois de uma queda. Ao completar, não sobra nada. */
    private aoParte?: (c: Cabecalho, bytes: ArrayBuffer[], inicio: number) => void,
  ) {}

  receber(dado: unknown) {
    if (typeof dado === 'string') {
      const c = ler(cabecalho, dado)
      this.atual = c && c.tamanho <= this.limite && (c.desde ?? 0) < c.tamanho ? c : null
      this.pedacos = []
      this.recebido = this.saiu = this.atual?.desde ?? 0
      return
    }
    if (!(dado instanceof ArrayBuffer) || !this.atual) return
    this.recebido += dado.byteLength
    if (this.recebido > this.atual.tamanho) {
      this.atual = null
      this.pedacos = []
      return
    }
    this.pedacos.push(dado)
    const cem = (n: number) => Math.floor((n * 100) / this.atual!.tamanho)
    if (cem(this.recebido) !== cem(this.recebido - dado.byteLength)) this.aoAndar(this.atual, this.recebido / this.atual.tamanho)
    if (this.atual.versao && this.aoParte && (this.recebido - this.saiu >= TAMANHO_PARTE_ARQUIVO || this.recebido === this.atual.tamanho)) {
      this.aoParte(this.atual, this.pedacos, this.saiu)
      this.pedacos = []
      this.saiu = this.recebido
    }
    if (this.recebido === this.atual.tamanho) {
      const [c, bytes] = [this.atual, this.pedacos]
      this.atual = null
      this.pedacos = []
      this.aoCompletar(c, bytes)
    }
  }
}
