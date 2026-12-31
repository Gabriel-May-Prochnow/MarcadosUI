// Habilidades que se escolhem na hora de rolar: Ataque Furtivo, Técnica Secreta, 110%, Hacker... (puro, testado).
// Aparecem ao lado do Ataque Especial e do Perito (`UsarNaRolagem.svelte`); a conta é de `contaDoUso`.
// Livro de Regras, p. 16 a 35 e 114 a 116; Homebrews 1.1.

import { achar, armaDoAtaque, dadoDaArma, ehFavorita, vezes, type ArmaDoAtaque, type Efeito } from './efeitoRolagem'
import type { Agente, Ataque, Habilidade } from './esquema'
import { custoDaHabilidade } from './gasto'
import { opcoesDosItens } from './itensNaRolagem'
import { OPCOES_DO_MONSTRO } from './monstruoso'
import { NOMES_ATRIBUTOS, nomePericia, type Atributo } from './regras'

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
  /** Vida gasta, além do PE. */
  pv?: number
  /** Sanidade perdida. */
  san?: number
  /** Só uma destas por rolagem. */
  exclusivo?: string
  /** Só com esta outra marcada. */
  requer?: string
  /** Paga só se for acerto crítico: sem ele, o PE volta sozinho. */
  soNoCritico?: boolean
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

export interface Definicao {
  dica: string
  opcoes: (c: Contexto) => Parcial[]
}

/** Quem virou combatente ou especialista perde o poder de sobrevivente e paga menos no da classe. */
const temAtaqueEspecial = (a: Agente) => !!achar(a, 'ataque especial')
const ehEspecialista = (a: Agente) => !!achar(a, 'perito')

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

