// Rituais de área: o tamanho no mapa, o que fazem ao conjurar, o que fazem a cada turno em quem está dentro e o que
// o mestre pode acionar depois. `partes` usa a linguagem de `especiais.ts`, com DT no lugar do número e OCULTISMO no
// do total de quem conjurou. Só números e resumos nossos (Livro de Regras, p. 126 a 143; Sobrevivendo ao Horror,
// p. 50 e 53; Arquivos Secretos 2, p. 66). Puro, testado.

import { chaveDaArea } from './especiais'
import { ITENS_DE_AREA } from './itensNaMesa'
import { ritualNoCatalogo } from './ritualNoCatalogo'

/** Quando a área age sozinha: no começo da vez de cada um que está dentro, ou no começo ou fim da vez de quem conjurou. */
export type QuandoDaArea = 'comeco' | 'autor' | 'fimDoAutor'

export interface ModoDaArea {
  chave: string
  nome: string
  partes?: string
  /** Fica no mapa. */
  fica?: boolean
  lembrete?: string
}

export interface AreaDoRitual extends Omit<ModoDaArea, 'chave' | 'nome'> {
  /** Em metros. */
  raio: number
  /** Em volta de quem conjurou. */
  noAutor?: boolean
  /** Anda junto com quem conjurou. */
  segue?: boolean
  /** Quem conjurou não sofre. */
  poupa?: boolean
  /**
   * O livro fala em alvo: quem conjurou escolhe quem é afetado, e os do lado dele ficam de fora até ele querer. Sem
   * isto, a área pega todos os seres, como em "seres na área".
   */
  escolhe?: boolean
  /** Tipos de dano a que os afetados ficam vulneráveis. */
  vulneravel?: string[]
  /** O que acontece com quem tenta sair; quem falha continua dentro. */
  aoSair?: { partes: string; lembrete: string }
  /** Age de novo sozinha, com as mesmas partes. */
  volta?: QuandoDaArea
  /** Só age depois, e não ao conjurar. */
  depois?: boolean
  /** Em quem já está agarrado, no lugar das partes. */
  noAgarrado?: string
  /** Rodadas de quem conjurou. */
  rodadas?: number
  /** O dano rolado é multiplicado. */
  vezes?: number
  /** O que o mestre aciona na hora certa; `acaba`: a área some depois. */
  botao?: { nome: string; partes: string; lembrete?: string; acaba?: boolean }
  /** Quanto muda a DT dos rituais conjurados de dentro. */
  dt?: number
  opcoes?: ModoDaArea[]
  /** Apaga as luzes de dentro. */
  apaga?: boolean
  /** Um cone ou uma linha desse tamanho, em vez de um círculo. */
  cone?: boolean
  linha?: boolean
  cor?: string
  /** O que faz quando volta, se for diferente. */
  emSeguida?: string
  /** Uma cópia de quem conjurou, em vez de uma área. */
  copia?: boolean
}

