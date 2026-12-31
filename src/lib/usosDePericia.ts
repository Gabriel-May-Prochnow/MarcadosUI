// O que dá para fazer com cada perícia, com a DT do livro num toque (puro, testado): só números e resumos nossos.
// Livro de Regras, p. 47 a 55; usos novos dos Arquivos Secretos 1, 4, 5 e 7. Quem rola é `usarPericia` (`rolagens.ts`).

import type { ChaveAjuda } from './ajudas'
import type { Agente } from './esquema'

export interface Dificuldade {
  rotulo: string
  dt: number
}

export interface UsoDePericia {
  chave: string
  nome: string
  explica: string
  /** Grau mínimo: 5 treinado, 10 veterano. */
  treino?: 5 | 10
  /** Sem DT fixa: o que se compara com o resultado. */
  contra?: string
  dts?: Dificuldade[]
  /** Sem o kit, −5. */
  kit?: true
  /** O que a pessoa pode marcar antes de rolar. */
  ajustes?: { rotulo: string; dados?: number; bonus?: number; dt?: number }[]
  /** Cada vez que já foi feito aumenta a DT em 5; o texto pergunta quantas. */
  vezes?: string
  /** Um número que soma à DT; o texto pergunta qual. */
  soma?: string
  custo?: number
  passa?: string | ((total: number, dt: number) => string)
  falha?: string
  /** Falha por 5 ou mais. */
  falhaFeia?: string
  /** Efeito que entra na própria ficha até o fim da cena (`efeitosDeCena.ts`). */
  efeito?: { passa: string; falha?: string; /** Quantas vezes o efeito conta, pelo resultado. */ forca?: (total: number, dt: number) => number }
  /** Condição da própria ficha que sai quando passa. */
  tira?: string
  /** Na mesa, o que acontece na ficha do aliado escolhido. */
  aliado?: ChaveAjuda
}

/** O resultado são quadrados a mais, e não algo a comparar. */
export const ANDAR = 'Quadrados a mais'

const dts = (...lista: [string, number][]): Dificuldade[] => lista.map(([rotulo, dt]) => ({ rotulo, dt }))
const pressa = (dados: number) => ({ rotulo: `Às pressas, −${dados}d20`, dados: -dados })
const terreno = dts(['Campo aberto', 15], ['Mata fechada', 20], ['Região extrema', 25])
const acalmar: UsoDePericia = { chave: 'acalmar', nome: 'Acalmar', explica: 'Ação padrão, em quem está enlouquecendo ao seu lado.', dts: dts(['Acalmar', 20]), vezes: 'Já acalmaram a pessoa nesta cena', passa: 'A pessoa deixa de enlouquecer e fica com 1 de Sanidade', falha: 'A pessoa continua enlouquecendo', aliado: 'pericia:acalmar' }

