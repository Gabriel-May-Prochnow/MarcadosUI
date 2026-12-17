// Funções puras da extração de descrições (testadas em src/lib/descricoesExtracao.test.ts, com texto inventado).

export interface Entrada {
  id: string
  nome: string
  /** Página do livro (a do catálogo). */
  pagina: number
  tipo: 'ritual' | 'poder' | 'item' | 'modificacao'
}

/**
 * Página do PDF → parágrafos (um por linha não vazia). O marcador de lista que o PDF deixou como
 * "I " (letra da fonte de símbolos) vira "• ", e a primeira linha do item, cortada pela diagramação,
 * é emendada com a seguinte.
 */
export function dividirPaginas(txt: string): Map<number, string[]> {
  const paginas = new Map<number, string[]>()
  let atual: string[] | null = null
  let emendar = false
  for (const bruta of txt.split(/\r?\n/)) {
    const m = /^=== Página (\d+) ===$/.exec(bruta.trim())
    if (m) {
      atual = []
      paginas.set(Number(m[1]), atual)
      emendar = false
      continue
    }
    let linha = bruta.trim()
    if (!atual || !linha) continue
    const marcador = /^I [A-ZÀ-Ú(]/.test(linha)
    if (emendar && atual.length && !marcador) {
      const ant = atual[atual.length - 1]
      // "flash-" + "-bang" = "flash-bang"; "perfuran-" + "tes" = "perfurantes"; sem hífen, com espaço.
      atual[atual.length - 1] = ant.endsWith('-') ? (linha.startsWith('-') ? ant.slice(0, -1) + linha : ant.slice(0, -1) + linha) : `${ant} ${linha}`
      emendar = false
      continue
    }
    emendar = false
    if (marcador) {
      linha = '• ' + linha.slice(2)
      // A linha do marcador costuma ser só a primeira linha do item: emenda se ficou cortada no meio
      // ou se o item tem título ("• Fumaça. Produz..."), cujo texto continua no parágrafo seguinte.
      const comTitulo = /^• [A-ZÀ-Ú][\p{L}-]*( [\p{L}-]+){0,4}\. /u.test(linha)
      emendar = comTitulo || !/[.!?:)…]$/.test(linha)
    }
    atual.push(linha)
  }
  return paginas
}

export function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[“”"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const ESCAPE = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Nome em forma de expressão que aceita espaços a mais ou a menos entre as letras ("Ásdo Volante", "Parareligiosi dade"). */
const NOME_FLEXIVEL = (nome: string) =>
  [...normalizar(nome).replace(/\s+/g, '')].map(ESCAPE).join('\\s?')
/** Chave para comparar títulos: sem acento, minúsculas, sem espaços nem <>(). */
const CHAVE = (s: string) => normalizar(s).replace(/[\s<>()]/g, '')
/** Linha de regras do ritual sem dois-pontos, como nos Arquivos Secretos ("Execução completa Alcance toque..."). */
const LINHA_DE_RITUAL_SEM_DOIS_PONTOS = /^(execucao|alcance|alvos?|area|duracao|resistencia|efeito)\b/
const LINHA_DE_RITUAL = /^(execucao|alcance|alvos?|area|duracao|resistencia|efeito)\s*:/
const ELEMENTO_E_CIRCULO = /^((sangue|morte|energia|conhecimento|medo|varia)\s*\d?\s*)+$/
const MAX_PARAGRAFOS = 25

/** Parágrafos das páginas p-antes a p+depois do PDF, em ordem. */
function janela(paginas: Map<number, string[]>, p: number, antes = 1, depois = 2): string[] {
  const out: string[] = []
  for (let n = p - antes; n <= p + depois; n++) out.push(...(paginas.get(n) ?? []))
  return out
}

/** Linha que parece título: curta, sem pontuação no fim, ou toda em maiúsculas. */
function pareceTitulo(p: string): boolean {
  if (p.startsWith('• ')) return false
  if (p.length > 3 && p === p.toUpperCase() && /[A-ZÀ-Ú]/.test(p)) return true
  return p.length <= 45 && /^[A-ZÀ-Ú]/.test(p) && !/[.,;:!?)\]–-]$/.test(p)
}

