// Itens que atingem alguém: granadas, armadilhas, taser, spray... O que a área faz no mapa e o que acontece em quem é
// alvo, na linguagem de `especiais.ts`, com DT no lugar do número. Só números e resumos nossos (Livro de Regras,
// p. 63 a 67 e 146 a 151; Sobrevivendo ao Horror, p. 41 a 45 e 57 a 61; Arquivos Secretos 1, 4 e 9). Puro, testado.
// O botão do item fica em `usosDeItem.ts`; na mesa, `rituaisDaFicha` acha o item pelo nome da rolagem.

import type { ChaveAlcance } from './mesa/alcance'
import type { AreaDoRitual } from './rituaisDeArea'
import type { Atributo } from './regras'

interface Comum {
  /** O nome na rolagem. */
  nome: string
  /** Atributo da DT, ou a DT pronta; null = sem teste. */
  dt: Atributo | number | null
  /** Somado à DT. */
  mais?: number
}
export interface ItemDeArea extends Comum {
  area: AreaDoRitual
}
export interface ItemNoAlvo extends Comum {
  /** Sem ele, quem mede é o ataque ou o mestre. */
  alcance?: ChaveAlcance
  partes: string
  lembrete?: string
}

const LARANJA = '#f08c2e'
const explosao = (partes: string, mais: Partial<AreaDoRitual> = {}): AreaDoRitual => ({ raio: 6, cor: LARANJA, partes, ...mais })

export const ITENS_DE_AREA: Record<string, ItemDeArea> = {
  'granada-de-fragmentacao': { nome: 'Granada de fragmentação', dt: 'AGI', area: explosao('8d6 Perfuração; ref DT metade') },
  'granada-incendiaria': { nome: 'Granada incendiária', dt: 'AGI', area: explosao('6d6 Fogo; fica em-chamas; ref DT metade') },
  'granada-de-pem': { nome: 'Granada de PEM', dt: 'AGI', area: explosao('6d6 Impacto; fica paralisado 1; fort DT metade', { raio: 18, lembrete: 'Só fere criaturas de Energia, uma vez por cena: tire a marca dos outros. Os aparelhos param até o fim da cena.' }) },
  dinamite: { nome: 'Dinamite', dt: 'AGI', area: explosao('8d6 Impacto+Fogo; fica em-chamas; ref DT metade') },
  'explosivo-plastico': { nome: 'Explosivo plástico', dt: 'INT', area: explosao('16d6 Impacto; ref DT metade', { raio: 3 }) },
  'mina-antipessoal': { nome: 'Mina antipessoal', dt: 'INT', area: explosao('12d6 Perfuração; ref DT metade', { cone: true, lembrete: 'Arraste a ponta para virar o cone.' }) },
  'galao-vermelho': { nome: 'Galão vermelho', dt: 25, area: explosao('12d6 Fogo; fica em-chamas; ref DT metade', { fica: true, volta: 'comeco', emSeguida: '1d6 Fogo', lembrete: 'O chão continua queimando até alguém apagar.' }) },
  'as04-granada-ctrl-c-ctrl-v': { nome: 'Granada Ctrl+C Ctrl+V', dt: 'AGI', area: explosao('8d6 Energia; ref DT metade', { lembrete: 'Role 1d4: par explode de novo, até a quarta vez.' }) },
  'as04-granada-de-gas-lacrimogeneo': { nome: 'Granada de gás lacrimogêneo', dt: 'AGI', area: explosao('4d6 Químico; fica enjoado cena; fort DT metade') },
  'granada-de-atordoamento': { nome: 'Granada de atordoamento', dt: 'AGI', area: explosao('fica atordoado 1; passa ofuscado, surdo 1; fort DT anula', { cor: '#f4f4f4' }) },
  'granada-de-fumaca': { nome: 'Granada de fumaça', dt: null, area: explosao('fica cego', { cor: '#9a9aa2', fica: true, volta: 'comeco', rodadas: 2, lembrete: 'Aqui dentro, camuflagem total. Quem sai volta a enxergar: tire a condição.' }) },
  'granada-de-gas-sonifero': { nome: 'Granada de gás sonífero', dt: 'AGI', area: explosao('fica exausto 1; passa fatigado 1d4; fort DT anula', { cor: '#d9d9e3', fica: true, depois: true, volta: 'comeco', rodadas: 2, lembrete: 'Quem ficou exausto passa a fatigado depois. Fora de combate: inconsciente e caído.' }) },
  'as04-granada-de-tinta': { nome: 'Granada de tinta', dt: 'AGI', area: explosao('fica vulneravel cena; ref DT anula', { cor: '#3fd0c0', lembrete: 'Quem falha também tem −2d20 em Furtividade até o fim da cena.' }) },
  'estrepes-saco': { nome: 'Estrepes', dt: 'AGI', area: { raio: 0.75, cor: LARANJA, fica: true, lembrete: 'Quem resiste a todo o dano não fica lento.', botao: { nome: 'Pisou aqui', partes: '1d4 Perfuração; fica lento; ref DT anula' } } },
  'faixa-de-pregos': { nome: 'Faixa de pregos', dt: 'AGI', area: { raio: 9, linha: true, cor: LARANJA, fica: true, lembrete: 'Pneus furam: o veículo anda a metade.', botao: { nome: 'Passou aqui', partes: '1d4 Perfuração; fica lento; ref DT anula' } } },
  'amarras-de-elemento': { nome: 'Armadilha de amarras', dt: 'INT', area: { raio: 1.5, cor: '#a463f2', fica: true, lembrete: 'Só criaturas vulneráveis ao elemento. Terreno difícil.', botao: { nome: 'Criatura atravessou', partes: 'fica imovel cena; ref DT anula' } } },
  'mandibula-agonizante': { nome: 'Mandíbula Agonizante', dt: null, area: { raio: 30, cor: '#d9363e', fica: true, lembrete: 'Cobre qualquer outro som até o fim da cena.', botao: { nome: 'Atrair criatura de Sangue', partes: 'von 35 anula', lembrete: 'Quem falha vai até a mandíbula para comê-la.' } } },
  'as03-gaiola-do-corvo': { nome: 'Gaiola do Corvo', dt: 'VIG', area: { raio: 18, cor: '#4a4652', partes: '3d10 Morte; fort DT metade', fica: true, depois: true, volta: 'comeco', lembrete: 'Terreno difícil. Quem ficar morrendo aqui é levado para dentro da gaiola, e ela se fecha: apague a área.' } },
  'as07-sal-dourado': { nome: 'Sal Dourado', dt: 20, area: { raio: 1.5, cor: '#e0b64a', fica: true, lembrete: 'Só criaturas de Energia com VD 80 ou menos. Quem passa cruza; quem falha não cruza até o fim da cena.', botao: { nome: 'Tentou cruzar', partes: 'fica enjoado cena; passa fatigado cena; von DT anula' } } },
  'bateria-reversa': { nome: 'Bateria Reversa', dt: null, area: { raio: 3, noAutor: true, cor: '#a463f2', partes: '12d6 Energia' } },
}

