// O que um ritual faz em quem ele atinge, além do dano: condições, o teste que volta a cada turno e quando acaba.
// Só números e resumos nossos (Livro de Regras, p. 124 a 143; Sobrevivendo ao Horror, p. 48 a 54; Arquivos
// Secretos 2 e 6). Puro, testado. Cada um vira um perigo (`perigos.ts`), com a chave
// "ritual:<id>:<forma>:<escolha>:<dt>:<token de quem conjurou>": a mesa rola, o mestre confirma, e o que fica entra
// em `hazards` da ficha ou em `perigos` do token.

import type { Golpe, Perigo } from './perigos'
import { ritualNoCatalogo } from './ritualNoCatalogo'
import type { Ritual } from './esquema'

interface NoAlvo {
  pericia: 'fortitude' | 'reflexos' | 'vontade'
  /** O que acontece ao conjurar; sem ela, o ritual só fica no alvo, sem teste. */
  falha?: Golpe
  passa?: Golpe
  /** O que fica no alvo. `quem`: quem continua com ele. */
  fica?: Pick<Perigo, 'seguidos' | 'depois' | 'ataque' | 'conta' | 'eco' | 'vinculo'> & { quando: string; quem?: 'falhou' | 'todos'; dura?: string }
  /** Rótulo e usos possíveis. */
  opcoes?: { rotulo: string; lista: Opcao[] }
  lembrete?: string
}
interface Opcao {
  chave: string
  nome: string
  falha?: Golpe
  passa?: Golpe
  pericia?: NoAlvo['pericia']
}

const NO_TURNO = 'Próximo turno'
const metade: Golpe = { metade: true }
const c = (...condicoes: string[]): Golpe => ({ condicoes })
const por = (dura: string, ...condicoes: string[]): Golpe => ({ condicoes, dura })
/** O teste volta no começo do turno do alvo e acaba com dois acertos seguidos. */
const dois = (falha: Golpe, passa?: Golpe) => ({ quando: NO_TURNO, seguidos: 2, depois: { falha, passa } })

