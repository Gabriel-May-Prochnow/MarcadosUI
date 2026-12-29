// Habilidades que se escolhem na hora de rolar: Ataque Furtivo, Técnica Secreta, 110%, Hacker... (puro, testado).
// Aparecem ao lado do Ataque Especial e do Perito (`UsarNaRolagem.svelte`); a conta é de `contaDoUso`.
// Livro de Regras, p. 16 a 35 e 114 a 116; Homebrews 1.1.

import { achar, armaDoAtaque, dadoDaArma, ehFavorita, vezes, type ArmaDoAtaque, type Efeito } from './efeitoRolagem'
import type { Agente, Ataque, Habilidade } from './esquema'
import { custoDaHabilidade } from './gasto'
import { NOMES_ATRIBUTOS, type Atributo } from './regras'

export interface OpcaoDeRolagem {
  id: string
  /** Nome da habilidade: as opções do mesmo grupo aparecem juntas. */
  grupo: string
  rotulo: string
  custo: number
  /** Quando vale, em poucas palavras. */
  dica: string
  efeito: Efeito
  /** O que entra no aviso e no log depois do nome. */
  texto: string
  /** Só uma destas por rolagem. */
  exclusivo?: string
  /** Só com esta outra marcada. */
  requer?: string
  /** Paga só se o ataque acertar: o aviso tem um botão para devolver. */
  aoAcertar?: boolean
}

interface Contexto {
  agente: Agente
  h: Habilidade
  custo: number
  pericia: string
  atributo: Atributo
  ataque: Ataque | null
  arma: ArmaDoAtaque | null
  favorita: boolean
  /** Ids já marcados: um efeito pode mudar o outro. */
  marcadas: string[]
}

type Parcial = Omit<OpcaoDeRolagem, 'grupo' | 'custo' | 'dica' | 'efeito' | 'texto'> & Partial<Pick<OpcaoDeRolagem, 'grupo' | 'custo' | 'dica' | 'efeito' | 'texto'>>

interface Definicao {
  dica: string
  opcoes: (c: Contexto) => Parcial[]
}

/** Dados do Ataque Furtivo pelo NEX. */
export const dadosDoFurtivo = (nex: number) => (nex >= 99 ? 4 : nex >= 65 ? 3 : nex >= 40 ? 2 : 1)
/** DT das habilidades do personagem: 10 + limite de PE + atributo. */
const dt = (agente: Agente, atributo: Atributo) => 10 + (agente.peLimitOverride ?? (agente.nex >= 99 ? 20 : Math.max(1, Math.floor(agente.nex / 5)))) + agente.attributes[atributo]

const luta = (c: Contexto) => !!c.ataque && c.arma!.tipo === 'Corpo a Corpo'
const deFogo = (c: Contexto) => !!c.ataque && c.arma!.tipo === 'Arma de Fogo'
const aDistancia = (c: Contexto) => !!c.ataque && c.pericia === 'pontaria'
const em = (c: Contexto, ...pericias: string[]) => !c.ataque && pericias.includes(c.pericia)
const se = (vale: boolean, ...opcoes: Parcial[]) => (vale ? opcoes : [])
/** Teste de perícia que não é de ataque. */
const teste = (c: Contexto) => !c.ataque && c.pericia !== 'luta' && c.pericia !== 'pontaria'
const resistencia = (c: Contexto) => em(c, 'fortitude', 'reflexos', 'vontade')

/** Um ataque fora da ação normal: marca o motivo e cobra por ele. */
const ataqueAMais = (id: string, dica: string, vale: (c: Contexto) => boolean, rotulo = 'Ataque a mais'): Definicao => ({
  dica,
  opcoes: (c) => se(!!c.ataque && vale(c), { id, rotulo, texto: '', exclusivo: 'motivo' }),
})
const soma = (id: string, valor: number, dica: string, vale: (c: Contexto) => boolean): Definicao => ({
  dica,
  opcoes: (c) => se(vale(c), { id, rotulo: `+${valor}`, efeito: { teste: valor } }),
})
/** Trocar o atributo do teste. */
const comAtributos = (id: string, atributos: Atributo[], dica: string, vale: (c: Contexto) => boolean): Definicao => ({
  dica,
  opcoes: (c) => se(vale(c), ...atributos.filter((a) => a !== c.atributo).map((a) => ({ id: `${id}-${a}`, rotulo: `Usar ${NOMES_ATRIBUTOS[a]} (${c.agente.attributes[a]})`, texto: `com ${NOMES_ATRIBUTOS[a]}`, efeito: { atributo: a }, exclusivo: 'atributo' }))),
})

