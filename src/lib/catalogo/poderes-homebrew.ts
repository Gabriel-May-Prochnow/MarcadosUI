// Catálogo do Homebrews 1.1 (material de fãs, NÃO oficial): classes Arcano e Holista,
// suas trilhas e um poder paranormal. Fica separado dos livros oficiais e desligado por padrão
// na janela do catálogo. Mesmas regras: só nome, origem, pré-requisitos, custo e a página do PDF.

import type { PoderCatalogo } from './tipos'

type Base = Omit<PoderCatalogo, 'id' | 'fonte'> & { pagina: number }

function slug(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function poder({ pagina, ...p }: Base): PoderCatalogo {
  const prefixo = p.trilha ?? p.classe ?? p.elemento ?? ''
  return { id: `hb-${slug(prefixo)}-${slug(p.nome)}`, ...p, fonte: ['homebrew', pagina] }
}

const habilidade = (classe: string, nome: string, pagina: number, custo?: string) =>
  poder({ nome, tipo: 'habilidade', classe, pagina, custo })

const poderDeClasse = (classe: string, nome: string, pagina: number, requisitos?: string, custo?: string) =>
  poder({ nome, tipo: 'classe', classe, pagina, requisitos, custo })

const trilha = (classe: string, nomeTrilha: string, pagina: number, ...nomes: [string, string?][]) =>
  nomes.map(([nome, custo], i) =>
    poder({ nome, tipo: 'trilha', classe, trilha: nomeTrilha, nex: [10, 40, 65, 99][i], pagina, custo }),
  )

export const PODERES_HOMEBREW: PoderCatalogo[] = [
  // ---------- Arcano ----------
  habilidade('Arcano', 'Ataque Especial', 1, '2 PE'),
  habilidade('Arcano', 'Marcado pelo Outro Lado', 1),
  habilidade('Arcano', 'Grau de Treinamento', 3),
  habilidade('Arcano', 'Versatilidade', 3),
  poderDeClasse('Arcano', 'Presença Brutal', 2, 'Pre 2'),
  poderDeClasse('Arcano', 'Pugilista Paranormal', 2),
  poderDeClasse('Arcano', 'Ataque de Oportunidade', 2, undefined, '1 PE'),
  poderDeClasse('Arcano', 'Combater com Duas Armas', 2, 'Agi 3, treinado em Luta ou Pontaria'),
  poderDeClasse('Arcano', 'Paranormalmente Poderoso', 2),
  poderDeClasse('Arcano', 'Vontade Sobre-humana', 2, 'Vig 2'),
  poderDeClasse('Arcano', 'Golpe Pesado', 2),
  poderDeClasse('Arcano', 'Proteção Pesada', 2, 'NEX 30%'),
  poderDeClasse('Arcano', 'Reflexos Defensivos', 2, 'Agi 2'),
  poderDeClasse('Arcano', 'Saque Rápido', 2, 'treinado em Iniciativa'),
  poderDeClasse('Arcano', 'Segurar o Gatilho', 2, 'NEX 60%'),
  poderDeClasse('Arcano', 'Sadismo Paranormal', 2),
  poderDeClasse('Arcano', 'Sentido Tático', 3, 'Int 2, treinado em Percepção e Tática', '2 PE'),
  poderDeClasse('Arcano', 'Tanque de Guerra', 3, 'Proteção Pesada'),
  poderDeClasse('Arcano', 'Tiro Certeiro', 3, 'treinado em Pontaria'),
  poderDeClasse('Arcano', 'Tiro de Cobertura', 3, undefined, '1 PE'),
  poderDeClasse('Arcano', 'Acostumado com o Paranormal', 3, 'treinado em Vontade'),
  poderDeClasse('Arcano', 'Transcender', 3),
  poderDeClasse('Arcano', 'Treinamento em Perícia', 3),
  ...trilha('Arcano', 'Maestro de Arma', 3, ['Vínculo Paranormal'], ['Modificador Paranormal', '2 PE'], ['Afinidade Compartilhada'], ['Máquina de Matar']),
  ...trilha('Arcano', 'Eso-Enxadrista', 4, ['Peão', '2 PE'], ['En Passant', '4 PE'], ['Xeque', '2 PE'], ['Xeque-Mate', '8 PE']),
  ...trilha('Arcano', 'Pugilista Paranormal', 4, ['Soco Paranormal'], ['Ataque Brutal'], ['Exército de um Homem'], ['Punho do Medo']),
  ...trilha('Arcano', 'Atirador Paranormal', 4, ['Pente Amaldiçoado'], ['Acerto Fatal', '1 PE'], ['Mãos Ágeis', '3 PE'], ['Marca do Medo']),
  ...trilha('Arcano', 'Monge Arcano', 4, ['Standoff'], ['Ação Extra', '3 PE'], ['Surto Mortal', '6 PE'], ['Fúria Mortal']),

  // ---------- Holista ----------
  habilidade('Holista', 'Estudo Individual', 5, '2 PE'),
  habilidade('Holista', 'Marcado pelo Outro Lado', 5),
  habilidade('Holista', 'Poder de Holista', 6),
  habilidade('Holista', 'Habilidade de Trilha', 6),
  habilidade('Holista', 'Aumento de Atributo', 7),
  habilidade('Holista', 'Grau de Treinamento', 7),
  habilidade('Holista', 'Expansão de Repertório', 7),
  habilidade('Holista', 'Estudo Ampliado', 7, '2 PE'),
  habilidade('Holista', 'Versatilidade', 7),
  poderDeClasse('Holista', 'Lendas e Histórias', 6, 'Int 3', '2 PE'),
  poderDeClasse('Holista', 'Balística Avançada', 6),
  poderDeClasse('Holista', 'Conhecimento Aplicado', 6, 'Int 2', '2 PE'),
  poderDeClasse('Holista', 'Hacker', 6, 'treinado em Tecnologia'),
  poderDeClasse('Holista', 'Passa a Carteira!', 6, undefined, '1 PE'),
  poderDeClasse('Holista', 'Mochila de Utilidades', 6),
  poderDeClasse('Holista', 'Finta Aprimorada', 6, 'veterano em Enganação'),
  poderDeClasse('Holista', 'Ninja Urbano', 6),
  poderDeClasse('Holista', 'Agite Antes de Usar', 7, 'Perito em Explosivos'),
  poderDeClasse('Holista', 'Perito em Explosivos', 7),
  poderDeClasse('Holista', 'Mente Superior', 7),
  poderDeClasse('Holista', 'Transcender', 7),
  poderDeClasse('Holista', 'Treinamento em Perícia', 7),
  ...trilha('Holista', 'Cartomante', 7, ['Poker Face', '1 PE'], ['Tarot Paranormal'], ['Família Real', '2 PE'], ['Manilha de Medo']),
  ...trilha('Holista', 'Xamã', 8, ['Invólucro Paranormal'], ['Conexão Direta'], ['Égide Paranormal'], ['Assembleia do Medo']),
  ...trilha('Holista', 'Caçador', 9, ['Arquearia'], ['Sentido de Caça', '2 PE'], ['Disparo Rápido', '2 PE'], ['Caçador Primordial']),
  ...trilha('Holista', 'Elusivo', 9, ['Ataque Furtivo', '1 PE'], ['Sanguessuga'], ['Furtivo e Letal'], ['Abismo do Medo']),

  // ---------- Poderes paranormais ----------
  poder({ nome: 'Membro Fantasma', tipo: 'paranormal', elemento: 'Conhecimento e Energia', custo: '2 PE', pagina: 10 }),
]
