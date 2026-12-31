// Perigos que não são seres: venenos, doenças, armadilhas, fome, frio, queda... (Livro de Regras, p. 297 a 301;
// Arquivos Secretos 6, p. 76). Só dados de regra, com palavras nossas. Puro, testado no Vitest.
// O que continua valendo depois do primeiro teste fica em `hazards` do agente, até a pessoa se livrar dele.

import { perigoDoEspecial } from './especiais'
import { nomeCondicao } from './condicoes'
import type { Agente } from './esquema'
import type { Numeros } from './habilidadesAutomaticas'
import { mesmoRitual, perigoDoRitual } from './rituaisNoAlvo'

/** `ritual`: o que um ritual deixa no alvo (`rituaisNoAlvo.ts`); fora de `PERIGOS`, vem da própria chave. */
export type GrupoDePerigo = 'veneno' | 'doenca' | 'ambiente' | 'ritual'

/** O que cai em quem falha (ou, em parte, em quem passa). */
export interface Golpe {
  condicoes?: string[]
  dano?: string
  /** Tipo do dano; sem ele, é perda de Vida, que resistência não segura. */
  tipo?: string
  /** Vida a 0 e morrendo. */
  derruba?: boolean
  /** Perde metade da Vida que tem. */
  metadeDaVida?: boolean
  /** Dados de quantas rodadas a condição dura: vira lembrete. */
  dura?: string
  texto?: string
  /** Dano mental além do outro, no mesmo teste. */
  mental?: string
  /** O dano é o que foi rolado para o ritual. */
  doRitual?: boolean
  /** Metade do dano de quem falha. */
  metade?: boolean
  /** Sanidade a 0. */
  zeraSanidade?: boolean
  semResistencia?: boolean
  /** Não deixa com menos de 1 PV. */
  deixaUm?: boolean
  /** Dados de quantas rodadas o alvo some da cena. */
  some?: string
}

export interface Perigo {
  nome: string
  grupo: GrupoDePerigo
  /** Como pega, ou o que é. */
  como: string
  /** Sem ela, não há teste: o golpe da falha é certo. */
  pericia?: 'fortitude' | 'reflexos' | 'vontade' | 'luta'
  dt?: number
  /** Quanto a DT sobe a cada teste já feito. */
  sobe?: number
  /** Um golpe por falha, na ordem; o último vale para as seguintes. */
  falha: Golpe[]
  passa?: Golpe | 'metade'
  /** Volta a cada tanto. `rodadas`: dados de quantas vezes acontece; sem isso, até a pessoa sair dele. */
  repete?: { quando: string; rodadas?: string; /** O primeiro teste decide tudo: depois, só o dano. */ umaVez?: boolean; rodadasSePassar?: string }
  /** Queda: o dano vem da altura. */
  altura?: boolean
  /** O que os estágios da doença mudam nos números. */
  numeros?: (estagio: number, agente: Agente) => Numeros
  /** Vida máxima perdida a cada estágio novo. */
  tiraDoMaximo?: string
  lembrete?: string
  // Só dos rituais.
  /** Ao conjurar, não há teste nem golpe: o ritual só fica no alvo. */
  semTesteAntes?: boolean
  /** Quem passa ao conjurar não fica com ele. */
  soQuemFalhou?: boolean
  /** Testes seguidos que acabam com ele. */
  seguidos?: number
  /** Da segunda vez em diante. */
  depois?: { falha: Golpe; passa?: Golpe }
  /** d20 a menos nos ataques. */
  ataque?: number
  /** Laços: cada teste de Atletismo destrói um, mais um a cada 5 acima da DT. `left` = quantos faltam. */
  conta?: { nome: string; dano?: { dados: number; lados: number; mais: number; tipo: string } }
  /** Turnos de concentração, em que o dano sofrido é somado (em `stage`). */
  eco?: number
  /** Divide com quem conjurou o dano dele. */
  vinculo?: boolean
}