export const USOS_DE_PERICIA: Record<string, UsoDePericia[]> = {
  acrobacia: [
    { chave: 'equilibrio', nome: 'Equilibrar-se', explica: 'Ação de movimento: anda metade, desprevenido. Dano pede outro teste.', dts: dts(['Escorregadio', 10], ['Estreito', 15], ['Corda', 20]), ajustes: [{ rotulo: 'Andar tudo, −1d20', dados: -1 }], passa: 'Avança', falha: 'Não avança', falhaFeia: 'Cai' },
    { chave: 'levantar', nome: 'Levantar rápido', treino: 5, explica: 'Caído, precisa ter uma ação de movimento guardada.', dts: dts(['Levantar', 20]), passa: 'De pé, como ação livre', falha: 'Gasta a ação de movimento e continua caído', tira: 'caido' },
    { chave: 'escapar', nome: 'Escapar de amarras', explica: 'Ação completa. Cordas: Agilidade de quem amarrou, +10.', dts: dts(['Algemas', 30]), contra: 'Cordas', passa: 'Solta-se', falha: 'Continua preso' },
    { chave: 'aperto', nome: 'Espaço apertado', treino: 5, explica: 'Ação completa, por onde só passa a cabeça.', dts: dts(['Passar', 25]), passa: 'Avança metade do deslocamento', falha: 'Não passa' },
    { chave: 'inimigo', nome: 'Passar por inimigo', explica: 'Durante o movimento. O espaço dele é terreno difícil.', contra: 'Acrobacia, Iniciativa ou Luta dele' },
    { chave: 'amortecer', nome: 'Amortecer queda', treino: 10, explica: 'Reação, ao cair.', dts: dts(['Amortecer', 15]), passa: (total, dt) => `Tira ${1 + Math.floor((total - dt) / 5)}d6 do dano da queda. Se zerar, cai de pé`, falha: 'Sofre a queda inteira' },
  ],
  adestramento: [
    { chave: 'animal', nome: 'Acalmar animal', explica: 'Ação completa.', dts: dts(['Acalmar', 25]), passa: 'O animal se acalma', falha: 'Continua agressivo' },
    { chave: 'manejar', nome: 'Manejar animal', explica: 'Ação de movimento, numa tarefa que ele já conhece.', dts: dts(['Manejar', 15]), passa: 'Ele obedece', falha: 'Ele não obedece' },
    { chave: 'cavalgar', nome: 'Cavalgar', explica: 'Terreno plano não pede teste.', dts: dts(['Terreno ruim', 15], ['Muito ruim', 20]), passa: 'Segue montado', falha: 'Cai da montaria: 1d6 de dano' },
    { chave: 'montar', nome: 'Montar de uma vez', explica: 'Para montar como ação livre.', dts: dts(['Montar', 20]), passa: 'Montou como ação livre', falha: 'Precisa da ação de movimento', falhaFeia: 'Cai no chão' },
    { chave: 'galopar', nome: 'Galopar', explica: 'Ação completa, em linha reta: anda o deslocamento mais tantos quadrados quanto o resultado.', contra: ANDAR },
  ],
  artes: [{ chave: 'impressionar', nome: 'Impressionar', explica: 'Depois de rolar, diga se venceu: muda os testes de Presença com essa pessoa.', contra: 'Vontade dela', efeito: { passa: 'uso:impressionou', falha: 'uso:decepcionou' } }],
  atletismo: [
    { chave: 'escalar', nome: 'Escalar', explica: 'Ação de movimento: sobe metade, desprevenido. Dano pede outro teste.', dts: dts(['Com apoios', 10], ['Portão', 15], ['Muro', 20], ['Liso', 25]), ajustes: [{ rotulo: 'Subir tudo, −1d20', dados: -1 }], passa: 'Avança', falha: 'Não avança', falhaFeia: 'Cai' },
    { chave: 'nadar', nome: 'Nadar', explica: 'Ação de movimento, um teste por rodada.', dts: dts(['Calma', 10], ['Agitada', 15], ['Tempestade', 20]), passa: 'Avança metade do deslocamento', falha: 'Boia, sem avançar', falhaFeia: 'Afunda' },
    { chave: 'saltar', nome: 'Salto longo', explica: 'Parte do movimento, com 6 m para correr antes.', dts: dts(['3 m', 10], ['4,5 m', 15], ['6 m', 20], ['7,5 m', 25]), ajustes: [{ rotulo: 'Sem impulso, DT +5', dt: 5 }], passa: 'Alcança', falha: 'Não alcança' },
    { chave: 'altura', nome: 'Salto em altura', explica: 'Parte do movimento, com 6 m para correr antes.', dts: dts(['1,5 m', 15], ['3 m', 30]), ajustes: [{ rotulo: 'Sem impulso, DT +5', dt: 5 }], passa: 'Alcança', falha: 'Não alcança' },
    { chave: 'correr', nome: 'Correr', explica: 'Ação completa, em linha reta: anda o deslocamento mais tantos quadrados quanto o resultado.', contra: ANDAR },
  ],
  atualidades: [{ chave: 'saber', nome: 'Lembrar', explica: 'Política, esporte, entretenimento.', dts: dts(['Comum', 15], ['Específico', 20], ['Raro', 25]), passa: 'Você sabe', falha: 'Não lembra' }],
  ciencias: [{ chave: 'saber', nome: 'Responder', explica: 'O simples não pede teste.', dts: dts(['Complexo', 20], ['Experimental', 30]), passa: 'Você sabe', falha: 'Não sabe' }],
  crime: [
    { chave: 'arrombar', nome: 'Arrombar', explica: 'Ação completa, com kit.', kit: true, dts: dts(['Comum', 20], ['Reforçada', 25], ['Cofre', 30]), passa: 'A fechadura abre', falha: 'Não abre' },
    { chave: 'furtar', nome: 'Furtar', explica: 'Ação padrão. A vítima percebe se passar em Percepção contra o seu resultado.', dts: dts(['Furtar', 20]), passa: 'Pegou, ou deixou, o objeto', falha: 'Não conseguiu' },
    { chave: 'ocultar', nome: 'Ocultar objeto', explica: 'Ação padrão. Quem revista tem +10.', contra: 'Percepção de quem olha' },
    { chave: 'sabotar', nome: 'Sabotar', treino: 10, explica: '1d4+1 ações completas, com kit.', kit: true, dts: dts(['Simples', 20], ['Complexo', 30]), ajustes: [pressa(1)], passa: 'Dispositivo sabotado', falha: 'Não conseguiu', falhaFeia: 'Algo sai errado: o mestre conta o quê' },
  ],
  diplomacia: [
    { ...acalmar, treino: 5 },
    { chave: 'atitude', nome: 'Mudar atitude', explica: 'Um minuto, uma vez por dia com cada pessoa. Por 10 ou mais, muda até duas categorias; falha por 5 ou mais piora uma.', contra: 'Vontade dela', ajustes: [pressa(2)] },
    { chave: 'persuadir', nome: 'Persuadir', explica: 'Um minuto ou mais. O mestre pode trocar a DT pela Vontade da pessoa.', dts: dts(['Pedir', 20]), ajustes: [{ rotulo: 'Custoso, −5', bonus: -5 }, { rotulo: 'Perigoso, −10', bonus: -10 }, { rotulo: 'Prestativa, +5', bonus: 5 }, { rotulo: 'Inamistosa, −5', bonus: -5 }], passa: 'A pessoa aceita', falha: 'A pessoa recusa' },
  ],
  enganacao: [
    { chave: 'mentir', nome: 'Mentir', explica: 'O que ninguém acreditaria perde dois dados.', contra: 'Intuição dela', ajustes: [{ rotulo: 'Implausível, −2d20', dados: -2 }] },
    { chave: 'fintar', nome: 'Fintar', treino: 5, explica: 'Ação padrão, em alcance curto. Se vencer, o alvo fica desprevenido contra o seu próximo ataque, até o fim do seu próximo turno.', contra: 'Reflexos do alvo' },
    { chave: 'disfarce', nome: 'Disfarce', treino: 5, explica: 'Dez minutos, com kit. Quem conhece a pessoa imitada tem +10.', kit: true, contra: 'Percepção de quem olha' },
    { chave: 'insinuar', nome: 'Insinuar', explica: 'Outros entendem se passarem em Intuição contra o seu resultado.', dts: dts(['Insinuar', 20]), passa: 'Só quem você quer entende', falha: 'A pessoa não entende', falhaFeia: 'A pessoa entende outra coisa' },
    { chave: 'intriga', nome: 'Espalhar intriga', explica: 'Um dia ou mais. Quem investigar a fonte usa o seu resultado como DT.', dts: dts(['Provável', 20], ['Improvável', 30]), passa: 'A fofoca pega', falha: 'Ninguém acredita' },
    { chave: 'falsificar', nome: 'Falsificar', treino: 10, explica: 'Assinatura ou carimbo próprio conta como complexo.', contra: 'Percepção de quem examina', ajustes: [{ rotulo: 'Complexo, −2d20', dados: -2 }] },
  ],
  fortitude: [{ chave: 'folego', nome: 'Manter o fôlego', explica: 'Correndo ou sem respirar, depois de tantas rodadas quanto o Vigor.', dts: dts(['Fôlego', 5]), vezes: 'Testes já feitos', passa: 'Aguenta mais uma rodada', falha: 'Correndo, fica fatigado. Sem respirar, cai a 0 de Vida e morrendo' }],
  furtividade: [
    { chave: 'esconder', nome: 'Esconder-se', explica: 'Ação livre, no fim do turno, onde haja esconderijo.', contra: 'Percepção de quem procura', ajustes: [{ rotulo: 'Andou tudo, −1d20', dados: -1 }, { rotulo: 'Atacou, −3d20', dados: -3 }] },
    { chave: 'seguir', nome: 'Seguir alguém', explica: 'Quem toma cuidado tem +5.', contra: 'Percepção da pessoa', ajustes: [{ rotulo: 'Lugar vazio, −5', bonus: -5 }] },
  ],
  intimidacao: [
    { chave: 'assustar', nome: 'Assustar', treino: 5, explica: 'Ação padrão, em alcance curto. Se vencer, abalado até o fim da cena; por 10 ou mais, antes apavorado por uma rodada.', contra: 'Vontade do alvo' },
    { chave: 'coagir', nome: 'Coagir', explica: 'Um minuto ou mais, ao lado da pessoa. Ela fica hostil. Contra ordem perigosa, tem +5.', contra: 'Vontade dela' },
  ],
  intuicao: [
    { chave: 'mentira', nome: 'Perceber mentira', explica: 'Alguém pode estar mentindo.', contra: 'Enganação dela' },
    { chave: 'pressentir', nome: 'Pressentir', treino: 5, explica: 'Só diz se há algo estranho, não o quê.', dts: dts(['Pressentir', 20]), passa: 'O mestre diz se há algo anormal', falha: 'Nada chama a atenção' },
  ],
  investigacao: [
    { chave: 'procurar', nome: 'Procurar', explica: 'De uma ação completa a um dia.', dts: dts(['Discreto', 15], ['Escondido', 20], ['Muito escondido', 30]), passa: 'Você encontra', falha: 'Nada encontrado' },
    { chave: 'interrogar', nome: 'Interrogar', explica: 'De uma hora a um dia. O que todos sabem não pede teste.', dts: dts(['Restrito', 20], ['Confidencial', 30]), passa: 'Você descobre', falha: 'Ninguém conta' },
  ],
  medicina: [
    { chave: 'socorros', nome: 'Primeiros socorros', explica: 'Ação padrão, em quem está morrendo ao seu lado.', kit: true, dts: dts(['Socorrer', 20]), vezes: 'Já socorreram a pessoa nesta cena', passa: 'A pessoa acorda, com 1 de Vida', falha: 'A pessoa continua morrendo', aliado: 'pericia:socorros' },
    { chave: 'tratar', nome: 'Tratamento', treino: 5, explica: 'Ação completa. Se passar, a pessoa tem +5 no próximo teste contra a doença ou o veneno: ela marca em Perigo.', kit: true, contra: 'DT da doença ou do veneno', ajustes: [{ rotulo: 'Em você, −1d20', dados: -1 }] },
    { chave: 'cuidados', nome: 'Cuidados prolongados', treino: 10, explica: 'Uma ação de interlúdio, para uma pessoa por ponto de Intelecto.', kit: true, dts: dts(['Cuidar', 20]), passa: 'Quem dormir recupera o dobro de Vida: cada um marca no interlúdio', falha: 'Sem efeito' },
    { chave: 'necropsia', nome: 'Necropsia', treino: 5, explica: 'Dez minutos.', kit: true, dts: dts(['Causa comum', 20], ['Rara', 30]), passa: 'Você sabe a causa e a hora da morte', falha: 'Não dá para dizer' },
  ],
  ocultismo: [
    { chave: 'criatura', nome: 'Identificar criatura', explica: 'Ação completa. Passou: uma característica, e mais uma a cada 5 acima. Falha por 5 ou mais: conclusão errada.', contra: 'DT da presença dela' },
    { chave: 'ritual', nome: 'Identificar ritual', explica: 'Reação, quando alguém conjura.', dts: dts(['1º círculo', 15], ['2º', 20], ['3º', 25], ['4º', 30]), passa: 'Você sabe qual é', falha: 'Não reconhece' },
    { chave: 'item', nome: 'Identificar item', explica: 'Item amaldiçoado, com uma ação de interlúdio; às pressas, ação completa.', dts: dts(['Identificar', 20]), ajustes: [pressa(2)], passa: 'Você conhece os poderes do item', falha: 'Não descobre' },
    { chave: 'saber', nome: 'Responder', explica: 'O simples não pede teste.', dts: dts(['Complexo', 20], ['Mistério', 30]), passa: 'Você sabe', falha: 'Não sabe' },
    { chave: 'concentrar', nome: 'Manter a concentração', explica: 'Ao conjurar numa situação difícil ou sofrer dano durante a execução. Ruim: caído, em tempestade, com proteção leve. Terrível: agarrado, com proteção pesada.', dts: dts(['Sofreu dano', 0], ['Situação ruim', 15], ['Situação terrível', 20]), soma: 'Custo do ritual, ou o dano sofrido', passa: 'O ritual continua', falha: 'O ritual não funciona, e o custo é perdido' },
    { chave: 'blindar', nome: 'Blindar a mente', treino: 10, custo: 1, explica: 'Ação completa. Num aliado ao lado, a DT é 25 e ele testa Vontade DT 20 para não perder 1d4 de Sanidade.', dts: dts(['Em você', 20]), passa: '+5 no seu próximo teste de Vontade: tire em "Nesta cena" depois dele', falha: 'Sem efeito', efeito: { passa: 'uso:blindar' } },
  ],
  percepcao: [
    { chave: 'observar', nome: 'Observar', explica: 'Alguém escondido: a DT é o teste dele.', dts: dts(['Difícil', 15], ['Ler lábios', 20], ['Quase invisível', 30]), passa: 'Você vê', falha: 'Não nota nada' },
    { chave: 'ouvir', nome: 'Ouvir', explica: 'Conversa por perto não pede teste.', dts: dts(['Sussurros', 15], ['Quem não se vê', 20]), ajustes: [{ rotulo: 'Atrás da porta, DT +5', dt: 5 }, { rotulo: 'Dormindo, −2d20', dados: -2 }], passa: 'Você ouve', falha: 'Não ouve nada' },
  ],
  pilotagem: [{ chave: 'pilotar', nome: 'Pilotar', explica: 'Um teste por turno. Veículo aéreo só com veterano.', dts: dts(['Situação ruim', 15], ['Terrível', 25]), passa: 'Mantém o controle', falha: 'Perde o controle: o mestre conta o quê' }],
  religiao: [
    acalmar,
    { chave: 'espirito', nome: 'Resguardar espírito', treino: 5, explica: 'Ação completa, em você ou em alguém ao lado. Se falhar, não dá para tentar de novo na mesma pessoa nesta cena.', dts: dts(['Resguardar', 20]), passa: '+2 em Vontade até o fim da cena', falha: 'Sem efeito', efeito: { passa: 'regra:espirito' }, aliado: 'pericia:espirito' },
    { chave: 'saber', nome: 'Responder', explica: 'Mitos, profecias, relíquias.', dts: dts(['Simples', 10], ['Complexo', 20], ['Mistério', 30]), passa: 'Você sabe', falha: 'Não sabe' },
    { chave: 'rito', nome: 'Rito', treino: 10, explica: 'Batizado, casamento, funeral.', dts: dts(['Celebrar', 20]), passa: 'A cerimônia dá certo', falha: 'A cerimônia não funciona' },
  ],
  sobrevivencia: [
    { chave: 'acampar', nome: 'Acampar', treino: 5, explica: 'Abrigo e comida para o grupo.', dts: terreno, ajustes: [{ rotulo: 'Clima ruim, −5', bonus: -5 }, { rotulo: 'Lugar árido, −5', bonus: -5 }], passa: 'O grupo pode dormir e se alimentar no interlúdio', falha: 'Sem abrigo nem comida' },
    { chave: 'orientar', nome: 'Orientar-se', explica: 'Um teste por dia de viagem, feito pelo guia.', dts: terreno, passa: 'Avança o normal', falha: 'Avança metade', falhaFeia: 'Perde-se e não avança no dia' },
    { chave: 'rastrear', nome: 'Rastrear', treino: 5, explica: 'Um teste por dia, à metade do deslocamento.', dts: dts(['Solo macio', 15], ['Comum', 20], ['Duro', 25]), ajustes: [{ rotulo: 'Escuro ou chuva, −1d20', dados: -1 }], passa: 'Segue os rastros', falha: 'Perde os rastros. Tentar de novo leva mais um dia' },
    { chave: 'animal', nome: 'Identificar animal', treino: 5, explica: 'Ação completa.', dts: dts(['Identificar', 20]), passa: 'Você conhece o animal', falha: 'Não reconhece' },
  ],
  tatica: [
    { chave: 'terreno', nome: 'Analisar terreno', explica: 'Ação de movimento.', dts: dts(['Analisar', 20]), passa: 'O mestre conta uma vantagem do lugar, se houver', falha: 'Nada de útil' },
    { chave: 'perigo', nome: 'Analisar perigo', treino: 5, explica: 'Ação de movimento, uma vez por cena. Até o fim do seu próximo turno.', dts: dts(['Analisar', 15]), passa: (total, dt) => `+${2 + Math.floor((total - dt) / 5)} nos testes e na Defesa`, falha: 'Sem efeito', efeito: { passa: 'uso:perigo', forca: (total, dt) => 2 + Math.floor((total - dt) / 5) } },
    { chave: 'plano', nome: 'Plano de ação', treino: 10, explica: 'Ação padrão, um aliado em alcance médio.', dts: dts(['Orientar', 20]), passa: '+5 na Iniciativa do aliado', falha: 'Sem efeito', aliado: 'pericia:plano' },
  ],
  tecnologia: [
    { chave: 'hackear', nome: 'Hackear', explica: '1d4+1 ações completas.', dts: dts(['Pessoal', 15], ['Profissional', 20], ['Governo', 25]), ajustes: [pressa(1)], passa: 'Você entrou', falha: 'Só pode tentar de novo com uma informação nova', falhaFeia: 'Podem rastrear você' },
    { chave: 'arquivo', nome: 'Localizar arquivo', explica: 'Num sistema a que você já tem acesso.', dts: dts(['Pessoal', 15], ['Rede pequena', 20], ['Corporativa', 25]), passa: 'Arquivo encontrado', falha: 'Não encontrou' },
    { chave: 'operar', nome: 'Operar dispositivo', explica: 'Câmeras, alarmes, travas. 1d4+1 ações completas, com kit.', kit: true, dts: dts(['Comum', 15], ['Profissional', 20], ['Protegido', 25]), ajustes: [pressa(1)], passa: 'O dispositivo é seu', falha: 'Não conseguiu' },
    { chave: 'pesquisar', nome: 'Pesquisar na internet', explica: 'Ação completa, sobre um lugar ou uma pessoa.', dts: dts(['Pesquisar', 5]), passa: (total, dt) => { const n = 1 + Math.floor((total - dt) / 5); return `${n} ${n === 1 ? 'informação' : 'informações'}` }, falha: 'Nada encontrado' },
    { chave: 'trilha', nome: 'Rastrear aparelho', treino: 10, explica: '1d4+1 ações completas.', dts: dts(['Simples', 20], ['Tortuoso', 25], ['Enigmático', 30]), passa: 'Você refaz o caminho do aparelho', falha: 'Não consegue seguir' },
    { chave: 'falsificar', nome: 'Falsificar', treino: 10, explica: 'Só documentos eletrônicos.', contra: 'Percepção de quem examina', ajustes: [{ rotulo: 'Complexo, −2d20', dados: -2 }] },
  ],
}