/** Trocar a perícia do teste por outra. */
const comPericia = (id: string, nova: string, dica: string, vale: (c: Contexto) => boolean, custo?: number): Definicao => ({
  dica,
  opcoes: (c) => se(vale(c) && c.pericia !== nova, { id, rotulo: `Usar ${nomePericia(nova)}`, texto: `com ${nomePericia(nova)}`, efeito: { pericia: nova }, exclusivo: 'pericia', ...(custo === undefined ? {} : { custo }) }),
})
/** Mais um d20. */
const maisUmDado = (id: string, dica: string, vale: (c: Contexto) => boolean): Definicao => ({ dica, opcoes: (c) => se(vale(c), { id, rotulo: '+1d20', texto: '+1d20', efeito: { dados: 1 } }) })
/** Um dado somado ao resultado do teste. */
const comDado = (id: string, dados: string, dica: string, vale: (c: Contexto) => boolean): Definicao => ({
  dica,
  opcoes: (c) => se(vale(c), { id, rotulo: `+${dados}`, texto: `+${dados}`, efeito: { somaDado: { dados, nome: nome(c.h) } } }),
})
const doDisparo = (c: Contexto) => !!c.ataque && (c.arma!.tipo === 'Disparo' || c.arma!.tipo === 'Arma de Fogo')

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
  'combater com duas armas': {
    dica: 'Dois ataques, um com cada arma. Vale para os dois e até o seu próximo turno.',
    opcoes: (c) => se(!!c.ataque, achar(c.agente, 'ambidestria') ? { id: 'duas-armas', rotulo: 'Sem penalidade', custo: 0, texto: 'sem penalidade, com Ambidestria' } : { id: 'duas-armas', rotulo: '−1d20 no ataque', custo: 0, texto: '−1d20 no ataque', efeito: { dados: -1 } }),
  },
  ambidestria: { dica: 'Agredir com duas armas, pelo menos uma leve: dois ataques. Vale até o seu próximo turno.', opcoes: (c) => se(!!c.ataque && !achar(c.agente, 'combater com duas armas'), { id: 'duas-armas', rotulo: '−1d20 no ataque', custo: 0, texto: '−1d20 no ataque', efeito: { dados: -1 } }) },
  // Trilha Performático (Arquivos Secretos 3, p. 119)
  'frase de efeito': {
    dica: 'Se for acerto crítico. Sem ele, o PE volta sozinho.',
    opcoes: (c) => {
      const mais = Math.max(1, c.agente.attributes.PRE - (c.ataque?.critMult ?? 2))
      return se(!!c.ataque, { id: 'frase', rotulo: `Crítico x${(c.ataque?.critMult ?? 2) + mais}`, texto: `multiplicador x${(c.ataque?.critMult ?? 2) + mais} no crítico`, efeito: { multiplicador: mais }, soNoCritico: true })
    },
  },
  'mosh pit': {
    dica: 'Flanqueando o alvo: 1d6 por aliado em volta dele. Os aliados também somam.',
    opcoes: (c) => se(!!c.ataque, ...[1, 2, 3, 4, 5].map((n) => ({ id: `mosh-${n}`, rotulo: `+${n}d6`, texto: `+${n}d6 de dano`, efeito: { danoExtra: { dados: `${n}d6` } }, exclusivo: 'mosh' }))),
  },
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

  // Sobrevivendo ao Horror e Arquivos Secretos
  'pancada forte': maisUmDado('pancada', 'Em qualquer ataque.', (c) => !!c.ataque && !temAtaqueEspecial(c.agente)),
  'ferro maculado': {
    dica: 'Munição amaldiçoada. O livro fala em arma de disparo; com arma de fogo, veja com o mestre.',
    opcoes: (c) => {
      const dados = vezes(c.agente, 'ferro maculado') > 1 ? '1d8' : '1d6'
      return se(doDisparo(c), { id: 'ferro', rotulo: `+${dados} Sangue`, custo: 0, pv: 2, texto: `+${dados} de Sangue`, efeito: { danoExtra: { dados, tipo: 'Sangue', multiplica: true } } })
    },
  },
  'tiro intuitivo': {
    dica: 'Ataque à distância sem mirar.',
    opcoes: (c) =>
      se(
        aDistancia(c),
        { id: 'intuitivo', rotulo: 'Margem +2', custo: 0, texto: '+2 na margem', efeito: { margem: 2 } },
        { id: 'intuitivo-forte', rotulo: 'Multiplicador +1', custo: 2, requer: 'intuitivo', texto: '+1 no multiplicador, ignora 10 de resistência', efeito: { multiplicador: 1 } },
      ),
  },
  'chuva de balas': {
    dica: 'Sacrifica pacotes inteiros de munição: tire da ficha em "Gastar munição".',
    opcoes: (c) => {
      const dado = c.ataque && dadoDaArma(c.ataque)
      return se(deFogo(c) && !!dado, ...[1, 2, 3].map((n) => ({ id: `chuva-${n}`, rotulo: `${n} ${n > 1 ? 'pacotes' : 'pacote'}`, custo: 0, texto: `+${n * 2}${dado}, gaste ${n} ${n > 1 ? 'pacotes' : 'pacote'}`, efeito: { danoExtra: { dados: `${n * 2}${dado}` } }, exclusivo: 'chuva' })))
    },
  },
  'ripostar ousado': { dica: 'Contra-ataque: +5 na Defesa contra aquele ataque e, se ele errar, +5 no seu.', opcoes: (c) => se(luta(c), { id: 'ripostar', rotulo: 'Contra-atacar com +5', texto: 'contra-ataque com +5', efeito: { teste: 5 }, exclusivo: 'motivo' }) },
  'full metal jacket': { dica: 'Ignora uma penalidade em Luta ou Pontaria. Se ela vem de uma condição, toque nela para não contar.', opcoes: (c) => se(!!c.ataque, { id: 'jacket', rotulo: 'Ignorar uma penalidade', texto: 'sem uma penalidade' }) },

  ...OPCOES_DO_MONSTRO,
  'alvo-prioritario': { dica: 'Uma vez por rodada, ao acertar. Alvo de VD até 200 cai com 0 de Vida.', opcoes: (c) => se(!!c.ataque, { id: 'prioritario', rotulo: 'VD acima de 200: margem +5', texto: '+5 na margem', efeito: { margem: 5 } }) },
  'especialista em armas improvisadas': {
    dica: 'Só com arma improvisada.',
    opcoes: (c) => se(luta(c) && !c.arma!.semArma && !!dadoDaArma(c.ataque!), { id: 'improvisada', rotulo: 'Mais um dado de dano', custo: 0, texto: 'arma improvisada', efeito: { dadosDaArma: 1 } }),
  },
  'fraternidade gauderia': soma('gauderio', 2, 'No turno seguinte, contra quem atacou o aliado.', (c) => !!c.ataque),
  'tecnicas de contencao': soma('contencao', 5, 'Manobra de combate.', (c) => c.pericia === 'luta'),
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
  // Sobrevivendo ao Horror e Arquivos Secretos: pagar por um bônus
  'encontrar a verdade': {
    dica: 'Qualquer teste de Investigação. No lugar de Diplomacia, só para persuadir ou mudar atitude.',
    opcoes: (c) => [
      ...se(em(c, 'investigacao'), { id: 'verdade', rotulo: '+5', efeito: { teste: 5 } }),
      ...se(em(c, 'diplomacia'), { id: 'verdade-pericia', rotulo: 'Usar Investigação', custo: 0, texto: 'com Investigação', efeito: { pericia: 'investigacao' }, exclusivo: 'pericia' }),
    ],
  },
  'atraves da lente': soma('lente', 5, 'Olhando por uma câmera ou analisando fotos.', (c) => em(c, 'investigacao', 'percepcao')),
  'manual do sobrevivente': soma('manual', 5, 'Resistir a armadilha, clima, doença, fome, sede, fumaça, sono ou veneno.', resistencia),
  // Arquivos Secretos 1, 3, 4 e 5
  'entrada triunfal': maisUmDado('entrada', 'Uma vez por sessão: o primeiro teste depois de se anunciar no ambiente.', (c) => c.pericia !== 'furtividade'),
  'papinho sedutor': soma('papinho', 5, 'Para seduzir. Se passar, a pessoa fica apaixonada por você.', (c) => !c.ataque && c.atributo === 'PRE'),
  'conhecimento de direcao precognitiva': { dica: 'Para se localizar ou se guiar até um lugar.', opcoes: (c) => { const n = vezes(c.agente, 'conhecimento de direcao precognitiva') > 1 ? 10 : 5; return se(em(c, 'percepcao', 'sobrevivencia'), { id: 'direcao', rotulo: `+${n}`, efeito: { teste: n } }) } },
  'paralinguistica ampliada': { dica: 'Tirar informação das linguagens do Outro Lado.', opcoes: (c) => { const n = vezes(c.agente, 'paralinguistica ampliada') > 1 ? 10 : 5; return se(!c.ataque && c.atributo === 'INT', { id: 'paralinguistica', rotulo: `+${n}`, efeito: { teste: n } }) } },
  'catalogo de criaturas ambulante': { dica: 'Identificar criatura, mesmo só por um vestígio.', opcoes: (c) => se(em(c, 'ocultismo'), { id: 'ambulante', rotulo: 'Ação de movimento', texto: 'identificar com ação de movimento, por um vestígio' }) },
  'sinestesia paranormal': { ...comAtributos('sinestesia', ['AGI', 'FOR', 'INT', 'PRE', 'VIG'], 'Só nas quatro perícias que você trocou de atributo nesta cena.', (c) => c.agente.scene.effects.includes('poder:sinestesia')) },
  'luto habitual': soma('luto', 5, 'Primeiros socorros ou necropsia.', (c) => em(c, 'medicina')),
  'maos no volante': soma('volante', 5, 'Enquanto estiver pilotando.', (c) => em(c, 'pilotagem') || resistencia(c)),
  'maos firmes': maisUmDado('maos-firmes', 'Esconder-se ou manipular um objeto sem ser notado.', (c) => em(c, 'furtividade')),
  'minha dor me impulsiona': comDado('minha-dor', '1d6', 'Com pelo menos 5 pontos de dano na Vida.', (c) => em(c, 'acrobacia', 'atletismo', 'furtividade')),
  'identificacao macabra': comDado('macabra', '1d10', 'Identificar itens amaldiçoados e maldições.', (c) => em(c, 'ocultismo')),
  entendido: comDado('entendido', '1d4', 'Só nas duas perícias que você escolheu.', (c) => teste(c) && c.agente.skills[c.pericia].training > 0 && !ehEspecialista(c.agente)),
  empenho: soma('empenho', 2, 'Qualquer teste de perícia.', (c) => !c.ataque),
  'teimosia obstinada': soma('teimosia', 5, 'Contra condição mental ou quem tenta mudar a sua atitude.', (c) => em(c, 'vontade')),
  'treinado nas telas': { dica: 'Soma Intelecto ao teste.', opcoes: (c) => se(em(c, 'iniciativa', 'reflexos') && c.agente.attributes.INT > 0, { id: 'telas', rotulo: `+${c.agente.attributes.INT}`, efeito: { teste: c.agente.attributes.INT } }) },
  'conhecimento pratico': comAtributos('pratico', ['INT'], 'Menos em Luta e Pontaria.', (c) => teste(c) && !achar(c.agente, 'conhecimento aplicado')),
  'antecipar vitalidade': { dica: 'Uma carga por vez. Cada uma tira a cura de uma ação dormir.', opcoes: (c) => se(true, { id: 'antecipar', rotulo: '+1d20', custo: 0, texto: `+1d20, 1 carga (até ${c.agente.attributes.VIG + (vezes(c.agente, 'antecipar vitalidade') > 1 ? 2 : 0)})`, efeito: { dados: 1 } }) },
  'espirito civico': { dica: 'Ajudar alguém: o bônus que você dá aumenta em 2.', opcoes: (c) => se(teste(c), { id: 'civico', rotulo: 'Ajuda com +2', texto: 'a ajuda dá +2 a mais' }) },
  // Sem custo: a pessoa diz se vale agora
  'magnum opus': soma('opus', 5, 'Contra quem reconhece você, uma vez por missão.', (c) => !c.ataque && c.atributo === 'PRE'),
  atraente: soma('atraente', 5, 'Contra quem pode se sentir atraído por você.', (c) => em(c, 'artes', 'diplomacia', 'enganacao', 'intimidacao')),
  'nao e fantasia, e cosplay!': soma('cosplay', 2, 'Com um disfarce que combina com o teste.', teste),
  'adepto do escuro': soma('escuro', 5, 'Com pouca luz.', (c) => em(c, 'investigacao', 'percepcao')),
  'saudosista hi-tech': soma('hi-tech', 5, 'Aparelhos de antes dos anos 2000, ou consertar.', (c) => em(c, 'tecnologia')),
  'quem nao arrisca, nao petisca': soma('petisca', 2, 'Contra condição mental ou de medo. Se falhar, +1d20 no próximo teste.', resistencia),
  'nos olhos do monstro': soma('olhos', 5, 'Contra a criatura que você encarou nesta cena.', (c) => !c.ataque),
  'paranoia defensiva': soma('paranoia', 5, 'Um teste só, depois de usar a habilidade nesta cena.', (c) => !c.ataque),
  'fuga obstinada': maisUmDado('fuga', 'Fugir de um inimigo.', teste),
  'correria desesperada': maisUmDado('correria', 'Fugir numa perseguição.', teste),
  'doutor em emergencias': soma('doutor', 5, 'Tratar doença ou veneno.', (c) => em(c, 'medicina')),
  'ruido branco': comDado('ruido', '1d6', 'Num lugar movimentado, com muitas conversas.', (c) => em(c, 'investigacao', 'percepcao')),
  'sussurros e vultos': { dica: 'Tira 2 de Sanidade.', opcoes: (c) => se(em(c, ...['diplomacia', 'enganacao', 'intimidacao', 'intuicao']), { id: 'vultos', rotulo: '+5', custo: 0, san: 2, efeito: { teste: 5 } }) },
  'turno invertido': soma('turno', 2, 'Contra o que deixaria você inconsciente.', resistencia),
  'direcao defensiva': soma('defensiva', 2, 'Dirigindo ou dentro do veículo. A Defesa também sobe 2: some à mão.', resistencia),
  'conhecimento oculto': soma('oculto', 2, 'Contra a criatura que você identificou, até o fim da missão.', (c) => !c.ataque && c.pericia !== 'luta'),
  'registrar o paranormal': soma('registrar', 5, 'Contra a presença da criatura que você registrou.', (c) => em(c, 'vontade')),
  'analise combativa': soma('combativa', 5, 'Usando Ciente das Cicatrizes.', (c) => em(c, 'investigacao', 'percepcao', 'medicina', 'ciencias', 'ocultismo')),
  // Trocar de perícia
  'existe uma explicacao': comPericia('explicacao', 'ciencias', 'Qualquer teste de Ocultismo.', (c) => em(c, 'ocultismo')),
  'ciente das cicatrizes': {
    dica: 'Pista ligada a armas ou ferimentos.',
    opcoes: (c) => se(em(c, 'investigacao', 'percepcao', 'medicina', 'ciencias', 'ocultismo'), ...['luta', 'pontaria'].map((p) => ({ id: `cicatrizes-${p}`, rotulo: `Usar ${nomePericia(p)}`, custo: 0, texto: `com ${nomePericia(p)}`, efeito: { pericia: p }, exclusivo: 'pericia' }))),
  },
  'estalos macabros': {
    dica: 'Distrair ou fintar alguém.',
    opcoes: (c) =>
      se(
        em(c, 'enganacao', 'furtividade'),
        { id: 'estalos', rotulo: 'Usar Ocultismo', texto: 'com Ocultismo', efeito: { pericia: 'ocultismo' }, exclusivo: 'pericia' },
        { id: 'estalos-pessoa', rotulo: 'Pessoa ou animal: +5', texto: 'com Ocultismo e +5', efeito: { pericia: 'ocultismo', teste: 5 }, exclusivo: 'pericia' },
      ),
  },
  'estudar fraquezas': {
    dica: 'Só contra o ser que você estudou, até o fim da missão.',
    opcoes: (c) => {
      const pistas = c.agente.scene.effects.filter((x) => x === 'estudo:fraqueza').length
      return se(pistas > 0 && !resistencia(c), { id: 'fraquezas', rotulo: `+${pistas}`, texto: `+${pistas} contra o ser estudado`, efeito: { teste: pistas } })
    },
  },
  'caligrafia eficiente': { dica: 'Testes para identificar rituais.', opcoes: (c) => se(em(c, 'ocultismo'), { id: 'caligrafia', rotulo: '+5', texto: '+5 para identificar um ritual', efeito: { teste: 5 } }) },
  terapia: comPericia('terapia', 'profissao', 'Se a sua Profissão é psicólogo.', (c) => em(c, 'diplomacia'), 0),
  informado: comPericia('informado', 'atualidades', 'Testes sobre informações, se o mestre permitir.', teste, 0),
  'pesquisador cientifico': comPericia('pesquisador', 'ciencias', 'Identificar criaturas ou animais.', (c) => em(c, 'ocultismo', 'sobrevivencia'), 0),
  'curiosidade oculta': comPericia('curiosidade', 'ocultismo', 'Qualquer teste de Vontade.', (c) => em(c, 'vontade')),
  conexoes: comPericia('conexoes', 'diplomacia', 'Se um contato seu puder ajudar, com 10 minutos.', teste),
}