/** Um perigo que ainda vale na ficha. */
export interface PerigoNaFicha {
  key: string
  /** Doença: o estágio. Nos outros: quantas falhas. */
  stage: number
  /** Testes já feitos. */
  tests: number
  /** Doença: testes seguidos em que passou. */
  passes: number
  /** Quantas vezes ainda acontece; null = até sair dele. */
  left: number | null
  /** Vida máxima perdida. */
  lost: number
  /** Condições que vieram dele: saem junto. */
  conditions: string[]
}

const f = (...condicoes: string[]): Golpe => ({ condicoes })
const veneno = (nome: string, como: string, dt: number, falha: Golpe, passa?: Golpe | 'metade', repete?: Perigo['repete']): Perigo => ({ nome, grupo: 'veneno', como, pericia: 'fortitude', dt, falha: [falha], passa, repete })
const lugar = (nome: string, como: string, resto: Omit<Perigo, 'nome' | 'grupo' | 'como'>): Perigo => ({ nome, grupo: 'ambiente', como, ...resto })
const porRodada = 'Próxima rodada'
/** Atributo reduzido, sem passar de zero. */
const menos = (agente: Agente, atributo: 'INT' | 'VIG', quanto: number) => ({ atributosMais: { [atributo]: -Math.max(0, Math.min(quanto, agente.attributes[atributo])) } })