export const ITENS_NO_ALVO: Record<string, ItemNoAlvo> = {
  taser: { nome: 'Taser', dt: 'AGI', alcance: 'toque', partes: '1d6 Eletricidade; fica atordoado 1; fort DT' },
  'as09-pistola-taser': { nome: 'Choque da pistola', dt: 'AGI', partes: 'fica atordoado 1; fort DT anula', lembrete: 'Só se o ataque acertou, uma vez por cena em cada alvo.' },
  'spray-de-pimenta': { nome: 'Spray de pimenta', dt: 'AGI', alcance: 'toque', partes: 'fica cego 1d4; fort DT anula' },
  'lanterna-tatica': { nome: 'Lanterna nos olhos', dt: null, alcance: 'curto', partes: 'fica ofuscado 1', lembrete: 'Imune à lanterna pelo resto da cena.' },
  'pistola-de-dardos': { nome: 'Dardo sonífero', dt: 'AGI', partes: 'fica inconsciente cena; passa desprevenido, lento 1; fort DT anula', lembrete: 'Só se o ataque acertou.' },
  'amarras-de-elemento': { nome: 'Laçar com amarras', dt: 'AGI', alcance: 'curto', partes: 'fica paralisado; von DT anula; turno', lembrete: 'Só criaturas vulneráveis ao elemento. Manter custa 1 PE por rodada.' },
  'tela-do-pesadelo': { nome: 'Tela do Pesadelo', dt: 'PRE', mais: 5, partes: '4d6 Mental; fica atordoado; von DT anula; turno', lembrete: 'Quando alguém tocar na tela. Outra pessoa pode quebrá-la.' },
  'camera-obscura': { nome: 'Câmera Obscura', dt: 'PRE', mais: 10, alcance: 'curto', partes: '6d6 Frio; von DT anula', lembrete: 'Só fere criatura que se esconde, some ou é incorpórea. Quem falha perde isso até o fim da cena.' },
  'camera-de-aura-paranormal': { nome: 'Foto reveladora', dt: 'PRE', alcance: 'curto', partes: 'von DT anula', lembrete: 'Quem falha perde a camuflagem e a invisibilidade e fica corpóreo até o fim da cena.' },
  'as01-arpao-do-pescador': { nome: 'Arpão fincado', dt: null, alcance: 'curto', partes: 'fica lento', lembrete: 'Arrancar: ação padrão e Atletismo contra a DT de Força.' },
  'as02-machado-do-mutilador': { nome: 'Corte do Mutilador', dt: null, partes: 'fica sangrando', lembrete: 'Só se o ataque acertou. Acumula: cada vez a mais tira outro 1d6 por rodada, somado à mão.' },
  'as02-punhal-x': { nome: 'Cegueira do Punhal X', dt: null, partes: 'fica cego 1', lembrete: 'Só se o ataque com os 2 PE acertou, uma vez por cena em cada alvo.' },
  'as03-cranio-dominador': { nome: 'Correntes do Crânio', dt: 'PRE', alcance: 'curto', partes: 'fica paralisado cena; ref DT anula', lembrete: 'Até dois alvos. Só sai quem quebrar a corrente: Defesa 10, resistência 10, 20 de Vida.' },
  'as06-lanca-nitrogenio': { nome: 'Congelamento', dt: 'AGI', partes: 'fica enredado; passa lento; fort DT anula', lembrete: 'Um ataque só contra todos na linha. Uma ação padrão quebra o gelo.' },
  'as01-marreta-transtornada': { nome: 'Osso quebrado', dt: 'FOR', alcance: 'toque', partes: 'fica fraco; fort DT anula', lembrete: 'Só no acerto crítico. Quem já está fraco por ela fica debilitado.' },
}

/** Trocam o botão de PE que vinha só do custo do catálogo. */
export const USO_COMPLETO = new Set(['talisma-da-sorte', 'peitoral-da-segunda-chance', 'punhos-enraivecidos', 'relogio-de-arnaldo', 'bateria-reversa', 'amarras-mortais', 'tela-do-pesadelo', 'as02-machado-do-mutilador', 'as02-faca-predadora', 'as02-punhal-x', 'as03-garra-do-harpia', 'as03-cranio-dominador', 'as03-dupla-obsessiva-maca', 'as06-anel-invertido', 'as09-machado-tatico'])