/** Na barra e na lista, o nome sai da ficha; aqui, os que não têm custo no catálogo mas gastam. */
const CUSTOS: Record<string, number> = { 'segurar o gatilho': 2, eloquencia: 1, 'modificador paranormal': 2, conexoes: 2, 'estalos macabros': 1 }
/** O PE destas é pago em outro momento: na rolagem, não custam. */
const SEM_CUSTO = new Set(['mosh pit', 'entrada triunfal', 'conhecimento de direcao precognitiva', 'paralinguistica ampliada', 'catalogo de criaturas ambulante', 'sinestesia paranormal', 'assassinar', 'nos olhos do monstro', 'paranoia defensiva', 'magnum opus', 'atraente', 'nao e fantasia, e cosplay!', 'fraternidade gauderia', 'registrar o paranormal'])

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
  lista.push(...opcoesDosItens({ agente, pericia, atributo, ataque, arma }))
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
const COM_PREPARO = new Set(['frase de efeito', 'mosh pit', 'entrada triunfal', 'sinestesia paranormal', 'nos olhos do monstro', 'paranoia defensiva', 'assassinar', 'arma de sangue', 'membro fantasma', 'forca opressora', 'fraternidade gauderia', 'registrar o paranormal', 'ruido branco', 'ser amaldicoado', 'ser macabro', 'ser assustador', 'ser testado', 'ser expurgado', 'analise combativa', 'alvo-prioritario'])

/** Onde a habilidade se usa, para a aba Habilidades. */
export function ondeAparece(titulo: string): 'Combate' | 'Perícias' | null {
  if (!OPCOES[titulo] || COM_PREPARO.has(titulo)) return null
  return Object.keys(OPCOES).indexOf(titulo) < Object.keys(OPCOES).indexOf('saber e poder') ? 'Combate' : 'Perícias'
}