const furtivo: Definicao = {
  dica: 'Alvo desprevenido ou flanqueado, em corpo a corpo ou alcance curto. Uma vez por rodada.',
  opcoes: (c) => {
    const letal = !!achar(c.agente, 'furtivo e letal')
    const n = dadosDoFurtivo(c.agente.nex)
    const dados = `${n * (c.marcadas.includes('assassinar') ? 2 : 1)}d${letal ? 8 : 6}`
    return se(!!c.ataque, { id: 'furtivo', rotulo: `+${dados}`, texto: `+${dados} de dano`, efeito: { danoExtra: { dados, multiplica: letal } }, aoAcertar: true })
  },
}

export const ID_CAOS = 'caos'
/** Valer-se do Caos: até este valor no dado a mais, a Sanidade cai mesmo passando (Sobrevivendo ao Horror, p. 47). */
export const limiteDoCaos = (agente: Agente) => (vezes(agente, 'valer-se do caos') > 1 ? 2 : 5)

export const OPCOES: Record<string, Definicao> = {
  // ---------- Ataques ----------
  'ataque furtivo': furtivo,
  assassinar: {
    dica: 'Alvo que você analisou (ação de movimento). Dobra os dados do Ataque Furtivo.',
    opcoes: (c) => se(!!c.ataque, { id: 'assassinar', rotulo: 'Dados em dobro', requer: 'furtivo', texto: `se causar dano, Fortitude DT ${dt(c.agente, 'AGI')} evita cair` }),
  },
  'tecnica secreta': {
    dica: 'Só com a arma favorita. Dá para juntar mais de um efeito.',
    opcoes: (c) =>
      se(
        c.favorita,
        { id: 'amplo', rotulo: 'Amplo', texto: 'Amplo, atinge mais um alvo ao lado' },
        { id: 'destruidor', rotulo: 'Destruidor', texto: 'Destruidor, +1 no multiplicador', efeito: { multiplicador: 1 } },
        ...se(
          !!achar(c.agente, 'tecnica sublime'),
          { id: 'letal', rotulo: 'Letal +2', texto: 'Letal, +2 na margem', efeito: { margem: 2 }, exclusivo: 'letal' },
          { id: 'letal-2', rotulo: 'Letal +5', custo: c.custo * 2, texto: 'Letal, +5 na margem', efeito: { margem: 5 }, exclusivo: 'letal' },
          { id: 'perfurante', rotulo: 'Perfurante', texto: 'Perfurante, ignora 5 de resistência' },
        ),
      ),
  },
  'disparo letal': { dica: 'Depois da ação mirar.', opcoes: (c) => se(aDistancia(c), { id: 'disparo-letal', rotulo: 'Margem +2', texto: '+2 na margem', efeito: { margem: 2 } }) },
  'acerto fatal': { dica: 'Depois de mirar, com arma amaldiçoada.', opcoes: (c) => se(!!c.ataque, { id: 'acerto-fatal', rotulo: 'Margem +2', texto: '+2 na margem', efeito: { margem: 2 } }) },
  'disparo impactante': { dica: 'Manobra com arma de fogo de calibre grosso.', opcoes: (c) => se(deFogo(c), { id: 'impactante', rotulo: 'Manobra à distância', texto: 'derrubar, desarmar, empurrar ou quebrar' }) },
  'golpe demolidor': {
    dica: 'Quebrar ou atacar um objeto.',
    opcoes: (c) => {
      const dado = c.ataque && dadoDaArma(c.ataque)
      return se(!!dado, { id: 'demolidor', rotulo: `+2${dado}`, texto: `+2${dado} contra objeto`, efeito: { danoExtra: { dados: `2${dado}` } } })
    },
  },
  'ataque extra': ataqueAMais('ataque-extra', 'Uma vez por rodada, junto de outro ataque.', () => true),
  revidar: ataqueAMais('revidar', 'Reação, depois de bloquear um ataque.', luta, 'Contra quem atacou'),
  'ataque de oportunidade': ataqueAMais('oportunidade', 'Reação, quando alguém sai do seu lado.', luta, 'Contra quem saiu'),
  'forca opressora': {
    dica: 'Quando acertou e derrubou o alvo com esta habilidade.',
    opcoes: (c) => se(luta(c), { id: 'opressora', rotulo: 'No alvo caído', texto: 'ataque a mais no alvo caído', exclusivo: 'motivo' }),
  },
  'segurar o gatilho': {
    dica: 'Acertou com arma de fogo: atira de novo no mesmo alvo.',
    opcoes: (c) => se(deFogo(c), ...[1, 2, 3, 4].map((n) => ({ id: `gatilho-${n}`, rotulo: `${n + 1}º tiro`, custo: c.custo * n, texto: `${n + 1}º tiro no mesmo alvo`, exclusivo: 'motivo' }))),
  },
  'conjuracao marcial': ataqueAMais('conjuracao-marcial', 'Uma vez por rodada, junto de um ritual de ação padrão.', luta, 'Junto do ritual'),
  'brecha na guarda': ataqueAMais('brecha', 'Reação, quando um aliado causa dano em alguém a alcance curto.', () => true),
  'arma de sangue': {
    dica: 'Uma vez por turno, com a arma de sangue já criada (criar custa 2 PE).',
    opcoes: (c) => se(luta(c), { id: 'arma-de-sangue', rotulo: 'Ataque a mais', custo: 1, texto: '', exclusivo: 'motivo' }),
  },
  'combater com duas armas': { dica: 'Dois ataques, um com cada arma. Vale para os dois e até o seu próximo turno.', opcoes: (c) => se(!!c.ataque, { id: 'duas-armas', rotulo: '−1d20 no ataque', custo: 0, texto: '−1d20 no ataque', efeito: { dados: -1 } }) },
  'combate defensivo': { dica: 'Até o seu próximo turno, +5 na Defesa.', opcoes: (c) => se(!!c.ataque, { id: 'defensivo', rotulo: '−1d20 no ataque', custo: 0, texto: '−1d20 no ataque e +5 na Defesa até o próximo turno', efeito: { dados: -1 } }) },
  // Homebrews 1.1
  'modificador paranormal': {
    dica: 'Use os que a sua arma favorita tem.',
    opcoes: (c) =>
      se(
        c.favorita,
        ...se(!!dadoDaArma(c.ataque!), { id: 'cruel', rotulo: `Cruel +1${dadoDaArma(c.ataque!)}`, texto: 'Cruel', efeito: { danoExtra: { dados: `1${dadoDaArma(c.ataque!)}` } } }),
        { id: 'certeira', rotulo: 'Certeira +5', texto: 'Certeira, +5 no ataque', efeito: { teste: 5 } },
        { id: 'perigosa', rotulo: 'Perigosa +2', texto: 'Perigosa, +2 na margem', efeito: { margem: 2 } },
      ),
  },
  'sentido de caca': {
    dica: 'Depois de passar em Percepção com Intelecto, DT 20.',
    opcoes: (c) => {
      const maximo = c.agente.nex >= 99 ? 3 : c.agente.nex >= 65 ? 2 : 1
      // +5 custa o básico; +10, um PE a mais; +15, dois.
      const lista: Parcial[] = []
      for (let n = 1; n <= maximo; n++)
        for (let noAtaque = n; noAtaque >= 0; noAtaque--) {
          const [a, d] = [noAtaque * 5, (n - noAtaque) * 5]
          const rotulo = [a && `+${a} ataque`, d && `+${d} dano`].filter(Boolean).join(' e ')
          lista.push({ id: `caca-${a}-${d}`, rotulo, custo: c.custo + n - 1, texto: rotulo, efeito: { teste: a, dano: d }, exclusivo: 'caca' })
        }
      return se(!!c.ataque, ...lista)
    },
  },
  'disparo rapido': ataqueAMais('disparo-rapido', 'Cada ataque a mais com arma de disparo.', (c) => c.arma!.tipo === 'Disparo'),
  'maos ageis': ataqueAMais('maos-ageis', 'Uma vez por rodada, junto de um ritual de ação padrão.', aDistancia, 'Junto do ritual'),
  xeque: ataqueAMais('xeque', 'Reação, quando um aliado causa dano em alguém a alcance curto.', () => true),
  'membro fantasma': {
    dica: 'Uma vez por turno, com o membro já criado (criar custa 2 PE).',
    opcoes: (c) => se(luta(c), { id: 'membro-fantasma', rotulo: 'Ataque a mais', custo: 1, texto: '', exclusivo: 'motivo' }),
  },
  'lamina maldita': { dica: 'Com a arma amaldiçoada pelo seu ritual.', opcoes: (c) => se(!!c.ataque && c.pericia !== 'ocultismo', { id: 'lamina-maldita', rotulo: 'Atacar com Ocultismo', custo: 0, texto: 'com Ocultismo', efeito: { pericia: 'ocultismo' }, exclusivo: 'pericia' }) },
  'pente amaldicoado': { dica: 'No lugar de Luta ou Pontaria.', opcoes: (c) => se(!!c.ataque && c.pericia !== 'ocultismo', { id: 'pente', rotulo: 'Atacar com Ocultismo', custo: 0, texto: 'com Ocultismo', efeito: { pericia: 'ocultismo' }, exclusivo: 'pericia' }) },

  // ---------- Perícias ----------
  'saber e poder': soma('saber', 5, 'Qualquer teste com Intelecto.', (c) => !c.ataque && c.atributo === 'INT'),
  '110%': soma('cento-e-dez', 5, 'Força ou Agilidade, menos Luta e Pontaria.', (c) => teste(c) && (c.atributo === 'FOR' || c.atributo === 'AGI')),
  desbravador: soma('desbravador', 5, 'Adestramento e Sobrevivência.', (c) => em(c, 'adestramento', 'sobrevivencia')),
  'processo otimizado': soma('processo', 5, 'Teste estendido ou revisar documentos.', teste),
  'faro para pistas': soma('faro', 5, 'Procurar pistas, uma vez por cena.', (c) => em(c, 'investigacao', 'percepcao')),
  'na trilha certa': {
    dica: 'Depois de achar pistas; cada sucesso seguido soma mais um dado.',
    opcoes: (c) => se(em(c, 'investigacao', 'percepcao'), ...[1, 2, 3].map((n) => ({ id: `trilha-${n}`, rotulo: `+${n}d20`, custo: c.custo * n, texto: `+${n}d20`, efeito: { dados: n }, exclusivo: 'trilha' }))),
  },
  'motor de busca': { dica: 'Com acesso à internet, se o mestre permitir.', opcoes: (c) => se(teste(c) && c.pericia !== 'tecnologia', { id: 'motor', rotulo: 'Usar Tecnologia', texto: 'com Tecnologia', efeito: { pericia: 'tecnologia' }, exclusivo: 'pericia' }) },
  impostor: { dica: 'Uma vez por cena.', opcoes: (c) => se(teste(c) && c.pericia !== 'enganacao', { id: 'impostor', rotulo: 'Usar Enganação', texto: 'com Enganação', efeito: { pericia: 'enganacao' }, exclusivo: 'pericia' }) },
  'presteza atletica': comAtributos('presteza', ['FOR', 'AGI'], 'Facilitar a investigação.', teste),
  incansavel: comAtributos('incansavel', ['FOR', 'AGI'], 'Uma ação de investigação a mais, uma vez por cena.', (c) => em(c, 'investigacao', 'percepcao')),
  'maos rapidas': { dica: 'O teste de Crime vira ação livre.', opcoes: (c) => se(em(c, 'crime'), { id: 'maos-rapidas', rotulo: 'Ação livre', texto: 'ação livre' }) },
  'sombra fugaz': { dica: 'Depois de atacar ou chamar atenção.', opcoes: (c) => se(em(c, 'furtividade'), { id: 'sombra', rotulo: 'Sem a penalidade', texto: 'sem perder 3d20' }) },
  eloquencia: {
    dica: 'Fascinar alvos em alcance curto, contra a Vontade deles. Ação completa.',
    opcoes: (c) => se(em(c, 'diplomacia', 'enganacao', 'intimidacao'), ...[1, 2, 3, 4, 5].map((n) => ({ id: `eloquencia-${n}`, rotulo: n === 1 ? '1 alvo' : `${n} alvos`, custo: c.custo * n || n, texto: n === 1 ? '1 alvo' : `${n} alvos`, exclusivo: 'eloquencia' }))),
  },
  'tiro de cobertura': { dica: 'Contra a Vontade do alvo: ele não sai do lugar e sofre −5 nos ataques. Ação padrão.', opcoes: (c) => se(em(c, 'pontaria'), { id: 'cobertura', rotulo: 'Forçar a se proteger', texto: 'contra a Vontade do alvo' }) },
  nerd: { dica: 'Uma informação útil, DT 20, uma vez por cena.', opcoes: (c) => se(em(c, 'atualidades'), { id: 'nerd', rotulo: 'DT 20', texto: 'DT 20' }) },
  // Sem custo: a pessoa diz se vale agora.
  hacker: soma('hacker', 5, 'Invadir sistemas.', (c) => em(c, 'tecnologia')),
  'identificacao paranormal': soma('identificacao', 10, 'Identificar criaturas, objetos ou rituais.', (c) => em(c, 'ocultismo')),
  'envolto em misterio': soma('misterio', 5, 'Contra quem não é treinado em Ocultismo.', (c) => em(c, 'enganacao', 'intimidacao')),
  acalentar: soma('acalentar', 5, 'Acalmar alguém.', (c) => em(c, 'religiao')),
  'mente sa': soma('mente-sa', 5, 'Resistir a efeitos paranormais.', resistencia),
  'primeira impressao': { dica: 'O primeiro destes testes na cena.', opcoes: (c) => se(em(c, 'diplomacia', 'enganacao', 'intimidacao', 'intuicao'), { id: 'impressao', rotulo: '+2d20', texto: '+2d20', efeito: { dados: 2 } }) },
  'intuicao paranormal': {
    dica: 'Facilitar a investigação.',
    opcoes: (c) => {
      const valor = Math.max(c.agente.attributes.INT, c.agente.attributes.PRE)
      return se(teste(c) && valor > 0, { id: 'intuicao-paranormal', rotulo: `+${valor}`, efeito: { teste: valor } })
    },
  },
  'passa a carteira!': {
    dica: 'Furtar alguém.',
    opcoes: (c) =>
      se(
        em(c, 'crime'),
        { id: 'carteira', rotulo: '+1d20', custo: 0, texto: '+1d20', efeito: { dados: 1 }, exclusivo: 'carteira' },
        { id: 'carteira-combate', rotulo: '+1d20 em combate', texto: '+1d20 em combate, Percepção do alvo anula', efeito: { dados: 1 }, exclusivo: 'carteira' },
      ),
  },
  'finta aprimorada': { dica: 'Fintar, com ação de movimento.', opcoes: (c) => se(em(c, 'enganacao') && c.agente.attributes.INT > 0, { id: 'finta', rotulo: `+${c.agente.attributes.INT}`, efeito: { teste: c.agente.attributes.INT } }) },
  'valer-se do caos': {
    dica: 'Perde 1d4 de Sanidade se o teste falhar ou se o dado a mais sair baixo.',
    opcoes: (c) => se(!c.ataque, { id: ID_CAOS, rotulo: '+1d20', custo: 0, texto: '+1d20', efeito: { dados: 1 } }),
  },
  'lendas e historias': { dica: 'Rolar de novo um teste de informação ou de identificar.', opcoes: (c) => se(em(c, 'ciencias', 'ocultismo', 'atualidades', 'religiao'), { id: 'lendas', rotulo: 'Rolar de novo', texto: 'rolando de novo' }) },
}