export const PERIGOS: Record<string, Perigo> = {
  // Venenos
  arsenico: veneno('Arsênico', 'Ingestão', 15, { dano: '1d12' }, undefined, { quando: porRodada, rodadas: '1d4' }),
  batracotoxina: veneno('Batracotoxina', 'Contato', 25, f('exausto', 'paralisado', 'asfixiado'), f('exausto')),
  beladona: veneno('Beladona', 'Ferimento', 20, f('fraco')),
  cianeto: veneno('Cianeto de potássio', 'Ingestão', 25, f('inconsciente', 'asfixiado'), f('asfixiado')),
  cloroformio: veneno('Clorofórmio', 'Inalação', 25, f('inconsciente'), { condicoes: ['enjoado'], dura: '1' }),
  curare: veneno('Curare', 'Ferimento', 20, { condicoes: ['imovel'], dura: '1d6' }, { condicoes: ['lento'], dura: '1d6' }),
  estricnina: veneno('Estricnina', 'Ferimento', 25, { dano: '2d12' }, 'metade', { quando: porRodada, rodadas: '2d4' }),
  neurotoxico: veneno('Gás neurotóxico', 'Inalação', 25, f('paralisado'), f('imovel')),
  inseticida: veneno('Inseticida', 'Inalação', 15, f('enjoado')),
  lixo: veneno('Lixo químico', 'Contato', 20, f('debilitado'), f('fraco')),
  'peconha-fraca': veneno('Peçonha fraca', 'Ferimento', 15, { dano: '1d12' }, 'metade'),
  'peconha-potente': veneno('Peçonha potente', 'Ferimento', 20, { dano: '1d12' }, 'metade', { quando: porRodada, rodadas: '1d4' }),
  'peconha-mortal': veneno('Peçonha mortal', 'Ferimento', 25, { derruba: true }, { dano: '10d6' }),
  ricina: veneno('Ricina', 'Inalação', 25, { dano: '4d6' }, { dano: '2d6' }, { quando: porRodada, umaVez: true, rodadasSePassar: '1d4+1' }),
  sonifero: veneno('Sonífero', 'Ingestão', 20, f('inconsciente'), { condicoes: ['enjoado'], dura: '1' }),
  cardiotoxica: veneno('Toxina cardiotóxica', 'Ferimento', 25, { derruba: true }, { metadeDaVida: true }),

  // Doenças: um golpe por estágio
  'febre-hemorragica': { nome: 'Febre hemorrágica', grupo: 'doenca', como: 'Mordida de ratos', pericia: 'fortitude', dt: 15, falha: [f('fraco'), f('debilitado'), { condicoes: ['debilitado'], texto: 'Todo dano de corte, balístico ou de perfuração deixa você sangrando.' }] },
  'mente-embaralhada': {
    nome: 'Mente embaralhada', grupo: 'doenca', como: 'Implantada na mente', pericia: 'vontade', dt: 20,
    falha: [{ texto: '−1 de Intelecto.' }, { texto: 'No começo de cada turno, Intelecto DT 15; se falhar, perde a ação de movimento.' }, { texto: 'Vê qualquer um como ameaça: o mestre conduz o personagem em parte.' }],
    numeros: (_, a) => menos(a, 'INT', 1),
  },
  'putrefacao-acelerada': {
    nome: 'Putrefação acelerada', grupo: 'doenca', como: 'Inalação', pericia: 'fortitude', dt: 20,
    falha: [{ texto: '−1 de Vigor.' }, { texto: '−2 de Vigor e metade do deslocamento (mude à mão).' }, { texto: 'Vigor 0, deslocamento de 1,5 m e uma lesão, que fica mesmo depois da cura.' }],
    numeros: (e, a) => menos(a, 'VIG', e >= 3 ? 99 : e),
  },
  'sangue-quente': {
    nome: 'Sangue quente', grupo: 'doenca', como: 'Contato', pericia: 'fortitude', dt: 15,
    falha: [{ texto: '+1 de Força e de Agilidade.' }, f('confuso'), { condicoes: ['confuso'], texto: 'Vulnerável a todo tipo de dano: ele vem em dobro.' }],
    numeros: () => ({ atributosMais: { FOR: 1, AGI: 1 } }),
  },
  infecticidio: {
    nome: 'Vírus do infecticídio', grupo: 'doenca', como: 'Contato', pericia: 'fortitude', dt: 30, tiraDoMaximo: '2d10',
    falha: [{}, {}, { texto: 'Agora você passa o vírus por contato.' }],
    lembrete: 'Passar só conta para a cura abaixo de 0 °C. Se a Vida máxima chegar a 0, o personagem morre.',
  },

  // Ambiente
  acido: lugar('Ácido', 'Respingo, a cada rodada', { falha: [{ dano: '1d6', tipo: 'Químico' }] }),
  'acido-imersao': lugar('Ácido, corpo inteiro', 'A cada rodada, e mais uma depois de sair', { falha: [{ dano: '10d6', tipo: 'Químico' }] }),
  arame: lugar('Arame farpado', 'Ao atravessar', { falha: [{ dano: '1d6+2', tipo: 'Corte' }] }),
  'armadilha-de-caca': lugar('Armadilha de caça', 'Prende a perna', { pericia: 'reflexos', dt: 20, falha: [{ dano: '4d6', tipo: 'Corte', condicoes: ['lento', 'imovel'], texto: 'Para se soltar, Força DT 15; cada falha tira 1d6 de corte. Lento até curar o dano.' }], passa: 'metade' }),
  calor: lugar('Calor forte', 'Acima de 50 °C, um teste por dia; acima de 60 °C, por minuto', { pericia: 'fortitude', dt: 5, sobe: 5, falha: [{ dano: '1d6', tipo: 'Fogo', texto: 'Só cura fora do calor.' }], repete: { quando: 'Mais um teste' } }),
  frio: lugar('Frio forte', 'Abaixo de −10 °C, um teste por dia; abaixo de −20 °C, por minuto', { pericia: 'fortitude', dt: 5, sobe: 5, falha: [{ dano: '1d6', tipo: 'Frio', texto: 'Só cura fora do frio.' }], repete: { quando: 'Mais um teste' } }),
  choque: lugar('Choque fraco', 'Bateria, soquete', { falha: [{ dano: '1d6', tipo: 'Eletricidade' }] }),
  'choque-baixo': lugar('Choque de tomada', 'Caixa de fusíveis', { falha: [{ dano: '2d8', tipo: 'Eletricidade' }] }),
  'choque-medio': lugar('Choque forte', 'Cerca elétrica, transformador', { falha: [{ dano: '4d10', tipo: 'Eletricidade' }] }),
  raio: lugar('Raio', 'Alta tensão ou tempestade', { falha: [{ dano: '8d12', tipo: 'Eletricidade' }] }),
  descarga: lugar('Armadilha elétrica', 'Quem está a até 3 m; quem disparou não faz o teste', { pericia: 'reflexos', dt: 20, falha: [{ dano: '6d6', tipo: 'Eletricidade' }], passa: 'metade' }),
  fogo: lugar('Fogo', 'Contato com chamas', { pericia: 'reflexos', dt: 15, falha: [{ condicoes: ['em-chamas'], texto: '1d6 de fogo no começo de cada turno, até apagar.' }] }),
  fome: lugar('Fome e sede', 'Um teste por dia, depois do primeiro', { pericia: 'fortitude', dt: 15, sobe: 1, falha: [f('fraco'), f('debilitado'), f('inconsciente'), { texto: 'Quarta falha: o personagem morre.' }], repete: { quando: 'Mais um dia' } }),
  sono: lugar('Noites sem dormir', 'Um teste por dia, depois da primeira noite', { pericia: 'fortitude', dt: 15, sobe: 1, falha: [f('fatigado'), f('exausto'), { condicoes: ['inconsciente'], texto: 'Só acorda depois de 8 horas.' }], repete: { quando: 'Mais um dia' } }),
  fosso: lugar('Fosso camuflado', 'Queda de 3 m', { pericia: 'reflexos', dt: 20, falha: [{ dano: '2d6', tipo: 'Impacto', texto: 'Para escalar de volta, Atletismo DT 20.' }] }),
  fumaca: lugar('Fumaça densa', 'No começo de cada turno', { pericia: 'fortitude', dt: 10, sobe: 1, falha: [{ texto: 'Perde o turno tossindo.' }, { dano: '1d6', texto: 'Perde o turno tossindo.' }], repete: { quando: 'Próximo turno' } }),
  lava: lugar('Lava ou metal derretido', 'A cada rodada, e mais uma depois de sair', { falha: [{ dano: '2d6', tipo: 'Fogo' }] }),
  'lava-imersao': lugar('Lava, corpo inteiro', 'A cada rodada, e mais uma depois de sair', { falha: [{ dano: '20d6', tipo: 'Fogo' }] }),
  queda: lugar('Queda', '1d6 a cada 1,5 m', { altura: true, falha: [{ tipo: 'Impacto' }] }),
  sufocamento: lugar('Sem respirar', 'Depois de tantas rodadas quanto o Vigor', { pericia: 'fortitude', dt: 5, sobe: 5, falha: [{ condicoes: ['inconsciente', 'asfixiado'], dano: '1d6' }], repete: { quando: porRodada } }),
}