/** Por forma: 0 normal, 1 discente, 2 verdadeiro. */
const TABELA: Record<string, (f: number) => AreaDoRitual | null> = {
  'as04-backup': (f) => (f === 2 ? { raio: 9, fica: true, depois: true, cor: '#a463f2', lembrete: 'A cópia fica aqui. Ao trocar de lugar e dissipar, vale onde o corpo estava e onde aparece: marque quem está perto dos dois.', botao: { nome: 'Trocou e dissipou', partes: '6d6 Energia; ref DT metade', acaba: true } } : null),
  'apagar-as-luzes': (f) => ({ raio: f ? 36 : 9, noAutor: true, apaga: true, lembrete: `Quem conjurou${f === 2 ? ' e até outros cinco enxergam' : ' enxerga'} no escuro até o fim da cena.` }),
  'as02-capturar-momento': (f) => ({ raio: 18, fica: true, escolhe: true, lembrete: 'Quem conjurou vê e ouve o que acontece aqui, com ação padrão. Até três símbolos. Notar: Intuição ou Ocultismo contra a DT.', ...(f && { botao: { nome: 'Explodir', partes: `${f === 2 ? '8d8' : '4d8'} Morte; fort DT metade`, acaba: true } }) }),
  'aurora-da-verdade': (f) => ({ raio: f ? 9 : 3, fica: true, poupa: !!f, partes: 'von DT anula', lembrete: 'Quem falha só fala a verdade. Aqui dentro, ninguém se esconde, se camufla nem fica invisível.' }),
  cineraria: (f) => ({ raio: 6, fica: true, dt: 5, lembrete: ['Rituais conjurados aqui dentro têm DT +5, já somada pela mesa.', 'Rituais conjurados aqui dentro têm DT +5, já somada pela mesa, e custam 2 PE a menos.', 'Rituais conjurados aqui dentro têm DT +5, já somada pela mesa, custam 2 PE a menos e causam o dano máximo.'][f] }),
  'deflagracao-de-energia': (f) => ({ raio: 15, noAutor: true, poupa: true, escolhe: f === 2, partes: '3d10 Energia; fort DT metade', vezes: 10, lembrete: `O dano já vem multiplicado por 10. Aparelhos e armas de fogo de quem falha quebram; de quem passa, param por 1d4 rodadas` }),
  'dissonancia-acustica': (f) => (f === 2 ? { raio: 6, fica: true, lembrete: 'Nenhum som sai daqui. Dentro, todos falam, ouvem e conjuram.' } : { raio: f ? 3 : 6, fica: true, partes: 'fica surdo', volta: 'comeco', lembrete: 'Aqui dentro ninguém conjura rituais. Quem sai volta a ouvir: tire a condição.' }),
  'fim-inevitavel': (f) => ({ raio: 90, fica: true, depois: true, poupa: !!f, escolhe: f === 2, volta: 'autor', rodadas: 4 + f, partes: 'fica caido; fort DT anula', lembrete: `Quem falha também é puxado 30 m. Quem se segura, com um movimento, tem +5. Começar o turno tocando o vácuo: 100 de Morte.` }),
  'involucro-de-carne': () => ({ raio: 0, copia: true, lembrete: 'A cópia obedece a uma ordem por ação de movimento e se desfaz com 0 PV ou fora do alcance curto.' }),
  'miasma-entropico': (f) => ({ raio: 6, partes: `${f ? '6d8 Morte' : '4d8 Químico'}; fica enjoado 1; fort DT metade`, ...(f === 2 && { fica: true, volta: 'comeco' as const, rodadas: 3 }) }),
  'nuvem-de-cinzas': (f) => ({ raio: 6, fica: true, lembrete: `Aqui dentro: camuflagem a 1,5 m e total a 3 m ou mais.${f ? ' Os escolhidos enxergam.' : ''}${f === 2 ? ' Todos andam no máximo 3 m e têm −2 no ataque.' : ''}` }),
  paradoxo: (f) => (f === 1
    ? { raio: 0.75, fica: true, lembrete: 'A esfera voa 9 m com uma ação de movimento e fere cada um uma vez por rodada.', botao: { nome: 'Passar em alguém', partes: '4d6 Morte; fort DT metade' } }
    : { raio: 6, partes: `${f ? '13d6' : '6d6'} Morte; fort DT metade`, ...(f && { lembrete: 'Quem cair a 0 PV faz outra Fortitude, na mesma DT, ou morre.' }) }),
  'poeira-da-podridao': (f) => ({ raio: 6, fica: true, volta: 'comeco', partes: `4d8${f === 2 ? '+16' : ''} Morte; fort DT metade`, lembrete: 'Quem falha não recupera PV por 1 rodada.' }),
  'presenca-do-medo': () => ({ raio: 9, noAutor: true, segue: true, escolhe: true, fica: true, volta: 'comeco', partes: '5d8 Medo; mental 5d8; fica atordoado 1; von DT metade', lembrete: 'Atordoa só uma vez por cena em cada um.' }),
  purgatorio: () => ({ raio: 6, fica: true, escolhe: true, vulneravel: ['Balístico', 'Corte', 'Impacto', 'Perfuração'], lembrete: 'Os afetados levam o dobro de balístico, corte, impacto e perfuração. Quem tenta sair fica seguro até o teste.', aoSair: { partes: '6d6 Sangue; fort DT', lembrete: 'Quem passa sai. Quem falha fica e perde o movimento. Fechar deixa sair sem teste.' } }),
  'rejeitar-nevoa': (f) => ({ raio: 6, fica: true, dt: f ? -5 : 0, lembrete: `Rituais conjurados aqui dentro custam 2 PE a mais por círculo e demoram um passo a mais.${f ? ' A DT deles cai 5, já descontada pela mesa.' : ''}${f === 2 ? ' O dano deles é o mínimo.' : ''}` }),
  'tentaculos-de-lodo': (f) => ({ raio: f === 2 ? 9 : 6, fica: true, escolhe: true, volta: 'autor', partes: 'fica agarrado; luta OCULTISMO anula', noAgarrado: `${f === 2 ? '6d6' : '4d6'} Impacto+Morte; luta OCULTISMO anula`, lembrete: 'Terreno difícil. Agarra com Ocultismo; quem já está agarrado é esmagado.' }),
  'transfigurar-agua': (f) => ({ raio: 30, opcoes: [
    { chave: 'congelar', nome: 'Congelar', partes: 'fica imovel', fica: true, lembrete: 'Só em quem está nadando. Soltar: ação padrão e Atletismo contra a DT.' },
    { chave: 'evaporar', nome: 'Evaporar', partes: `${f === 2 ? '10d8' : '5d8'} Energia; fort DT metade`, lembrete: 'Criaturas de Morte sofrem o dobro.' },
    { chave: 'nivel', nome: 'Derreter, encher ou partir', fica: true, lembrete: 'A água sobe ou desce até 4,5 m.' },
  ] }),
  'transfigurar-terra': (f) => ({ raio: f ? 3 : 2.25, opcoes: [
    { chave: 'teto', nome: 'Amolecer o teto', partes: '10d6 Impacto; ref DT metade' },
    { chave: 'solidificar', nome: 'Solidificar', partes: 'fica agarrado', fica: true, lembrete: 'Só em quem pisa em lama ou areia. Soltar: ação padrão e Atletismo contra a DT.' },
    { chave: 'chao', nome: 'Amolecer o chão ou modelar', fica: true, lembrete: 'Terreno difícil, ou paredes com 50 PV e resistência 8.' },
  ] }),
  'vomitar-pestes': (f) => ({ raio: f === 2 ? 3 : 1.5, fica: true, depois: true, volta: 'fimDoAutor', partes: `5d12 Sangue;${f ? ' fica agarrado;' : ''} ref DT metade`, lembrete: `O enxame anda ${f === 2 ? '18' : '12'} m com uma ação de movimento de quem conjurou.${f ? ' Soltar: ação padrão e Acrobacia ou Atletismo.' : ''}` }),
}

export const RITUAIS_DE_AREA = Object.keys(TABELA)

/** Pelo id do catálogo; null = não é de área, ou nada a fazer no mapa. */
export const areaDoRitual = (id: string, forma: number): AreaDoRitual | null => (Object.hasOwn(TABELA, id) && forma >= 0 && forma < 3 ? TABELA[id](forma) : Object.hasOwn(ITENS_DE_AREA, id) ? ITENS_DE_AREA[id].area : null)

/** Do ritual ou do item. */
export const nomeDaArea = (id: string) => ritualNoCatalogo({ catalogId: id, name: '' })?.nome ?? (Object.hasOwn(ITENS_DE_AREA, id) ? ITENS_DE_AREA[id].nome : 'Ritual')

/** O perigo do que a área faz (`perigos.ts`). */
export const chaveDasPartes = (id: string, partes: string, dt: number, lembrete = '', ocultismo = 0) =>
  chaveDaArea(nomeDaArea(id), partes.replace('OCULTISMO', String(Math.max(0, ocultismo))).replace('DT', String(dt)), lembrete, id)
