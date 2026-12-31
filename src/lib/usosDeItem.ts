// O que acontece ao usar um item: curar, dar PE, valer na cena, ajudar num teste, explodir (puro, testado).
// Quem mexe na ficha é `usarDoItem`, em `rolagens.ts`. O que gasta PE por maldição continua em `gasto.ts`.
// Livro de Regras, p. 63 a 66 e 148 a 151; Sobrevivendo ao Horror, p. 40 a 45 e 58 a 61; Arquivos Secretos 1, 2, 4, 5, 6 e 7.

import { semAcento } from './agentes'
import { calcular } from './calculos'
import { usosDoDrone } from './drones'
import { itemPorId } from './catalogo'
import { explicacaoDe } from './colinha'
import { condicoesDaFicha, nomeCondicao } from './condicoes'
import { achar, vezes } from './efeitoRolagem'
import { SEMANAS_DA_ARMADURA } from './itensAutomaticos'
import { ITENS_DE_AREA, ITENS_NO_ALVO } from './itensNaMesa'
import { AS_PRESSAS } from './itemNaHora'
import type { Agente, Item } from './esquema'
import { nomePericia, type Atributo } from './regras'

export interface UsoDoItem {
  id: string
  rotulo: string
  /** Lembrete curto, no aviso. */
  dica: string
  /** PE que custa. */
  custo?: number
  dados?: string
  /** Para onde vai o que os dados dão. `vida` = Vida temporária, `pe` = PE recuperados, `leitura` = o bônus de ler no interlúdio.
   * `pvSobra` = Vida, e o que passar do máximo vira temporária; `mental` = dano mental em quem usa. */
  da?: 'pv' | 'pvSobra' | 'vida' | 'pe' | 'tempPe' | 'san' | 'mental' | 'leitura'
  /** O mesmo número, também para estes. */
  tambem?: ('pe' | 'san')[]
  /** Serve também a outra pessoa: o aviso oferece "Em mim". */
  outra?: boolean
  /** Atinge outros: o nome que a mesa procura e como se resiste. */
  naMesa?: { nome: string; resiste: string; dt: number; semTeste?: boolean }
  /** Dá para gastar até tantos PE a mais, cada um com um dado igual a mais. */
  porPe?: number
  /** O que o número quer dizer. `acaba`: o item se perde. */
  diz?: (total: number) => { texto: string; acaba?: boolean }
  /** Dado à parte: até tanto, acontece isto. */
  risco?: { dados: string; ate: number; texto: string; acaba?: boolean }
  /** Quantas vezes o item serve antes de acabar. */
  vezes?: number
  /** Condições que tira de quem usa. */
  tira?: string[]
  /** Efeito que fica até o fim da cena (`efeitosDeCena.ts`). */
  cena?: string
  /** Teste que vem depois. `acaba`: na falha, o item se perde. */
  teste?: { pericia: string; bonus?: number; dt?: number; acaba?: boolean; /** Rola na hora, sem outro toque. */ direto?: boolean; /** O que vai antes do nome da perícia, no lugar do item. */ nome?: string; /** Na falha, explode na mesa com este nome. */ explode?: string }
  /** Gasta uma unidade. */
  gasta?: boolean
  /** O segundo efeito, num botão depois do primeiro. */
  segue?: UsoDoItem
  /** Vale mesmo depois de o item acabar. */
  solto?: boolean
  /** Outro item gasto junto, ou no lugar dele. */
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
/** "DT Agi": 10, mais o limite de PE por turno, mais o atributo. Perito em Explosivos soma o Intelecto; Fogo Amigo dá esse poder ou dobra o que ele soma. */
function dtDe(agente: Agente, atributo: Atributo, explosivo = false): number {
  const { atributos } = calcular(agente)
  return 10 + LIMITES(agente) + atributos[atributo] + (explosivo ? atributos.INT * Math.min(2, vezes(agente, 'perito em explosivos') + vezes(agente, 'fogo amigo')) : 0)
}

/** Os explosivos do livro, que o Perito em Explosivos e o Granadeiro Blaster melhoram. */
export const EXPLOSIVOS = ['granada-de-fragmentacao', 'granada-incendiaria', 'granada-de-pem', 'dinamite', 'explosivo-plastico', 'mina-antipessoal', 'galao-vermelho', 'as04-granada-ctrl-c-ctrl-v', 'as04-granada-de-gas-lacrimogeneo', 'granada-de-atordoamento', 'granada-de-fumaca', 'granada-de-gas-sonifero', 'as04-granada-de-tinta']

/** A DT do item na mesa. Só a de atributo conta o que a pessoa sabe. */
export function dtDoItemNaMesa(agente: Agente, id: string, x: { dt: Atributo | number | null; mais?: number }): number {
  if (typeof x.dt === 'number') return x.dt
  const potente = id === 'taser' && agente.inventory.items.some((i) => i.catalogId === 'taser' && temMod(i, 'acessorio-bateria-potente'))
  return dtDe(agente, x.dt ?? 'AGI', EXPLOSIVOS.includes(id)) + (x.mais ?? 0) + (potente ? 5 : 0)
}

/** "8d6 Fogo; fica em-chamas": os dados que a ficha rola. */
const dadosDasPartes = (partes = '') => /^\d+d\d+(?=\D)/.exec(partes)?.[0]
const NOME_DO_TESTE = { fort: 'fortitude', ref: 'reflexos', von: 'vontade' } as const
/** Como quem é atingido resiste: "Reflexos DT 22 reduz à metade". */
export function comoResiste(partes: string, dt: number): string {
  const m = /\b(fort|ref|von) (?:DT|\d+)(?: (metade|anula))?/.exec(partes)
  return m ? `${nomePericia(NOME_DO_TESTE[m[1] as keyof typeof NOME_DO_TESTE])} DT ${dt} ${m[2] === 'metade' ? 'reduz à metade' : m[2] ? 'evita' : 'evita a condição'}` : 'Sem teste para resistir'
}

/** Só ajudam num teste, sem gastar. */
const TESTES: Record<string, [rotulo: string, pericia: string, bonus: number, dt?: number][]> = {
  arpeu: [['Prender', 'pontaria', 0, 15], ['Subir', 'atletismo', 5]],
  corda: [['Subir ou descer', 'atletismo', 5]],
  binoculos: [['Ver de longe', 'percepcao', 5]],
  'equipamento-de-sobrevivencia': [['Acampar ou se guiar', 'sobrevivencia', 5]],
  'mascara-de-gas': [['Respirar', 'fortitude', 10]],
  'traje-hazmat': [['Contra o ambiente', 'fortitude', 5]],
  'traje-de-mergulho': [['Contra o ambiente', 'fortitude', 5]],
  'traje-espacial': [['Contra o ambiente', 'fortitude', 10]],
  'ligacao-direta-infernal': [['Dirigir', 'pilotagem', 5]],
  'teclado-de-conexao-neural': [['Invadir o sistema', 'tecnologia', 10]],
  'veiculo-energizado': [['Atravessar', 'pilotagem', 0, 25]],
  'mina-antipessoal': [['Instalar', 'tatica', 0, 15]],
  'as09-ariete-portatil': [['Arrombar', 'atletismo', 10]],
  'as09-boroscopio-articulado': [['Olhar pela fresta', 'percepcao', 0], ['Achar pistas', 'investigacao', 0]],
}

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

function usosDaArea(agente: Agente, item: Item): UsoDoItem[] {
  const id = item.catalogId
  const x = ITENS_DE_AREA[id]
  const dt = dtDoItemNaMesa(agente, id, x)
  const { area } = x
  const naMesa = { nome: x.nome, resiste: comoResiste(area.partes ?? area.botao?.partes ?? '', dt), dt, ...(x.dt === null && { semTeste: true }) }
  const dica = `${area.cone ? 'Cone' : area.linha ? 'Linha' : 'Raio'} de ${String(area.raio + (area.partes && EXPLOSIVOS.includes(id) && achar(agente, 'fogo amigo') ? 6 : 0)).replace('.', ',')} m`
  if (id === 'bateria-reversa') return []
  if (id === 'as07-sal-dourado') return [
    { id: 'linha', rotulo: 'Linha numa porta', dica: 'Só criaturas de Energia com VD 80 ou menos', naMesa, vezes: 3 },
    { id: 'circulo', rotulo: 'Círculo: gasta tudo', dica: 'Só criaturas de Energia com VD 80 ou menos', naMesa, gasta: true },
  ]
  if (id === 'as03-gaiola-do-corvo') return [{ id: 'area', rotulo: 'Abrir a gaiola', dica, naMesa }]
  if (!EXPLOSIVOS.includes(id)) {
    const [rotulo, custo] = { 'estrepes-saco': ['Espalhar', 0], 'faixa-de-pregos': ['Estender', 0], 'amarras-de-elemento': ['Armadilha', achar(agente, 'ferramentas paranormais') ? 0 : 2] }[id] as [string, number] | undefined ?? ['Arremessar', 0]
    return [{ id: 'area', rotulo, custo, dica, naMesa, gasta: id === 'estrepes-saco' || id === 'amarras-de-elemento' }]
  }
  const dados = dadosDasPartes(area.partes)
  const porPe = dados && achar(agente, 'agite antes de usar') ? Math.max(0, agente.attributes.INT) : 0
  const risco = item.name.endsWith(AS_PRESSAS) ? { dados: '1d100', ate: 25, texto: 'Explodiu na sua mão! Leve a área até você' } : undefined
  const base = { dica: temMod(item, 'as04-programada') ? `${dica}. Diga em quantos turnos explode` : dica, naMesa, porPe, risco, gasta: true }
  const usos: UsoDoItem[] = [{ ...base, id: 'explodir', rotulo: dados ? `Explodir ${dados}` : 'Arremessar', dados }]
  if (!achar(agente, 'memoria muscular')) return usos
  // Memória Muscular: o que a própria pessoa fez causa o dobro dos dados.
  const dobro = dados?.replace(/^\d+/, (n) => String(2 * Number(n)))
  if (dobro) usos.push({ ...base, id: 'autoral', rotulo: `Autoral: ${dobro}`, dados: dobro })
  usos.push({ ...base, id: 'autoral-rapido', rotulo: 'Autoral, com movimento', custo: 4, dados: dobro })
  return usos
}

const NO_ALVO: Record<string, Partial<UsoDoItem>> = {
  taser: { vezes: 2 },
  'as09-pistola-taser': { rotulo: 'Choque: acertou' },
  'spray-de-pimenta': { rotulo: 'Borrifar', vezes: 2 },
  'lanterna-tatica': { rotulo: 'Mirar nos olhos' },
  'pistola-de-dardos': { rotulo: 'Dardo acertou', vezes: 2 },
  'amarras-de-elemento': { rotulo: 'Laçar', custo: 1 },
  'tela-do-pesadelo': { rotulo: 'Ativar', custo: 2 },
  'camera-obscura': { rotulo: 'Fotografar', custo: 1 },
  'camera-de-aura-paranormal': { rotulo: 'Fotografar alguém', custo: 1 },
  'as01-arpao-do-pescador': { rotulo: 'Ficou no alvo' },
  'as02-machado-do-mutilador': { rotulo: 'Acertou: sangrar', custo: 1 },
  'as02-punhal-x': { rotulo: 'Acertou: cegar' },
  'as03-cranio-dominador': { rotulo: 'Invocar correntes', custo: 2, conta: true },
  'as06-lanca-nitrogenio': { rotulo: 'Acertou: congelar' },
  'as01-marreta-transtornada': { rotulo: 'Crítico: quebrar osso' },
}
const LENTE = 'item-lente-de-revelacao'

function usosNoAlvo(agente: Agente, item: Item): UsoDoItem[] {
  const id = item.catalogId
  if (id === 'camera-de-aura-paranormal' && !item.mods.some((m) => m.catalogId === LENTE || /lente de revela/i.test(m.name))) return []
  if (temBateria(item) && item.charge >= SEM_BATERIA) return []
  // Sem carga, o botão que sobra é o de recarregar.
  if ((id === 'taser' || id === 'pistola-de-dardos') && item.charge >= 2) return [{ id: 'recarregar', rotulo: id === 'taser' ? 'Sem bateria: recarregar' : 'Sem dardos: recarregar', dica: '', carga: 'recarrega' }]
  if (id === 'as03-cranio-dominador' && item.usesToday) return []
  const x = ITENS_NO_ALVO[id]
  const dt = dtDoItemNaMesa(agente, id, x)
  // A bateria potente aumenta o dado do taser.
  const dados = id === 'taser' && temMod(item, 'acessorio-bateria-potente') ? '1d8' : dadosDasPartes(x.partes)
  const { custo = 0, ...mais } = NO_ALVO[id]
  const doGrupo = id.startsWith('amarras') || id === 'camera-de-aura-paranormal'
  return [{ id: 'alvo', rotulo: `Rolar ${dados}`, dica: x.lembrete?.replace(/\.$/, '') ?? '', dados, naMesa: { nome: x.nome, resiste: comoResiste(x.partes, dt), dt, ...(x.dt === null && { semTeste: true }) }, custo: doGrupo && achar(agente, 'ferramentas paranormais') ? 0 : custo, ...mais }]
}

/** Granadas que um lançador dispara: as do inventário, menos as minas e o que se planta. */
const doLancador = (id: string) => /granada/.test(id)
/** Quantas o lançador comporta. */
const LANCADORES: Record<string, number> = { 'as04-lancador-de-granadas': 6, 'as09-lancador-de-granadas-portatil': 1 }
export const ehGranada = (item: Item) => !Object.hasOwn(LANCADORES, item.catalogId) && EXPLOSIVOS.includes(item.catalogId) && doLancador(item.catalogId)

/** O segundo efeito da granada dupla ou do remédio com emulsificante. */
export const pedeSegundo = (item: Item): 'granada' | 'medicamento' | null => (temMod(item, 'as04-dupla') ? 'granada' : temMod(item, 'as06-emulsificante-quimico') ? 'medicamento' : null)
const MEDICAMENTOS = ['cicatrizante', 'anti-inflamatorio', 'antitermico', 'as06-aplicador-de-adrenalina', ...Object.keys(AJUDAM)]
/** O que cabe como segundo efeito: diferente do primeiro, sem item amaldiçoado e, nos remédios, de categoria igual ou menor. */
export function segundosDoItem(item: Item): { id: string; nome: string }[] {
  const tipo = pedeSegundo(item)
  const ids = tipo === 'granada' ? EXPLOSIVOS.filter(doLancador) : tipo ? MEDICAMENTOS : []
  return ids.flatMap((id) => {
    const c = itemPorId(id)
    return c && id !== item.catalogId && c.tipo !== 'amaldicoado' && (tipo === 'granada' || c.categoria <= item.category) ? [{ id, nome: c.nome }] : []
  })
}

function comSegundo(agente: Agente, item: Item, lista: UsoDoItem[]): UsoDoItem[] {
  const segundo = segundosDoItem(item).find((s) => s.id === item.second)
  if (!segundo) return lista
  const [primeiro] = usosDoItem(agente, { ...item, name: segundo.nome, catalogId: segundo.id, mods: [], second: '' })
  if (!primeiro) return lista
  const segue: UsoDoItem = { ...primeiro, id: 'segundo', rotulo: `${segundo.nome}: ${primeiro.rotulo.toLowerCase()}`, gasta: false, solto: true }
  return lista.map((u) => (u.gasta && !u.teste?.direto ? { ...u, segue } : u))
}

export function usosDoItem(agente: Agente, item: Item): UsoDoItem[] {
  const { INT } = agente.attributes
  const id = item.catalogId
  const forte = temMod(item, 'as06-potencializador-quimico')
  const doutor = !!achar(agente, 'doutor em emergencias')
  const medicinal = achar(agente, 'tecnica medicinal') && INT > 0 ? INT : 0
  const cura = (dados: string) => soma(dados, medicinal, doutor && '1d8', forte && '2d8')
  const lista: UsoDoItem[] = usosDoDrone(agente, item)
  const livre = !!achar(agente, 'ferramentas paranormais')

  if (Object.hasOwn(ITENS_DE_AREA, id)) lista.push(...usosDaArea(agente, item))
  if (Object.hasOwn(ITENS_NO_ALVO, id)) lista.push(...usosNoAlvo(agente, item))
  for (const [rotulo, pericia, bonus, dt] of TESTES[id] ?? []) lista.push({ id: `teste-${pericia}-${dt ?? 0}`, rotulo: `${rotulo}: ${nomePericia(pericia)}${bonus ? ` +${bonus}` : ''}${dt ? `, DT ${dt}` : ''}`, dica: '', teste: { pericia, bonus, dt, direto: true } })
  const ajuda = AJUDAM[id]
  if (ajuda) {
    const bonus = forte ? 10 : 5
    lista.push({ id: 'usar', rotulo: `Usar: +${bonus} num teste`, dica: `+${bonus} no teste contra ${ajuda.contra}`, tira: ajuda.tira, teste: { pericia: ajuda.pericia, bonus }, outra: true, gasta: true })
  }
  if (Object.hasOwn(LANCADORES, id)) {
    const recarga = LANCADORES[id] > 1 ? 'Cabem 6: recarregar cada uma gasta uma ação de movimento' : 'Cabe uma: recarregar gasta uma ação de movimento'
    for (const g of agente.inventory.items.filter(ehGranada)) {
      const [u] = usosDaArea(agente, g)
      lista.push({ ...u, id: `lancar-${g.id}`, rotulo: `Disparar ${g.name.toLowerCase()}`, dica: `${u.dica}, em alcance longo. Quem for atingido direto, com Pontaria contra a Defesa, não tem teste. ${recarga}`, gasta: false, junto: g.id, porPe: 0, risco: undefined })
    }
  }
  if (ehGranada(item) && temMod(item, 'as04-adesiva')) lista.push({ id: 'grudar', rotulo: 'Grudar: Pontaria', dica: 'Contra a Defesa. Se acertar, o alvo falha no teste; se errar, ela gruda no chão ali', teste: { pericia: 'pontaria', direto: true, nome: 'Grudar a granada' } })
  switch (id) {
    case 'as02-faca-predadora':
      lista.push({ id: 'usar', rotulo: 'Acertou: 2d10 de Vida', custo: 2, dica: 'O que passar do máximo vira Vida temporária', dados: '2d10', da: 'pvSobra' })
      break
    case 'as03-garra-do-harpia':
      lista.push({ id: 'usar', rotulo: 'Causou dano: agarrar', custo: 2, dica: 'Ação livre, no mesmo alvo', teste: { pericia: 'luta', direto: true, nome: 'Agarrar' } })
      break
    case 'as03-bloody-mary-batizada': {
      const tem = condicoesDaFicha(agente.conditions).filter((c) => ['mental', 'medo'].includes(explicacaoDe(c)?.tipo ?? ''))
      const base = { dica: 'Causa 2d4 de dano mental', dados: '2d4', da: 'mental' as const, gasta: true }
      for (const c of tem) lista.push({ ...base, id: `tirar-${c}`, rotulo: `Beber: sair de ${nomeCondicao(c).toLowerCase()}`, tira: [c] })
      if (!tem.length) lista.push({ ...base, id: 'usar', rotulo: 'Beber', dica: 'Livra de uma condição mental ou de medo, mas causa 2d4 de dano mental' })
      break
    }
    case 'as03-pacoca':
      if (!agente.inventory.items.some((i) => i.catalogId === id && i.usesToday)) lista.push({ id: 'usar', rotulo: 'Comer: 1d8+1 em tudo', dica: 'Uma vez por dia, se o mestre deixar', dados: '1d8+1', da: 'pv', tambem: ['pe', 'san'], conta: true, gasta: true })
      break
    case 'as03-gaiola-do-corvo':
      lista.push({ id: 'fechar', rotulo: 'Fechar', dica: 'Ação padrão. O mestre tira a área do mapa' })
      break
    case 'as03-camiseta-psikolera':
      lista.push({ id: 'usar', rotulo: 'Outro dano: +2d8', dica: 'De Sangue, enquanto estiver machucado. Nos ataques já entra sozinho', dados: '2d8' })
      break
    case 'as03-dupla-obsessiva-maca':
      lista.push({ id: 'proteger', rotulo: 'Proteger um aliado', custo: 2, dica: 'Reação: você vira o alvo do ataque contra alguém em alcance curto' })
      lista.push({ id: 'revidar', rotulo: 'Revidar com a maça', custo: 2, dica: 'Depois de proteger, se quem atacou está ao lado. Role o ataque da maça' })
      break
    case 'as03-armadura-de-guevara':
      if (item.charge < SEMANAS_DA_ARMADURA) lista.push({ id: 'semana', rotulo: `Mais uma semana: +${item.charge + 1} na Defesa`, dica: 'Até +10. Os testes dela se repetem', carga: 'mais' })
      if (item.charge) lista.push({ id: 'zerar', rotulo: 'Tirou: volta a +0', dica: '', carga: 'recarrega' })
      lista.push({ id: 'tocar', rotulo: 'Ao tocar: 6d6 de DT', dica: '', dados: '6d6', diz: (n) => ({ texto: `Vontade DT ${n}: na falha, você precisa vestir a armadura` }) })
      lista.push({ id: 'vestir', rotulo: 'Vestida: 6d6 de DT', dica: '', dados: '6d6', diz: (n) => ({ texto: `Fortitude DT ${n}: na falha, o Sangue pode controlar você` }) })
      break
    case 'as05-skate-caotico':
      lista.push({ id: 'escudo', rotulo: 'Usar como escudo', dica: 'Trocar o jeito de usar gasta uma ação de movimento. Nos pés, dá 3 m de deslocamento', cena: 'item:skate' })
      break
    case 'as06-anel-invertido':
      lista.push({ id: 'usar', rotulo: 'Segurar 4d10', custo: 2, dica: 'Reação, contra o dano que você acabou de sofrer', dados: '4d10', diz: (n) => ({ texto: `Resistência ${n}, só contra este dano` }) })
      break
    case 'as07-carranca-cacadora':
      lista.push({ id: 'usar', rotulo: 'Dar um material', dica: 'Por 10 minutos, os olhos apontam para a criatura, pelo caminho mais perigoso. Uma vez por criatura' })
      break
    case 'as09-capacete-tatico':
      lista.push({ id: 'usar', rotulo: 'Crítico ou furtivo: 1d4', dica: '', dados: '1d4', diz: (n) => ({ texto: n === 1 ? 'Você ignora o dano a mais deste acerto' : 'O dano a mais passa' }) })
      break
    case 'as09-machado-tatico':
      lista.push({ id: 'bloquear', rotulo: 'Bloquear: +20 de resistência', custo: 2, dica: 'Some 20 à resistência deste bloqueio. O machado se perde', gasta: true })
      break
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
    case 'talisma-da-sorte':
      lista.push({ id: 'usar', rotulo: 'Evitar o dano: 1d4', custo: 3, dica: '', dados: '1d4', diz: (n) => (n === 1 ? { texto: 'Azar: o dano vale em dobro, e o talismã vira cinzas', acaba: true } : n === 4 ? { texto: 'Você não sofre o dano, e o talismã vira cinzas', acaba: true } : { texto: 'Você não sofre o dano' }) })
      break
    case 'peitoral-da-segunda-chance':
      lista.push({ id: 'usar', rotulo: 'Reanimar: 4d10 de Vida', custo: 5, dica: 'Sozinho, ao chegar a 0 de Vida', dados: '4d10', da: 'pv', tira: ['morrendo', 'inconsciente'], risco: { dados: '1d10', ate: 1, texto: 'A descarga foi forte demais: seu corpo vira plasma' } })
      break
    case 'punhos-enraivecidos':
      lista.push({ id: 'usar', rotulo: 'Mais um golpe', custo: 2 * (item.charge + 1), dica: 'Só depois de acertar um golpe sem arma, no mesmo alvo. O próximo custa 2 a mais', carga: 'mais' })
      if (item.charge) lista.push({ id: 'zerar', rotulo: 'Novo turno', dica: 'O custo volta a 2', carga: 'recarrega' })
      break
    case 'relogio-de-arnaldo':
      lista.push({ id: 'usar', rotulo: 'Rolar de novo um dado que deu 1', custo: 1 + item.usesToday, dica: 'Uma vez por rodada. Custa 1 a mais a cada uso no dia', conta: true })
      break
    case 'arreio-neural': {
      const maximo = 2 * agente.attributes.VIG
      if (item.usesToday < maximo) lista.push({ id: 'usar', rotulo: '+1 PE', dica: `Ao sofrer 5 ou mais de dano elétrico ou de Energia. Hoje: ${item.usesToday} de ${maximo}`, dados: '1', da: 'pe', conta: true })
      break
    }
    case 'bateria-reversa':
      lista.push({ id: 'usar', rotulo: item.charge ? 'Passar a carga' : 'Absorver carga', custo: 2, dica: 'Um aparelho em alcance curto. Na falha, ela explode', carga: item.charge ? 'solta' : 'mais', teste: { pericia: 'ocultismo', dt: 15 + 5 * item.usesToday, acaba: true, explode: ITENS_DE_AREA[id].nome }, conta: true })
      break
    case 'amarras-mortais':
      lista.push({ id: 'usar', rotulo: 'Agarrar de longe: Luta +10', custo: 2, dica: 'Alvo Grande ou menor, em alcance curto', teste: { pericia: 'luta', bonus: 10, direto: true, nome: 'Agarrar' } })
      break
    case 'conector-de-membros':
      lista.push({ id: 'usar', rotulo: 'Reconectar: 1d4', dica: 'Ferimento de até três rodadas. Quem estava morto ou morrendo fica com 1 de Vida, inconsciente', dados: '1d4', diz: (n) => ({ texto: n === 1 ? 'A parte ganhou vida própria: perna deixa lento, braço tira 1d20, cabeça pode deixar confuso' : 'A parte voltou ao normal' }) })
      break
    case 'seringa-de-transfiguracao':
      lista.push({ id: 'usar', rotulo: item.charge ? 'Injetar o sangue' : 'Encher com sangue', dica: item.charge ? 'Quem recebe fica com a aparência do dono do sangue por um dia' : 'De alguém ao lado; quem não quer, só com um ataque', carga: item.charge ? 'solta' : 'mais' })
      lista.push({ id: 'fim', rotulo: 'Fim do efeito: 1d6', dica: '', dados: '1d6', diz: (n) => ({ texto: n === 1 ? 'Traumático: perde 1 de Vida máxima para sempre' : 'Voltou à própria aparência' }) })
      break
    case 'dose-d-a-praga':
      lista.push({ id: 'usar', rotulo: 'Abrir o frasco', dica: 'Arma de Sangue, Sangue de Ferro e Sangue Vivo até o fim da cena, em você ou em alguém ao lado', cena: 'item:praga', outra: true, gasta: true })
      break
    case 'enxame-fantasmagorico':
      lista.push({ id: 'usar', rotulo: 'Vestir', dica: 'Invisível. 1 de dano mental no começo de cada turno, que nada segura', cena: 'item:enxame' })
      break
    case 'valete-da-salvacao':
      lista.push({ id: 'usar', rotulo: 'Atirar ao ar', dica: 'Aponta a melhor fuga em alcance médio. Numa perseguição, você consegue cortar caminho sem teste', gasta: true })
      break
    case 'vislumbre-do-fim':
      lista.push({ id: 'usar', rotulo: 'Concentrar em alguém', dica: 'O mestre diz a pior resistência e as vulnerabilidades do alvo; numa pessoa comum, quando ela morre' })
      break
    case 'camera-de-aura-paranormal':
      lista.push({ id: 'usar', rotulo: 'Fotografar auras', custo: livre ? 0 : 1, dica: 'A foto mostra as auras, na cor do elemento' })
      break
    case 'espelho-refletor':
      lista.push({ id: 'usar', rotulo: 'Refletir dano de Energia', dica: 'Você não sofre o dano, que volta para quem causou', gasta: true })
      break
  }
  if (temBateria(item)) {
    if (item.charge < SEM_BATERIA) lista.push({ id: 'bateria', rotulo: `Bateria nesta cena: ${dadoDaBateria(item)}`, dica: 'Regra opcional: na primeira vez em que usar na cena', dados: dadoDaBateria(item), carga: 'bateria' })
    if (item.charge) lista.push({ id: 'recarrega', rotulo: item.charge >= SEM_BATERIA ? 'Sem bateria: recarregar' : 'Recarregar', dica: 'Bateria cheia: volta a 1d12', carga: 'recarrega' })
  }
  // Maldição de medicamento: PE junto do remédio, com teste.
  if (temMod(item, 'as06-aceleracao-espiral')) lista.push({ id: 'aceleracao', rotulo: 'Aceleração Espiral', custo: 3, dica: 'Junto do medicamento: uma ação padrão a mais, que não conjura rituais, até o fim da cena. Na falha, perca 2d8 de Vida', teste: { pericia: 'fortitude', dt: 20 } })
  if (temMod(item, 'as06-esforco-espiral')) lista.push({ id: 'espiral', rotulo: 'Esforço Espiral: 1d8+1 PE', dica: 'Junto do medicamento. Na falha, frustrado', dados: '1d8+1', da: 'pe', teste: { pericia: 'fortitude', dt: 20 } })
  if (!agente.optionalRules.determination) return comSegundo(agente, item, lista)
  const comPD = (t: string) => t.replace(/\bPE\b/g, 'PD')
  return comSegundo(agente, item, lista).map((u) => ({ ...u, rotulo: comPD(u.rotulo), dica: comPD(u.dica) }))
}

/** Quanto do dano o ritual devolve em Vida: Cicatrização cura tudo, Hemofagia, a metade. */
export function curaDoRitual(nome: string): 'tudo' | 'metade' | null {
  const n = semAcento(nome).trim()
  return n === 'cicatrizacao' ? 'tudo' : n === 'hemofagia' ? 'metade' : null
}