export const GRUPOS_DE_PERIGO: { chave: GrupoDePerigo; nome: string }[] = [
  { chave: 'veneno', nome: 'Venenos' },
  { chave: 'doenca', nome: 'Doenças' },
  { chave: 'ambiente', nome: 'Ambiente' },
]

/** O perigo da chave: da tabela ou de um ritual. */
export const perigoDe = (chave: string): Perigo | undefined => (Object.hasOwn(PERIGOS, chave) ? PERIGOS[chave] : (perigoDoRitual(chave) ?? perigoDoEspecial(chave) ?? undefined))

/** O teste da vez: dos laços, sai-se com Atletismo. */
export const periciaDoPerigo = (p: Perigo, e?: PerigoNaFicha): string | undefined => (p.conta && e ? 'atletismo' : p.pericia)

/** Os que ainda valem, com o novo no lugar do mesmo. */
export const trocarPerigo = (lista: PerigoNaFicha[], chave: string, fica: PerigoNaFicha | null): PerigoNaFicha[] => [...lista.filter((e) => !mesmoRitual(e.key, chave)), ...(fica ? [fica] : [])]

/** Os que afogam ou queimam depois da primeira falha não pedem outro teste: o dano é certo. */
const semNovoTeste = (chave: string, p: Perigo, e: PerigoNaFicha) => !!p.repete?.umaVez || (chave === 'sufocamento' && e.stage > 0)

