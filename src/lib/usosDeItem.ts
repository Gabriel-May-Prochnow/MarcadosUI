// O que acontece ao usar um item: curar, dar PE, valer na cena, ajudar num teste, explodir (puro, testado).
// Quem mexe na ficha é `usarDoItem`, em `rolagens.ts`. O que gasta PE por maldição continua em `gasto.ts`.
// Livro de Regras, p. 63 a 66 e 148 a 151; Sobrevivendo ao Horror, p. 40 a 45 e 58 a 61; Arquivos Secretos 1, 2, 4, 5, 6 e 7.

import { semAcento } from './agentes'
import { calcular } from './calculos'
import { usosDoDrone } from './drones'
import { achar } from './efeitoRolagem'
import type { Agente, Item } from './esquema'
import type { Atributo } from './regras'

export interface UsoDoItem {
  id: string
  rotulo: string
  /** Lembrete curto, no aviso. */
  dica: string
  /** PE que custa. */
  custo?: number
  dados?: string
  /** Para onde vai o que os dados dão. `vida` = Vida temporária, `pe` = PE recuperados, `leitura` = o bônus de ler no interlúdio. */
  da?: 'pv' | 'vida' | 'pe' | 'tempPe' | 'san' | 'leitura'
  /** Serve também a outra pessoa: o aviso oferece "Em mim". */
  outra?: boolean
  /** Explosivo ou droga: dano em quem está na área. */
  dano?: { tipos: string[]; chave: 'fortitude' | 'reflexos'; dt: number }
  /** Condições que tira de quem usa. */
  tira?: string[]
  /** Efeito que fica até o fim da cena (`efeitosDeCena.ts`). */
  cena?: string
  /** Teste que vem depois. `acaba`: na falha, o item se perde. */
  teste?: { pericia: string; bonus?: number; dt?: number; acaba?: boolean }
  /** Gasta uma unidade. */
  gasta?: boolean
  /** Outro item gasto junto. */
  junto?: string
  /** Conta no dia: o teste fica mais difícil a cada uso. */
  conta?: boolean
  /** Muda o que o item guarda. `guarda`: tira da Vida e soma aqui; `solta`: devolve tudo. */
  carga?: 'guarda' | 'solta' | 'mais' | 'menos' | 'bateria' | 'recarrega'
}

/** Bateria: na primeira vez em cada cena, um dado que diminui a cada uso; no 1, ela acaba (opção, Sobrevivendo ao Horror, p. 39). */
const COM_BATERIA = ['celular', 'notebook', 'lanterna-tatica', 'lanterna-reveladora', 'oculos-de-visao-noturna', 'equipamento-de-escuta']
export const SEM_BATERIA = 99
export const temBateria = (item: Item) => COM_BATERIA.includes(item.catalogId) || (!item.weapon && /\b(lanterna|celular|notebook|tablet|radio|walkie)\b/.test(semAcento(item.name)))
export function dadoDaBateria(item: Item): string {
  const passos = temMod(item, 'acessorio-bateria-potente') ? Math.floor(item.charge / 2) : item.charge
  return `1d${Math.max(4, 12 - 2 * passos)}`
}

const LIMITES = (agente: Agente) => agente.peLimitOverride ?? (agente.nex >= 99 ? 20 : Math.max(1, Math.floor(agente.nex / 5)))
/** "DT Agi": 10, mais o limite de PE por turno, mais o atributo. Perito em Explosivos soma o Intelecto. */
function dtDe(agente: Agente, atributo: Atributo, explosivo = false): number {
  const { atributos } = calcular(agente)
  return 10 + LIMITES(agente) + atributos[atributo] + (explosivo && achar(agente, 'perito em explosivos') ? atributos.INT : 0)
}