/** Os que esta ficha pode fazer, com o grau que tem. */
export const usosDaPericia = (agente: Pick<Agente, 'skills'>, pericia: string): UsoDePericia[] =>
  (USOS_DE_PERICIA[pericia] ?? []).filter((u) => (agente.skills[pericia]?.training ?? 0) >= (u.treino ?? 0))

export interface Escolhas {
  /** Posições em `ajustes`. */
  marcados: number[]
  semKit: boolean
  /** Quantas vezes já foi feito. */
  vezes: number
  soma?: number
}

export interface ContaDoUsoDePericia {
  dados: number
  bonus: number
  /** O que soma à DT. */
  dt: number
}

export function contaDoUsoDePericia(u: UsoDePericia, { marcados, semKit, vezes, soma: mais = 0 }: Escolhas): ContaDoUsoDePericia {
  const lista = marcados.flatMap((i) => u.ajustes?.[i] ?? [])
  const soma = (campo: 'dados' | 'bonus' | 'dt') => lista.reduce((t, a) => t + (a[campo] ?? 0), 0)
  return { dados: soma('dados'), bonus: soma('bonus') - (u.kit && semKit ? 5 : 0), dt: soma('dt') + (u.vezes ? 5 * vezes : 0) + (u.soma ? mais : 0) }
}

/** O que aconteceu, em palavras. */
export function resultadoDoUso(u: UsoDePericia, total: number, dt: number): string {
  if (total >= dt) return typeof u.passa === 'function' ? u.passa(total, dt) : (u.passa ?? 'Passou')
  return (dt - total >= 5 && u.falhaFeia) || u.falha || 'Falhou'
}