/** Por forma: 0 normal, 1 discente, 2 verdadeiro. Null = nesta forma não faz nada num alvo. */
const TABELA: Record<string, (f: number) => NoAlvo | null> = {
  'as01-passagem-de-conhecimento': (f) => ({
    pericia: 'vontade',
    opcoes: { rotulo: 'O que quem conjurou quer', lista: [
      { chave: 'sobrepor', nome: 'Controlar o corpo do alvo', falha: { texto: 'quem conjurou controla este corpo' } },
      { chave: 'trocar', nome: 'Trocar de corpo', falha: { texto: 'as consciências trocaram de corpo' } },
    ] },
    ...(f < 2 && { fica: { quando: f ? 'Uma vez por cena' : NO_TURNO, seguidos: 1, depois: { falha: { texto: 'continua sem o controle do corpo' }, passa: { texto: 'recuperou o corpo' } } } }),
    lembrete: 'O corpo de quem conjurou fica inconsciente. Quem conjurou escreve na ficha os atributos físicos do outro corpo. Na troca, não há novo teste.',
  }),
  'as02-mapa-sanguineo': (f) => ({ pericia: 'vontade', falha: { texto: f ? 'aparece no mapa, com a saúde' : 'aparece no mapa' }, lembrete: `Todos os seres em 1 km, em tempo real, até o fim da cena.${f ? ' Saúde: ileso, ferido, machucado (metade ou menos) ou morrendo.' : ''}` }),
  'ancora-temporal': () => ({ pericia: 'vontade', fica: { ...dois(c('imovel')), quem: 'todos' } }),
  'capturar-o-coracao': () => ({ pericia: 'vontade', fica: { ...dois({ texto: 'neste turno, ajuda quem conjurou' }), quem: 'todos' } }),
  'conhecendo-o-medo': () => ({ pericia: 'vontade', falha: { zeraSanidade: true, condicoes: ['enlouquecendo'] }, passa: { dano: '10d6', tipo: 'Mental', ...por('1', 'apavorado') }, lembrete: 'Quem fica insano por este ritual vira uma criatura, como o mestre decidir.' }),
  'contencao-fantasmagorica': (f) => ({
    pericia: 'reflexos',
    falha: c('agarrado'),
    fica: { quando: 'Ação padrão', conta: { nome: 'laço', dano: f === 2 ? { dados: 2, lados: 6, mais: 2, tipo: 'Energia' } : undefined }, dura: f ? '6' : '3' },
    lembrete: 'Cada laço também pode ser atacado: Defesa 10, 10 PV, RD 5, imune a Energia.',
  }),
  'controle-mental': () => ({ pericia: 'vontade', falha: { texto: 'obedece a quem conjurou' }, passa: { ...por('1', 'pasmo'), texto: 'pasmo só uma vez por cena' }, fica: { quando: 'Fim do turno', seguidos: 1, depois: { falha: { texto: 'continua obedecendo' }, passa: { ...por('1', 'pasmo'), texto: 'pasmo só uma vez por cena' } } } }),
  'convocar-o-algoz': () => ({
    pericia: 'fortitude',
    fica: { quando: 'Quando o algoz chegar', quem: 'todos' },
    opcoes: { rotulo: 'O algoz terminou o turno', lista: [
      { chave: 'junto', nome: 'Ao lado do alvo', pericia: 'fortitude', falha: { derruba: true }, passa: { dano: '6d6', tipo: 'Morte', deixaUm: true } },
      { chave: 'perto', nome: 'Em alcance curto', pericia: 'vontade', falha: c('abalado') },
    ] },
    lembrete: 'O algoz anda 12 m no fim de cada turno de quem conjurou.',
  }),
  definhar: (f) => ({ pericia: 'fortitude', falha: c(f ? 'exausto' : 'fatigado'), passa: c(f ? 'fatigado' : 'vulneravel') }),
  descarnar: (f) => (f === 2
    ? { pericia: 'fortitude', fica: { ...dois({ dano: '2d8', tipo: 'Sangue' }), quem: 'todos' }, lembrete: 'Em quem os ataques corpo a corpo acertarem.' }
    : { pericia: 'fortitude', falha: { doRitual: true }, passa: metade, fica: dois({ dano: f ? '4d8' : '2d8', tipo: 'Sangue' }) }),
  'desfazer-sinapses': (f) => ({ pericia: 'vontade', falha: { doRitual: true, ...por('1', f === 2 ? 'esmorecido' : 'frustrado') }, passa: f === 2 ? { ...metade, ...por('1', 'frustrado') } : metade }),
  'eco-espiral': (f) => ({ pericia: 'fortitude', fica: { quando: 'Quando o eco explodir', quem: 'todos', eco: f === 2 ? 2 : 1, depois: { falha: { doRitual: true, tipo: 'Morte' }, passa: metade } }, lembrete: 'Quem conjurou gasta a ação padrão para se concentrar e, no turno seguinte, para explodir.' }),
  eletrocussao: () => ({ pericia: 'fortitude', falha: { doRitual: true, ...por('1', 'vulneravel') }, passa: metade }),
  esfolar: (f) => ({ pericia: 'reflexos', falha: { doRitual: true, ...c('sangrando') }, passa: f === 2 ? { ...metade, ...c('sangrando') } : metade }),
  'espirais-da-perdicao': (f) => ({ pericia: 'vontade', fica: { quando: 'Até o fim da cena', quem: 'todos', ataque: f ? -2 : -1 } }),
  'ferver-sangue': () => ({ pericia: 'fortitude', falha: { doRitual: true, ...c('fraco') }, passa: metade, fica: { ...dois({ dano: '4d8', tipo: 'Sangue', ...c('fraco') }, metade), quem: 'todos' } }),
  'flagelo-de-sangue': () => ({ pericia: 'fortitude', fica: { quando: 'Quando desobedecer', quem: 'todos', seguidos: 2, depois: { falha: { dano: '10d6', tipo: 'Sangue', ...c('enjoado') }, passa: metade } } }),
  'as06-hesitacao-forcada': (f) => (f === 2 ? null : { pericia: 'vontade', fica: { ...dois({ texto: `neste turno, rola de novo o maior dado de cada teste${f ? ' e não age contra quem conjurou' : ''}` }), quem: 'todos' } }),
  inexistir: (f) => ({ pericia: 'vontade', falha: { doRitual: true }, passa: { dano: `${f + 2}d12`, tipo: 'Conhecimento', ...por('1', 'debilitado') }, lembrete: 'Quem chega a 0 PV por este ritual é apagado de vez.' }),
  'invadir-mente': () => ({ pericia: 'vontade', falha: { doRitual: true, ...por('1', 'atordoado'), texto: 'atordoado só uma vez por cena' }, passa: metade }),
  'as02-labirinto-mental': (f) => ({ pericia: 'vontade', falha: { texto: 'gasta as ações andando para um lado qualquer' }, fica: { quando: NO_TURNO, seguidos: 1, depois: { falha: { texto: 'gasta as ações andando para um lado qualquer' } }, dura: f === 2 ? undefined : '1d4' } }),
  'lamina-do-medo': () => ({ pericia: 'fortitude', falha: { derruba: true }, passa: { dano: '10d8', tipo: 'Medo', semResistencia: true, ...por('1', 'apavorado') } }),
  perturbacao: (f) => ({
    pericia: 'vontade',
    opcoes: { rotulo: 'A ordem', lista: [
      { chave: 'fuja', nome: 'Fuja', falha: { texto: 'gasta o turno se afastando' } },
      { chave: 'largue', nome: 'Largue', falha: { texto: 'solta o que segura e só pega de volta no próximo turno' } },
      { chave: 'pare', nome: 'Pare', falha: por('1', 'pasmo') },
      { chave: 'sente', nome: 'Sente-se', falha: { ...por('1', 'caido'), texto: 'não se levanta até o próximo turno' } },
      { chave: 'venha', nome: 'Venha', falha: { texto: 'gasta o turno se aproximando' } },
      ...(f ? [{ chave: 'sofra', nome: 'Sofra', falha: { dano: '3d8', tipo: 'Conhecimento', ...por('1', 'abalado') } }] : []),
      ...(f === 2 ? [{ chave: 'ataque', nome: 'Ataque', falha: { texto: 'ataca quem for escolhido, em alcance médio' } }] : []),
    ] },
  }),
  'pronunciar-sigilo': () => ({
    pericia: 'vontade',
    opcoes: { rotulo: 'O sigilo', lista: [
      { chave: 'esquecer', nome: 'Esquecer', falha: { ...por('1d4+1', 'atordoado'), texto: 'só uma vez por cena: depois, desprevenido' }, passa: por('1d4', 'desprevenido') },
      { chave: 'cegar', nome: 'Cegar', falha: c('cego'), passa: por('1d4', 'ofuscado') },
      { chave: 'inexistir', nome: 'Inexistir', falha: { some: '1d4+1', texto: 'some da cena, só uma vez por cena' }, passa: { some: '1', texto: 'some da cena, só uma vez por cena' } },
    ] },
  }),
  'sopro-do-caos': () => ({ pericia: 'fortitude', fica: { quando: NO_TURNO, quem: 'todos', seguidos: 1, depois: { falha: c('vulneravel') } }, lembrete: 'Ascender: flutua, vulnerável, até 6 m por rodada para cima ou para baixo. Sopro e Vento não têm alvo aqui: feche este cartão.' }),
  'vinculo-de-sangue': () => ({ pericia: 'fortitude', fica: { quando: 'Quando quem conjurou sofrer dano', quem: 'todos', vinculo: true, depois: { falha: { doRitual: true, texto: 'quem conjurou recupera o mesmo tanto' } } }, lembrete: 'Quem falha sofre a metade do dano no lugar de quem conjurou.' }),
  'zerar-entropia': () => ({ pericia: 'vontade', falha: c('paralisado'), passa: c('lento'), fica: { quando: NO_TURNO, seguidos: 1, depois: { falha: c('paralisado') } } }),
}