interface Explosivo {
  nome: string
  dados: string
  tipos: string[]
  chave: 'fortitude' | 'reflexos'
  atributo: Atributo | number
  dica: string
}
export const EXPLOSIVOS: Record<string, Explosivo> = {
  'granada-de-fragmentacao': { nome: 'Granada de fragmentação', dados: '8d6', tipos: ['Perfuração'], chave: 'reflexos', atributo: 'AGI', dica: 'Raio de 6 m' },
  'granada-incendiaria': { nome: 'Granada incendiária', dados: '6d6', tipos: ['Fogo'], chave: 'reflexos', atributo: 'AGI', dica: 'Raio de 6 m; quem falha fica em chamas' },
  'granada-de-pem': { nome: 'Granada de PEM', dados: '6d6', tipos: ['Impacto'], chave: 'fortitude', atributo: 'AGI', dica: 'Raio de 18 m, só em criaturas de Energia; quem falha fica paralisado por 1 rodada' },
  dinamite: { nome: 'Dinamite', dados: '8d6', tipos: ['Impacto', 'Fogo'], chave: 'reflexos', atributo: 'AGI', dica: 'Raio de 6 m; quem falha fica em chamas' },
  'explosivo-plastico': { nome: 'Explosivo plástico', dados: '16d6', tipos: ['Impacto'], chave: 'reflexos', atributo: 'INT', dica: 'Raio de 3 m' },
  'mina-antipessoal': { nome: 'Mina antipessoal', dados: '12d6', tipos: ['Perfuração'], chave: 'reflexos', atributo: 'INT', dica: 'Cone de 6 m' },
  'galao-vermelho': { nome: 'Galão vermelho', dados: '12d6', tipos: ['Fogo'], chave: 'reflexos', atributo: 25, dica: 'Raio de 6 m; quem falha fica em chamas, e o chão queima 1d6 por rodada' },
  'as04-granada-ctrl-c-ctrl-v': { nome: 'Granada Ctrl+C Ctrl+V', dados: '8d6', tipos: ['Energia'], chave: 'reflexos', atributo: 'AGI', dica: 'Raio de 6 m. Role 1d4: par explode de novo, até a quarta vez' },
  'as04-granada-de-gas-lacrimogeneo': { nome: 'Granada de gás lacrimogêneo', dados: '4d6', tipos: ['Químico'], chave: 'fortitude', atributo: 'AGI', dica: 'Raio de 6 m; quem falha fica enjoado até o fim da cena' },
}
export const dtDoExplosivo = (agente: Agente, x: Explosivo) => (typeof x.atributo === 'number' ? x.atributo : dtDe(agente, x.atributo, true))

/** Remédios que só ajudam no próximo teste. */
const AJUDAM: Record<string, { pericia: string; contra: string; tira?: string[] }> = {
  antibiotico: { pericia: 'fortitude', contra: 'doença' },
  antidoto: { pericia: 'fortitude', contra: 'veneno. O feito para o veneno certo o remove' },
  'anti-histaminico': { pericia: 'fortitude', contra: 'alergia' },
  antiemetico: { pericia: 'fortitude', contra: 'ficar enjoado, até o fim da cena', tira: ['enjoado'] },
  broncodilatador: { pericia: 'fortitude', contra: 'ficar asfixiado ou fatigado, até o fim do dia' },
  coagulante: { pericia: 'fortitude', contra: 'continuar sangrando, até o fim do dia' },
}

const temMod = (item: Item, id: string) => item.mods.some((m) => m.catalogId === id)
const soma = (base: string, ...mais: (string | number | false | undefined)[]) => [base, ...mais.filter(Boolean)].join('+')