/** A DT do próximo teste; null = não há teste. */
export function dtDoPerigo(chave: string, e?: PerigoNaFicha): number | null {
  const p = perigoDe(chave)
  if (!p?.pericia || (e && semNovoTeste(chave, p, e)) || (!e && p.semTesteAntes) || p.ataque) return null
  return p.dt! + (p.sobe ?? 0) * (e?.tests ?? 0)
}

/** Dados da queda: 1d6 a cada 1,5 m, até 40; na água, conta 6 m a menos. */
export const dadosDaQueda = (metros: number, agua: boolean) => Math.max(0, Math.min(40, Math.floor(metros / 1.5) - (agua ? 4 : 0)))

export interface DepoisDoTeste {
  /** Como o perigo fica na ficha; null = acabou. */
  fica: PerigoNaFicha | null
  golpe: Golpe | null
  metade: boolean
  /** Doença que acabou de piorar: tira do máximo. */
  tiraDoMaximo?: string
  /** Condições do estágio de antes que este troca. */
  saem: string[]
  curou: boolean
}

const novo = (key: string): PerigoNaFicha => ({ key, stage: 0, tests: 0, passes: 0, left: null, lost: 0, conditions: [] })

/** O que acontece depois do teste (ou sem ele, com `passou` false). `rolar` sorteia os dados das rodadas. */
export function enfrentar(chave: string, antes: PerigoNaFicha | undefined, passou: boolean, rolar: (dados: string) => number, margem = 0): DepoisDoTeste {
  const p = perigoDe(chave)!
  const e: PerigoNaFicha = antes ? { ...antes, conditions: [...antes.conditions] } : novo(chave)
  e.tests++
  const nada: DepoisDoTeste = { fica: null, golpe: null, metade: false, saem: [], curou: false }

  if (p.grupo === 'ritual') return enfrentarRitual(p, e, !antes, passou, rolar, margem)
  if (p.grupo === 'doenca') {
    if (passou) {
      e.passes++
      const curou = !antes || e.passes >= 2
      return { ...nada, fica: curou ? null : e, saem: curou ? e.conditions : [], curou }
    }
    e.passes = 0
    const antesDele = e.conditions
    // Do terceiro em diante o estágio é o mesmo, mas o que tira do máximo continua.
    e.stage = Math.min(3, e.stage + 1)
    const golpe = p.falha[e.stage - 1]
    const ficam = golpe.condicoes ?? []
    return { ...nada, fica: e, golpe, tiraDoMaximo: p.tiraDoMaximo, saem: antesDele.filter((c) => !ficam.includes(c)) }
  }

  // Quem já sabe se passou no primeiro teste segue com o mesmo golpe.
  const caiu = p.repete?.umaVez && antes ? antes.stage > 0 : !passou
  // Na fumaça, só falhas seguidas somam.
  if (caiu) e.stage++
  else if (chave === 'fumaca') e.stage = 0
  const golpe = caiu ? p.falha[Math.min(e.stage, p.falha.length) - 1] : p.passa === 'metade' ? { ...p.falha[0], condicoes: undefined, texto: undefined } : (p.passa ?? null)
  if (p.repete) {
    if (!antes) {
      const rodadas = caiu ? p.repete.rodadas : (p.repete.rodadasSePassar ?? p.repete.rodadas)
      e.left = rodadas ? rolar(rodadas) : null
    }
    if (e.left !== null) e.left--
  }
  const fica = p.repete && e.left !== 0 ? e : null
  return { ...nada, fica, golpe, metade: !caiu && p.passa === 'metade', saem: caiu && golpe?.condicoes ? e.conditions.filter((c) => !golpe.condicoes!.includes(c)) : [] }
}