/** Rituais da tabela, para o mestre pedir pelos inimigos. */
export const RITUAIS_NO_ALVO = Object.keys(TABELA)
const regraDe = (id: string, forma: number) => (Object.hasOwn(TABELA, id) && forma >= 0 && forma < 3 ? TABELA[id](forma) : null)

export interface RitualNoAlvo {
  id: string
  forma: number
  pericia: NoAlvo['pericia']
  opcoes: { rotulo: string; lista: { chave: string; nome: string }[] } | null
  /** Ao conjurar, ninguém testa nem leva dano: o ritual só fica no alvo. */
  semTeste: boolean
  /** O dano rolado ao conjurar é usado. */
  usaDano: boolean
  /** Laços, para dividir entre os alvos. */
  conta: number
}

/** O que o ritual faz num alvo, pelo id do catálogo. */
export function ritualNoAlvo(id: string, forma: number): RitualNoAlvo | null {
  const r = regraDe(id, forma)
  if (!r) return null
  return { id, forma, pericia: r.pericia, opcoes: r.opcoes ?? null, semTeste: !r.falha && !r.opcoes, usaDano: !!r.falha?.doRitual, conta: r.fica?.conta ? Number(r.fica.dura) : 0 }
}

/** Os dados desta forma não são dano na hora: vêm depois, no alvo. */
export function dadosSoDepois(ritual: Ritual, forma: number): boolean {
  const r = regraDe(ritualNoCatalogo(ritual)?.id ?? '', forma)
  return !!r && !r.falha?.doRitual
}