export function usosDoItem(agente: Agente, item: Item): UsoDoItem[] {
  const { INT } = agente.attributes
  const id = item.catalogId
  const forte = temMod(item, 'as06-potencializador-quimico')
  const doutor = !!achar(agente, 'doutor em emergencias')
  const medicinal = achar(agente, 'tecnica medicinal') && INT > 0 ? INT : 0
  const cura = (dados: string) => soma(dados, medicinal, doutor && '1d8', forte && '2d8')
  const lista: UsoDoItem[] = usosDoDrone(agente, item)

  const explosivo = EXPLOSIVOS[id]
  if (explosivo) {
    const dt = dtDoExplosivo(agente, explosivo)
    lista.push({ id: 'explodir', rotulo: `Explodir ${explosivo.dados}`, dados: explosivo.dados, dano: { tipos: explosivo.tipos, chave: explosivo.chave, dt }, dica: explosivo.dica, gasta: true })
  }
  const ajuda = AJUDAM[id]
  if (ajuda) {
    const bonus = forte ? 10 : 5
    lista.push({ id: 'usar', rotulo: `Usar: +${bonus} num teste`, dica: `+${bonus} no teste contra ${ajuda.contra}`, tira: ajuda.tira, teste: { pericia: ajuda.pericia, bonus }, outra: true, gasta: true })
  }
  switch (id) {
    case 'cicatrizante':
      lista.push({ id: 'usar', rotulo: `Curar ${cura('2d8+2')}`, dica: 'Em você ou em alguém ao lado', dados: cura('2d8+2'), da: 'pv', outra: true, gasta: true })
      break
    case 'as02-bandagem': {
      const alcool = agente.inventory.items.find((i) => i.catalogId === 'as02-dose-de-alcool')
      lista.push({ id: 'usar', rotulo: `Curar ${cura('2d4+2')}`, dica: 'Tira também sangrando', dados: cura('2d4+2'), da: 'pv', tira: ['sangrando'], outra: true, gasta: true })
      if (alcool) lista.push({ id: 'alcool', rotulo: `Com álcool: ${cura('2d8+2')}`, dica: 'Gasta também a dose de álcool. Tira sangrando', dados: cura('2d8+2'), da: 'pv', tira: ['sangrando'], outra: true, gasta: true, junto: alcool.id })
      break
    }
    case 'anti-inflamatorio': {
      const dados = soma('1d8+2', doutor && '1d8', forte && '2d8')
      lista.push({ id: 'usar', rotulo: `${dados} de Vida temp.`, dica: '', dados, da: 'vida', outra: true, gasta: true })
      break
    }
    case 'alimento-energetico':
      lista.push({ id: 'usar', rotulo: 'Recuperar 1d4 PE', dica: '', dados: '1d4', da: 'pe', gasta: true })
      break
    case 'antitermico':
      lista.push({ id: 'usar', rotulo: 'Usar: novo teste', dica: 'Um novo teste contra uma condição mental. Uma vez por cena', teste: { pericia: 'vontade' }, outra: true, gasta: true })
      break
    case 'as02-incenso':
      lista.push({ id: 'usar', rotulo: 'Queimar: 1d4 PE', dica: 'Uma ação de interlúdio, para todos da cena. Uma vez por dia', dados: '1d4', da: 'pe', gasta: true })
      break
    case 'as02-pedra-de-amolar':
      lista.push({ id: 'usar', rotulo: 'Amolar: +1d4 na cena', dica: 'Uma ação de interlúdio. Vale na primeira cena em que a arma for usada', cena: 'item:amolada' })
      break
    case 'as05-larva-da-furia':
      lista.push({ id: 'usar', rotulo: 'Engolir', dica: 'Acaba se você passar uma rodada sem atacar nem ser atacado', cena: 'item:larva', gasta: true })
      break
    case 'as07-pe-de-coelho':
      lista.push({ id: 'usar', rotulo: 'Soprar: +1d4 na cena', dica: 'Uma vez por cena', cena: 'item:pe-de-coelho' })
      break
    case 'as01-rubra':
      lista.push({ id: 'usar', rotulo: 'Usar: +10 de Vida temp.', dica: 'Precisa de uma ferida aberta. Vontade DT 15, mais 2 por dose depois da primeira: na falha, insano por 1d3 rodadas', dados: '10', da: 'vida', cena: 'item:rubra', teste: { pericia: 'vontade', dt: 15 }, gasta: true })
      break
    case 'as06-aplicador-de-adrenalina': {
      const dados = soma('2d8+2', doutor && '1d8', forte && '2d8')
      lista.push({ id: 'usar', rotulo: `Usar: ${dados} de Vida temp.`, dica: '', dados, da: 'vida', cena: 'item:adrenalina', outra: true, gasta: true })
      break
    }
    case 'injecao-de-lodo':
      lista.push({ id: 'usar', rotulo: 'Injetar', dica: 'Vulnerável a dano balístico e de Energia até o fim da cena', cena: 'item:lodo', gasta: true })
      break
    case 'perola-de-sangue':
      lista.push({ id: 'usar', rotulo: 'Absorver', dica: 'No fim da cena, Fortitude DT 20', cena: 'item:perola', gasta: true })
      break
    case 'coracao-pulsante':
      lista.push({ id: 'usar', rotulo: 'Espremer', dica: 'Reduza o dano sofrido à metade', teste: { pericia: 'fortitude', dt: 15 + 5 * item.usesToday, acaba: true }, conta: true })
      break
    case 'cranio-espiral':
      lista.push({ id: 'usar', rotulo: 'Ativar', dica: 'Uma ação padrão a mais. Na falha, você envelhece 1d4 anos e não usa mais hoje', teste: { pericia: 'vontade', dt: 15 + 5 * item.usesToday }, conta: true })
      break
    case 'ampulheta-do-tempo-sofrido':
      if (!item.usesToday) lista.push({ id: 'usar', rotulo: 'Girar', custo: 5, dica: 'Uma ação de interlúdio à escolha, agora. Só de novo depois de gastar uma ação de interlúdio para devolver o tempo', conta: true })
      break
    case 'pergaminho-da-pertinacia':
      lista.push({ id: 'usar', rotulo: 'Usar: +5 PE temp.', dica: '', dados: '5', da: 'tempPe', teste: { pericia: 'ocultismo', dt: 15 + 5 * item.usesToday, acaba: true }, conta: true })
      break
    case 'centrifugador-existencial':
      lista.push({ id: 'usar', rotulo: 'Girar', custo: 3, dica: 'Um turno a mais no fim da rodada. Na falha, metade dos atributos', teste: { pericia: 'ocultismo', dt: 15 + 5 * item.usesToday }, conta: true })
      break
    case 'frasco-de-lodo':
      lista.push({ id: 'recente', rotulo: 'Ferida recente: 6d8+20', dica: 'Ferida de até uma rodada atrás', dados: '6d8+20', da: 'pv', outra: true, gasta: true })
      lista.push({ id: 'antiga', rotulo: 'Ferida antiga: 3d8+10', dica: 'Role um dado antes: par cura; ímpar causa o mesmo em dano de Morte', dados: '3d8+10', da: 'pv', outra: true, gasta: true })
      break
    case 'frasco-de-vitalidade':
      if (item.charge) lista.push({ id: 'beber', rotulo: `Beber: ${item.charge} de Vida`, dica: '', dados: String(item.charge), da: 'pv', carga: 'solta', teste: { pericia: 'fortitude', dt: 20 } })
      else lista.push({ id: 'encher', rotulo: 'Encher com 20 de Vida', dica: 'Leva 1 minuto', carga: 'guarda' })
      break
    case 'repositorio-do-fracasso':
      if (item.charge < 6) lista.push({ id: 'carga', rotulo: '+1 carga', dica: '', carga: 'mais' })
      if (item.charge) lista.push({ id: 'gastar', rotulo: `Gastar carga (${item.charge}): 1d4 PE`, dica: '−1 em Vontade até o próximo interlúdio', dados: '1d4', da: 'pe', carga: 'menos' })
      break
    case 'taser':
      lista.push({ id: 'usar', rotulo: temMod(item, 'acessorio-bateria-potente') ? 'Rolar 1d8' : 'Rolar 1d6', dica: 'Quem falha fica atordoado por uma rodada', dados: temMod(item, 'acessorio-bateria-potente') ? '1d8' : '1d6', dano: { tipos: ['Eletricidade'], chave: 'fortitude', dt: dtDe(agente, 'AGI') + (temMod(item, 'acessorio-bateria-potente') ? 5 : 0) } })
      break
  }
  if (temBateria(item)) {
    if (item.charge < SEM_BATERIA) lista.push({ id: 'bateria', rotulo: `Bateria nesta cena: ${dadoDaBateria(item)}`, dica: 'Regra opcional: na primeira vez em que usar na cena', dados: dadoDaBateria(item), carga: 'bateria' })
    if (item.charge) lista.push({ id: 'recarrega', rotulo: item.charge >= SEM_BATERIA ? 'Sem bateria: recarregar' : 'Recarregar', dica: 'Bateria cheia: volta a 1d12', carga: 'recarrega' })
  }
  // Maldição de medicamento: PE junto do remédio, com teste.
  if (temMod(item, 'as06-esforco-espiral')) lista.push({ id: 'espiral', rotulo: 'Esforço Espiral: 1d8+1 PE', dica: 'Junto do medicamento. Na falha, frustrado', dados: '1d8+1', da: 'pe', teste: { pericia: 'fortitude', dt: 20 } })
  if (!agente.optionalRules.determination) return lista
  const comPD = (t: string) => t.replace(/\bPE\b/g, 'PD')
  return lista.map((u) => ({ ...u, rotulo: comPD(u.rotulo), dica: comPD(u.dica) }))
}

/** Quanto do dano o ritual devolve em Vida: Cicatrização cura tudo, Hemofagia, a metade. */
export function curaDoRitual(nome: string): 'tudo' | 'metade' | null {
  const n = semAcento(nome).trim()
  return n === 'cicatrizacao' ? 'tudo' : n === 'hemofagia' ? 'metade' : null
}