/** Título em linha própria (rituais, poderes paranormais, itens amaldiçoados): o texto vai até o próximo título. */
function blocoComTitulo(paras: string[], nome: string, ehRitual: boolean): string | null {
  const alvo = CHAVE(nome)
  // O mesmo título pode aparecer antes numa tabela (ex.: "Provisões de Emergência" / "—"):
  // fica com a primeira ocorrência que tem texto de verdade.
  for (let i = paras.findIndex((p) => CHAVE(p) === alvo); i >= 0; i = paras.findIndex((p, k) => k > i && CHAVE(p) === alvo)) {
    const texto = corpoDoBloco(paras, i, ehRitual)
    if (texto && (texto.match(/\p{L}/gu)?.length ?? 0) >= 15) return texto
  }
  return null
}

function corpoDoBloco(paras: string[], i: number, ehRitual: boolean): string | null {
  const corpo: string[] = []
  let continuaLinha = false
  let etiquetas = 0
  for (const p of paras.slice(i + 1, i + 1 + MAX_PARAGRAFOS)) {
    const n = normalizar(p)
    // Logo abaixo do título: linha de regras do ritual sem dois-pontos ou etiqueta em maiúsculas
    // ("ITEM AMALDIÇOADO SANGUE CATEGORIA IV | 1 ESPAÇO", "PODER PARANORMAL").
    if (!corpo.length && ((ehRitual && LINHA_DE_RITUAL_SEM_DOIS_PONTOS.test(n)) || (p === p.toUpperCase() && /[A-ZÀ-Ú]/.test(p) && etiquetas < 6))) {
      etiquetas++
      continuaLinha = /,$/.test(p)
      continue
    }
    // Um item de lista com título ("• Nome. Texto") já é outra coisa (poder, item); listas do ritual seguem.
    if (ehRitual && /^• [A-ZÀ-Ú][\p{L}-]*( [\p{L}-]+){0,4}\. [A-ZÀ-Ú]/u.test(p)) break
    if (ehRitual && (continuaLinha || LINHA_DE_RITUAL.test(n) || ELEMENTO_E_CIRCULO.test(n))) {
      continuaLinha = /,$/.test(p) // "Resistência: Vontade parcial," continua na linha de baixo
      continue
    }
    if (pareceTitulo(p)) break
    corpo.push(p)
  }
  return corpo.length ? corpo.join('\n\n') : null
}

/** "... NEX 40% - Nome. texto NEX 65% - ..." no meio de um parágrafo (habilidades de trilha). */
function trilhaNoMeio(paras: string[], nome: string): string | null {
  const re = new RegExp(`(?:nex )?\\d+% ?[-–] ?${NOME_FLEXIVEL(nome)}\\s*[.:]\\s*`)
  for (const p of paras) {
    const original = p.normalize('NFC')
    const m = re.exec(original.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())
    if (!m) continue
    const resto = original.slice(m.index + m[0].length)
    const fim = resto.search(/ NEX \d+% ?[-–] /)
    return (fim >= 0 ? resto.slice(0, fim) : resto).trim() || null
  }
  return null
}

/** "• Nome. texto", "Nome. texto" ou "NEX 40% - Nome. texto" (poderes, habilidades e itens). */
function paragrafoComTitulo(paras: string[], nome: string, comLista = true): string | null {
  const re = new RegExp(`^(• )?((?:nex )?\\d+% ?[-–] ?|estagio \\d+ ?[-–] ?)?${NOME_FLEXIVEL(nome)}( \\([^)]*\\))?\\s*${/[!?]$/.test(nome) ? '[.:]?' : '[.:]'}\\s*`)
  for (let i = 0; i < paras.length; i++) {
    const original = paras[i].normalize('NFC')
    // Sem acento e em minúsculas, o texto tem o mesmo tamanho do original: o corte vale para os dois.
    const m = re.exec(original.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase())
    if (!m) continue
    const partes = [original.slice(m[0].length).trim()]
    // Parágrafo cortado pela troca de coluna ou de página: continua no seguinte.
    while (!/[.!?:)]$/.test(partes[partes.length - 1]) && i + 1 < paras.length && !paras[i + 1].startsWith('• ') && !pareceTitulo(paras[i + 1])) {
      i++
      partes[partes.length - 1] += ' ' + paras[i]
    }
    // Um poder que não é item de lista leva junto a lista logo abaixo dele (ex.: efeitos da Técnica Secreta).
    if (!m[1] && comLista) {
      for (const p of paras.slice(i + 1, i + 1 + MAX_PARAGRAFOS)) {
        if (!p.startsWith('• ')) break
        partes.push(p)
      }
    }
    const texto = partes.filter(Boolean).join('\n\n')
    if (texto) return texto
  }
  return null
}