export const chaveNoAlvo = (r: Pick<RitualNoAlvo, 'id' | 'forma'>, dt: number, { opcao = '', autor = '' }: { opcao?: string; autor?: string } = {}) => ['ritual', r.id, r.forma, opcao, dt, autor].join(':')
/** Token de quem conjurou. */
export const autorDaChave = (chave: string) => (chave.startsWith('ritual:') ? (chave.split(':')[5] ?? '') : '')
export const ritualDaChave = (chave: string) => (chave.startsWith('ritual:') ? chave.split(':')[1] : chave.startsWith('esp:') ? (chave.split('|')[3] ?? '') : '')
/** O mesmo ritual, de quem quer que seja: um novo toma o lugar do que já estava no alvo. */
export const mesmoRitual = (a: string, b: string) => a === b || (!!ritualDaChave(a) && ritualDaChave(a) === ritualDaChave(b))

/** Tipos do dano da forma: "Corte + Sangue"; '' = não se sabe. */
export function tipoDoRitual(id: string, forma: number): string {
  const c = ritualNoCatalogo({ catalogId: id, name: '' })
  const doLivro = typeof c?.tipoDano === 'object' ? c.tipoDano[forma] : c?.tipoDano
  // O dano de Esfolar e Desfazer Sinapses está em branco no catálogo.
  return (id === 'esfolar' ? 'Corte' : doLivro) || c?.elemento || ''
}

const guardados = new Map<string, Perigo | null>()

/** O perigo por trás da chave; null = não é de um ritual conhecido. */
export function perigoDoRitual(chave: string): Perigo | null {
  if (!chave.startsWith('ritual:')) return null
  const pronto = guardados.get(chave)
  if (pronto !== undefined) return pronto
  const [, id, f, escolha = '', dt, autor = '', ...sobra] = chave.split(':')
  const regra = regraDe(id, ['0', '1', '2'].indexOf(f))
  const nome = ritualNoCatalogo({ catalogId: id, name: '' })?.nome
  // Nos laços, a escolha é quantos vão neste alvo.
  const opcao = regra?.opcoes?.lista.find((o) => o.chave === escolha)
  const certa = regra?.opcoes ? !!opcao : !escolha || (!!regra?.fica?.conta && /^[1-6]$/.test(escolha))
  const vale = !!regra && !!nome && certa && !sobra.length && /^\d{1,2}$/.test(dt ?? '') && autor.length <= 80
  const { fica } = regra ?? {}
  const comTipo = (g: Golpe): Golpe => (g.doRitual && !g.tipo ? { ...g, tipo: tipoDoRitual(id, Number(f)) } : g)
  const falha = opcao?.falha ?? regra?.falha
  const perigo: Perigo | null = !vale ? null : {
    nome: opcao ? `${nome} (${opcao.nome})` : nome,
    grupo: 'ritual',
    como: '',
    pericia: opcao?.pericia ?? regra.pericia,
    dt: Number(dt),
    falha: [comTipo(falha ?? {})],
    passa: opcao ? opcao.passa : regra.passa,
    semTesteAntes: !falha,
    lembrete: regra.lembrete,
    ...(fica && {
      repete: { quando: fica.quando, rodadas: fica.conta && escolha ? escolha : fica.dura },
      soQuemFalhou: fica.quem !== 'todos',
      seguidos: fica.seguidos,
      depois: fica.depois && { ...fica.depois, falha: comTipo(fica.depois.falha) },
      ataque: fica.ataque,
      conta: fica.conta,
      eco: fica.eco,
      vinculo: fica.vinculo,
    }),
  }
  if (guardados.size > 500) guardados.clear()
  guardados.set(chave, perigo)
  return perigo
}

/** Criaturas e quem tem afinidade resistem melhor ao próprio elemento e pior ao que o oprime (Livro de Regras, p. 101 a 107). */
export function dadosContraElemento(ritual: string, proprios: string[], oprime: Record<string, string>): number {
  if (proprios.includes(ritual)) return 2
  return proprios.some((e) => oprime[e] === ritual) ? -2 : 0
}