/** Na barra e na lista, o nome sai da ficha; aqui, os que não têm custo no catálogo mas gastam. */
const CUSTOS: Record<string, number> = { 'segurar o gatilho': 2, eloquencia: 1, 'modificador paranormal': 2 }
/** O PE destas é pago em outro momento: na rolagem, não custam. */
const SEM_CUSTO = new Set(['assassinar'])

const nome = (h: Habilidade) => h.title.replace(/^\s*nex\s*\d+\s*%?\s*[-–—:.]?\s*/i, '').replace(/\s*[(:].*$/, '').trim()

export function opcoesDeRolagem(agente: Agente, pericia: string, ataque: Ataque | null, marcadas: string[] = []): OpcaoDeRolagem[] {
  const arma = ataque && armaDoAtaque(agente, ataque)
  const atributo = agente.skills[pericia].attr
  const base = { agente, pericia, atributo, ataque, arma, marcadas, favorita: !!ataque && ehFavorita(agente, ataque.name) }
  const lista = Object.entries(OPCOES).flatMap(([titulo, d]) => {
    const h = achar(agente, titulo)
    if (!h) return []
    // O custo escrito na ficha vale; sem ele, o do catálogo.
    const custo = SEM_CUSTO.has(titulo) ? 0 : (h.cost ?? (custoDaHabilidade(h) || CUSTOS[titulo] || 0))
    return d.opcoes({ ...base, h, custo }).map((o) => ({ grupo: nome(h), custo, dica: d.dica, efeito: {}, texto: o.rotulo, ...o }))
  })
  if (!ataque && ['fortitude', 'reflexos', 'vontade'].includes(pericia) && agente.affinity && agente.affinity !== 'nenhuma') {
    const comum = { grupo: 'Afinidade', custo: 0, dica: 'Contra um efeito do seu elemento, ou do elemento que o oprime.', exclusivo: 'afinidade' }
    lista.push(
      { ...comum, id: 'afinidade', rotulo: '+2d20', texto: '+2d20 contra o seu elemento', efeito: { dados: 2 } },
      { ...comum, id: 'afinidade-opressor', rotulo: '−2d20', texto: '−2d20 contra o elemento opressor', efeito: { dados: -2 } },
    )
  }
  return lista
}

/** Marca ou desmarca, tirando o que não combina. */
export function alternarOpcao(opcoes: OpcaoDeRolagem[], marcadas: string[], id: string): string[] {
  const o = opcoes.find((x) => x.id === id)
  if (!o) return marcadas
  if (marcadas.includes(id)) return marcadas.filter((m) => m !== id && opcoes.find((x) => x.id === m)?.requer !== id)
  const outras = marcadas.filter((m) => !o.exclusivo || opcoes.find((x) => x.id === m)?.exclusivo !== o.exclusivo)
  return [...outras, ...(o.requer && !outras.includes(o.requer) ? [o.requer] : []), id]
}

/** Só as marcadas que a ficha tem agora, sem repetir exclusivas nem deixar uma sem a que ela pede. */
export function opcoesValidas(agente: Agente, pericia: string, ataque: Ataque | null, marcadas: string[]): OpcaoDeRolagem[] {
  const vistas = new Set<string>()
  return opcoesDeRolagem(agente, pericia, ataque, marcadas).filter((o) => {
    if (!marcadas.includes(o.id) || (o.requer && !marcadas.includes(o.requer)) || (o.exclusivo && vistas.has(o.exclusivo))) return false
    if (o.exclusivo) vistas.add(o.exclusivo)
    return true
  })
}

/** Têm também uma parte paga antes, com o botão da aba Habilidades: analisar o alvo, criar a arma, fazer a manobra. */
const COM_PREPARO = new Set(['assassinar', 'arma de sangue', 'membro fantasma', 'forca opressora'])

/** Onde a habilidade se usa, para a aba Habilidades. */
export function ondeAparece(titulo: string): 'Combate' | 'Perícias' | null {
  if (!OPCOES[titulo] || COM_PREPARO.has(titulo)) return null
  return Object.keys(OPCOES).indexOf(titulo) < Object.keys(OPCOES).indexOf('saber e poder') ? 'Combate' : 'Perícias'
}
