// Extração de descrições (ferramentas/descricoes/extracao.ts), com texto inventado.
import { describe, expect, it } from 'vitest'
import { dividirPaginas, extrairDescricoes, melhorDeslocamento, type Entrada } from '../../ferramentas/descricoes/extracao'

const TXT = `=== Página 1 ===

Capa

=== Página 12 ===

Raio Falso

ENERGIA 1

Execução: padrão

Alcance: curto

Resistência: Reflexos parcial,

Vontade anula

Uma faísca de mentira acerta o alvo.

Discente (+2 PE): duas faíscas.

Escudo Falso

MEDO 2  SANGUE 2

Duração: cena

Um escudo que não existe.

=== Página 13 ===

• Golpe Inventado. Você bate com força

em algo que não existe.

• Defesa Inventada. Você se defende.

Técnica Falsa. Você pode escolher um efeito:

• Amplo. Pega dois alvos.

• Forte. Dói mais.

Trilha Teste NEX 10% - Primeiro Passo. Você anda. NEX 40% - Segundo Passo. Você corre.

Bastão de Teste

Um bastão para testes. Serve de exemplo.

TABELA 1.1: COISAS

=== Página 14 ===

Granadas. Toda granada é de mentira.

I Fumaça. Faz uma fumaça falsa.

Seres na área não enxergam nada.

I Barulho. Faz um baru-

lho que não existe.
`

const entradas: Entrada[] = [
  { id: 'raio', nome: 'Raio Falso', pagina: 2, tipo: 'ritual' },
  { id: 'escudo', nome: 'Escudo Falso', pagina: 2, tipo: 'ritual' },
  { id: 'golpe', nome: 'Golpe Inventado', pagina: 3, tipo: 'poder' },
  { id: 'defesa', nome: 'Defesa Inventada', pagina: 3, tipo: 'poder' },
  { id: 'tecnica', nome: 'Técnica Falsa', pagina: 3, tipo: 'poder' },
  { id: 'primeiro', nome: 'Primeiro Passo', pagina: 3, tipo: 'poder' },
  { id: 'segundo', nome: 'Segundo Passo', pagina: 3, tipo: 'poder' },
  { id: 'bastao', nome: 'Bastão de teste', pagina: 3, tipo: 'item' },
  { id: 'sumido', nome: 'Coisa Sumida', pagina: 3, tipo: 'item' },
  { id: 'fumaca', nome: 'Granada de fumaça', pagina: 4, tipo: 'item' },
  { id: 'barulho', nome: 'Granada barulho', pagina: 4, tipo: 'item' },
]

describe('extração de descrições', () => {
  const paginas = dividirPaginas(TXT)

  it('descobre o deslocamento das páginas do PDF', () => {
    expect(melhorDeslocamento(paginas, entradas)).toBe(10)
  })

  const { textos, naoAchados } = extrairDescricoes(paginas, entradas, 10)

  it('ritual: pula as linhas de regra e para no próximo título', () => {
    expect(textos.raio).toBe('Uma faísca de mentira acerta o alvo.\n\nDiscente (+2 PE): duas faíscas.')
    expect(textos.escudo).toBe('Um escudo que não existe.')
  })

  it('poder em lista: junta o parágrafo cortado pela troca de coluna', () => {
    expect(textos.golpe).toBe('Você bate com força em algo que não existe.')
    expect(textos.defesa).toBe('Você se defende.')
  })

  it('poder que não é de lista leva junto a lista logo abaixo', () => {
    expect(textos.tecnica).toBe('Você pode escolher um efeito:\n\n• Amplo. Pega dois alvos.\n\n• Forte. Dói mais.')
  })

  it('habilidade de trilha no meio do parágrafo vai até o próximo NEX', () => {
    expect(textos.primeiro).toBe('Você anda.')
    expect(textos.segundo).toBe('Você corre.')
  })

  it('item com título em linha própria, sem diferença de maiúsculas', () => {
    expect(textos.bastao).toBe('Um bastão para testes. Serve de exemplo.')
  })

  it('item de grupo (granadas): o item da lista, com o marcador "I " emendado, e depois o texto do grupo', () => {
    expect(textos.fumaca).toBe('Faz uma fumaça falsa. Seres na área não enxergam nada.\n\nToda granada é de mentira.')
    expect(textos.barulho).toBe('Faz um barulho que não existe.\n\nToda granada é de mentira.')
  })

  it('lista o que não achou', () => {
    expect(naoAchados.map((e) => e.id)).toEqual(['sumido'])
  })
})
