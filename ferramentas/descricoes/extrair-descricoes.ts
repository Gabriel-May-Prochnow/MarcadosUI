// Separa, do texto de um livro que a pessoa tem (TXT gerado do PDF dela), a descrição de cada
// entrada do catálogo. Roda só no PC; o resultado fica em `descricoes-livros/` (fora do git) e vai
// para a conta com `npm run descricoes:enviar`. Nenhum texto dos livros entra no repositório.
//
// Uso: npm run descricoes:extrair -- <livro.txt> <chave do livro> [--deslocamento N]
//   chave do livro: base, sah, as01... (LIVROS em src/lib/catalogo/tipos.ts)
//   --deslocamento: páginas do PDF antes da página 1 do livro (sem ele, o script descobre sozinho)
//
// O TXT precisa ter as marcas "=== Página N ===" (páginas do PDF) e um parágrafo por linha.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ITENS, LIVROS, MODIFICACOES, PODERES, RITUAIS } from '../../src/lib/catalogo'
import { dividirPaginas, extrairDescricoes, melhorDeslocamento, type Entrada } from './extracao'

const args = process.argv.slice(2)
const [arquivo, livro] = args.filter((a) => !a.startsWith('--'))
const iDesloc = args.indexOf('--deslocamento')
if (!arquivo || !livro || !LIVROS.some((l) => l.chave === livro)) {
  console.error('Uso: npm run descricoes:extrair -- <livro.txt> <chave do livro> [--deslocamento N]')
  console.error('Livros: ' + LIVROS.map((l) => l.chave).join(', '))
  process.exit(1)
}

const paginas = dividirPaginas(readFileSync(arquivo, 'utf8'))
const entradas: Entrada[] = [
  ...RITUAIS.filter((r) => r.fonte[0] === livro).map((r) => ({ id: r.id, nome: r.nome, pagina: r.fonte[1], tipo: 'ritual' as const })),
  ...PODERES.filter((p) => p.fonte[0] === livro).map((p) => ({ id: p.id, nome: p.nome, pagina: p.fonte[1], tipo: 'poder' as const })),
  ...ITENS.filter((i) => i.fonte[0] === livro).map((i) => ({ id: i.id, nome: i.nome, pagina: i.fonte[1], tipo: 'item' as const })),
  ...MODIFICACOES.filter((m) => m.fonte[0] === livro).map((m) => ({ id: m.id, nome: m.nome, pagina: m.fonte[1], tipo: 'modificacao' as const })),
]
const deslocamento = iDesloc >= 0 ? Number(args[iDesloc + 1]) : melhorDeslocamento(paginas, entradas)
const { textos, naoAchados } = extrairDescricoes(paginas, entradas, deslocamento)

const pasta = 'descricoes-livros'
mkdirSync(pasta, { recursive: true })
const saida = join(pasta, `${livro}.json`)
writeFileSync(saida, JSON.stringify({ livro, deslocamento, textos }, null, 1))

const porTipo = (t: Entrada['tipo']) => {
  const total = entradas.filter((e) => e.tipo === t).length
  const achados = entradas.filter((e) => e.tipo === t && textos[e.id]).length
  return `${achados}/${total}`
}
console.log(`Páginas no TXT: ${paginas.size} · deslocamento: ${deslocamento}`)
console.log(`Achados: rituais ${porTipo('ritual')}, poderes ${porTipo('poder')}, itens ${porTipo('item')}, modificações ${porTipo('modificacao')}`)
console.log(`Gravado em ${saida}`)
if (naoAchados.length) {
  console.log(`\nNão achados (${naoAchados.length}): escreva pelo botão "Editar descrição" no catálogo.`)
  for (const e of naoAchados) console.log(`  ${e.tipo.padEnd(11)} ${e.nome} (p. ${e.pagina})`)
}