function enfrentarRitual(p: Perigo, e: PerigoNaFicha, primeiro: boolean, passou: boolean, rolar: (dados: string) => number, margem: number): DepoisDoTeste {
  const depois = (fica: PerigoNaFicha | null, golpe: Golpe | null | undefined, saem: string[] = []): DepoisDoTeste => ({ fica, golpe: golpe ?? null, metade: !!golpe?.metade, saem, curou: false })
  // Metade é do dano de quem falha.
  const comDano = (golpe: Golpe | undefined, falha: Golpe): Golpe | undefined => (golpe?.metade ? { ...golpe, dano: falha.dano, tipo: falha.tipo, mental: falha.mental, doRitual: falha.doRitual } : golpe)
  if (primeiro) {
    const fica = p.repete && !(passou && p.soQuemFalhou && !p.semTesteAntes) ? e : null
    if (fica && p.repete!.rodadas) e.left = rolar(p.repete!.rodadas)
    return depois(fica, p.semTesteAntes ? null : passou ? comDano(p.passa as Golpe, p.falha[0]) : p.falha[0])
  }
  if (p.conta) {
    if (!passou) return depois(e, null)
    const quebrou = Math.min(e.left ?? 1, 1 + Math.floor(Math.max(0, margem) / 5))
    e.left = (e.left ?? 1) - quebrou
    const { dano } = p.conta
    const golpe: Golpe = { texto: `destrói ${quebrou} ${p.conta.nome}${quebrou > 1 ? 's' : ''}`, ...(dano && { dano: `${quebrou * dano.dados}d${dano.lados}+${quebrou * dano.mais}`, tipo: dano.tipo }) }
    return e.left ? depois(e, golpe) : depois(null, golpe, e.conditions)
  }
  const { falha, passa } = p.depois ?? { falha: p.falha[0], passa: p.passa as Golpe | undefined }
  e.passes = passou ? e.passes + 1 : 0
  if (e.left !== null) e.left--
  const acabou = (!!p.seguidos && e.passes >= p.seguidos) || e.left === 0 || !!p.eco
  return depois(acabou ? null : e, passou ? comDano(passa, falha) : falha, passou || acabou ? e.conditions : [])
}

/** O que os perigos que ainda valem mudam nos números da ficha. */
export function numerosDosPerigos(agente: Agente): { nome: string; numeros: Numeros }[] {
  return agente.hazards.flatMap((e) => {
    const p = perigoDe(e.key)
    return p?.numeros && e.stage > 0 ? [{ nome: p.nome, numeros: p.numeros(e.stage, agente) }] : []
  })
}

/** Vida máxima que as doenças tiraram. */
export const vidaTiradaPelosPerigos = (agente: Pick<Agente, 'hazards'>) => agente.hazards.reduce((t, e) => t + e.lost, 0)

/** O que lembrar na ficha: "Estágio 2 · Confuso". */
export function resumoDoPerigo(e: PerigoNaFicha): string {
  const p = perigoDe(e.key)
  if (!p) return ''
  if (p.grupo === 'ritual') {
    return [
      p.ataque ? `${p.ataque}d20 nos ataques`.replace('-', '−') : '',
      p.conta ? `${e.left} ${p.conta.nome}${e.left === 1 ? '' : 's'}` : e.left !== null ? `Mais ${e.left} ${e.left === 1 ? 'rodada' : 'rodadas'}` : '',
      p.eco ? (e.passes ? `Concentrado: ${e.stage} de dano guardado` : 'Espera a concentração de quem conjurou') : '',
      p.vinculo ? 'Divide o dano de quem conjurou' : '',
      p.seguidos === 2 ? (e.passes ? 'Falta passar em mais um teste' : 'Dois testes seguidos acabam com ele') : '',
      p.lembrete?.replace(/\.$/, ''),
    ].filter(Boolean).join(' · ')
  }
  if (p.grupo === 'doenca') return [`Estágio ${e.stage}`, p.falha[e.stage - 1]?.texto, e.lost ? `−${e.lost} de Vida máxima.` : '', e.passes ? 'Falta passar em mais um teste.' : ''].filter(Boolean).join(' · ')
  return [e.left === null ? 'Até sair dele' : `Mais ${e.left} ${e.left === 1 ? 'rodada' : 'rodadas'}`, e.stage > 1 && !p.repete?.umaVez ? `${e.stage} falhas` : ''].filter(Boolean).join(' · ')
}