/** Grafias diferentes no livro (nome do catálogo → como está no texto). */
const GRAFIAS: Record<string, string[]> = {
  motosserra: ['Motoserra'],
  'projetil de lodo, curto': ['Projétil de Lodo de Sangue'],
  'projetil de lodo, longo': ['Projétil de Lodo de Sangue'],
}

/**
 * Itens descritos em grupo no livro ("Granadas." e uma lista com cada tipo): o texto do item é o
 * parágrafo do grupo seguido do item da lista dele.
 */
const GRUPOS: { nome: RegExp; grupo: string }[] = [
  { nome: /^granada (?:de )?(.+)$/i, grupo: 'Granadas' },
  { nome: /^catalisador ritual[ií]stico: (.+)$/i, grupo: 'Catalisadores Ritualísticos' },
]

function itemDeGrupo(paras: string[], nome: string): string | null {
  for (const g of GRUPOS) {
    const m = g.nome.exec(nome)
    if (!m) continue
    const geral = paragrafoComTitulo(paras, g.grupo, false)
    const proprio = paragrafoComTitulo(paras, m[1], false)
    if (proprio) return geral ? `${proprio}\n\n${geral}` : proprio
  }
  return null
}

function procurar(paras: string[], e: Entrada): string | null {
  if (e.tipo === 'ritual') return blocoComTitulo(paras, e.nome, true) ?? paragrafoComTitulo(paras, e.nome)
  // Também sem o complemento entre parênteses: "Estrepes (saco)" aparece no livro como "Estrepes".
  const semComplemento = e.nome.replace(/\s*\([^)]*\)\s*$/, '')
  const nomes = [e.nome, ...(GRAFIAS[normalizar(e.nome)] ?? []), ...(semComplemento !== e.nome ? [semComplemento] : [])]
  for (const nome of nomes) {
    const t = paragrafoComTitulo(paras, nome) ?? trilhaNoMeio(paras, nome) ?? blocoComTitulo(paras, nome, false)
    if (t) return t
  }
  return itemDeGrupo(paras, e.nome)
}

export function extrairDescricoes(
  paginas: Map<number, string[]>,
  entradas: Entrada[],
  deslocamento: number,
  exata = false,
): { textos: Record<string, string>; naoAchados: Entrada[] } {
  const textos: Record<string, string> = {}
  const naoAchados: Entrada[] = []
  for (const e of entradas) {
    const p = e.pagina + deslocamento
    const texto = exata
      ? procurar(janela(paginas, p, 0, 0), e)
      : // A distância entre a página do livro e a do PDF varia um pouco: se não achar perto, olha mais longe.
        (procurar(janela(paginas, p), e) ?? procurar(janela(paginas, p, 4, 4), e))
    if (texto) textos[e.id] = texto
    else naoAchados.push(e)
  }
  return { textos, naoAchados }
}

/**
 * Deslocamento (páginas do PDF antes da página 1) que acha mais entradas, entre 0 e 40.
 * Empate: vence o que acha mais entradas exatamente na página do catálogo.
 */
export function melhorDeslocamento(paginas: Map<number, string[]>, entradas: Entrada[]): number {
  let melhor = 0
  let maior = -1
  for (let d = 0; d <= 40; d++) {
    const n =
      Object.keys(extrairDescricoes(paginas, entradas, d).textos).length * 10000 +
      Object.keys(extrairDescricoes(paginas, entradas, d, true).textos).length
    if (n > maior) {
      maior = n
      melhor = d
    }
  }
  return melhor
}