/** O que cai em quem falha ou passa: "1d12 de Vida; fraco". */
function resumoDoGolpe(g: Golpe): string {
  return [
    g.derruba ? '0 de Vida e morrendo' : '',
    g.metadeDaVida ? 'perde metade da Vida' : '',
    g.zeraSanidade ? '0 de Sanidade' : '',
    g.metade ? 'metade do dano' : g.doRitual ? 'o dano do ritual' : '',
    g.some ? `fora da cena por ${g.some} ${g.some === '1' ? 'rodada' : 'rodadas'}` : '',
    g.dano ? `${g.dano} de ${g.tipo ? g.tipo.toLowerCase() : 'Vida'}` : '',
    g.mental ? `${g.mental} de mental` : '',
    (g.condicoes ?? []).map((c) => nomeCondicao(c).toLowerCase()).join(', ') + (g.dura ? ` por ${g.dura} ${g.dura === '1' ? 'rodada' : 'rodadas'}` : ''),
    g.texto,
  ].filter(Boolean).join('; ')
}

const comPonto = (t: string) => t.replace(/\.?$/, '.')

/** O que o perigo faz, em linhas de título e texto. */
export function descreverPerigo(p: Perigo): [string, string][] {
  if (p.altura) return []
  if (p.grupo === 'ritual') {
    const linhas: [string, Golpe | undefined][] = [...(p.semTesteAntes ? [] : ([['Falhou', p.falha[0]], ['Passou', p.passa as Golpe | undefined]] as [string, Golpe | undefined][])), ...(p.depois ? ([['Depois, se falhar', p.depois.falha], ['Depois, se passar', p.depois.passa]] as [string, Golpe | undefined][]) : [])]
    return [...linhas.flatMap(([t, g]): [string, string][] => (g ? [[t, comPonto(resumoDoGolpe(g))]] : [])), ...(p.repete ? [[p.depois || p.conta ? 'Novo teste' : 'Fica', `${p.repete.quando}.`] as [string, string]] : [])]
  }
  const nome = (i: number) => (p.grupo === 'doenca' ? `Estágio ${i + 1}` : p.falha.length > 1 ? `${i + 1}ª falha` : p.pericia ? 'Falhou' : 'Efeito')
  return [
    ...p.falha.map((g, i): [string, string] => [nome(i), comPonto([p.tiraDoMaximo ? `−${p.tiraDoMaximo} de Vida máxima` : '', resumoDoGolpe(g)].filter(Boolean).join('; '))]),
    ...(p.passa ? [['Passou', p.passa === 'metade' ? 'Metade.' : comPonto(resumoDoGolpe(p.passa))] as [string, string]] : []),
    ...(p.repete?.rodadas ? [['Dura', `${p.repete.rodadas} rodadas, com um teste em cada.`] as [string, string]] : []),
    ...(p.repete?.umaVez ? [['Dura', `Quem falha, até a cura; quem passa, ${p.repete.rodadasSePassar} rodadas.`] as [string, string]] : []),
    ...(p.grupo === 'doenca' ? [['Cura', 'Um teste no fim de cada cena: dois seguidos curam.'] as [string, string]] : []),
  ]
}

/** Os que se passam numa arma: de contato ou de ferimento. */
export const venenosDeArma = () => Object.entries(PERIGOS).filter(([, p]) => p.grupo === 'veneno' && (p.como === 'Contato' || p.como === 'Ferimento')).sort(([, a], [, b]) => a.nome.localeCompare(b.nome, 'pt-BR'))

/** O veneno viaja no detalhe da rolagem, porque o documento dela não aceita campo novo. */
export const escreverVeneno = (chave: string) => `Veneno: ${PERIGOS[chave]?.nome}`
export function lerVeneno(detalhe: string): string | undefined {
  const nome = /(?:^| · )Veneno: ([^·]+?)(?: · |$)/.exec(detalhe)?.[1]
  return nome && venenosDeArma().find(([, p]) => p.nome === nome)?.[0]
}
