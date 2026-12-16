// Leitura e escrita de arquivos .tar (formato ustar) em memória, sem dependências.
// O backup nunca grava os dados abertos em disco: o tar é montado na memória, comprimido e cifrado.

export interface EntradaTar {
  nome: string
  dados: Uint8Array
}

const BLOCO = 512
const codificador = new TextEncoder()
const decodificador = new TextDecoder()

function escreverTexto(cabecalho: Uint8Array, texto: string, inicio: number, tamanho: number): void {
  const bytes = codificador.encode(texto)
  if (bytes.length > tamanho) throw new Error(`Campo do tar grande demais: ${texto}`)
  cabecalho.set(bytes, inicio)
}

function escreverOctal(cabecalho: Uint8Array, valor: number, inicio: number, tamanho: number): void {
  escreverTexto(cabecalho, valor.toString(8).padStart(tamanho - 1, '0'), inicio, tamanho - 1)
}

/** Divide o caminho em prefixo (até 155 bytes) e nome (até 100), como manda o ustar. */
function dividirNome(nome: string): [string, string] {
  if (codificador.encode(nome).length <= 100) return ['', nome]
  for (let i = nome.length - 1; i > 0; i--) {
    if (nome[i] !== '/') continue
    const prefixo = nome.slice(0, i)
    const resto = nome.slice(i + 1)
    if (codificador.encode(prefixo).length <= 155 && codificador.encode(resto).length <= 100) return [prefixo, resto]
  }
  throw new Error(`Nome longo demais para o tar: ${nome}`)
}

export function criarTar(entradas: EntradaTar[], data = new Date()): Uint8Array {
  const partes: Uint8Array[] = []
  let total = 0
  const segundos = Math.floor(data.getTime() / 1000)
  for (const { nome, dados } of entradas) {
    const cabecalho = new Uint8Array(BLOCO)
    const [prefixo, curto] = dividirNome(nome)
    escreverTexto(cabecalho, curto, 0, 100)
    escreverOctal(cabecalho, 0o644, 100, 8)
    escreverOctal(cabecalho, 0, 108, 8)
    escreverOctal(cabecalho, 0, 116, 8)
    escreverOctal(cabecalho, dados.length, 124, 12)
    escreverOctal(cabecalho, segundos, 136, 12)
    cabecalho.fill(0x20, 148, 156) // soma de verificação calculada com espaços
    cabecalho[156] = 0x30 // '0' = arquivo comum
    escreverTexto(cabecalho, 'ustar', 257, 6)
    escreverTexto(cabecalho, '00', 263, 2)
    escreverTexto(cabecalho, prefixo, 345, 155)
    let soma = 0
    for (const b of cabecalho) soma += b
    escreverTexto(cabecalho, soma.toString(8).padStart(6, '0') + '\0 ', 148, 8)
    const preenchimento = (BLOCO - (dados.length % BLOCO)) % BLOCO
    partes.push(cabecalho, dados, new Uint8Array(preenchimento))
    total += BLOCO + dados.length + preenchimento
  }
  partes.push(new Uint8Array(BLOCO * 2))
  total += BLOCO * 2
  const saida = new Uint8Array(total)
  let pos = 0
  for (const p of partes) {
    saida.set(p, pos)
    pos += p.length
  }
  return saida
}

function lerTexto(bloco: Uint8Array, inicio: number, tamanho: number): string {
  const fatia = bloco.subarray(inicio, inicio + tamanho)
  const fim = fatia.indexOf(0)
  return decodificador.decode(fim === -1 ? fatia : fatia.subarray(0, fim))
}

export function lerTar(tar: Uint8Array): EntradaTar[] {
  const entradas: EntradaTar[] = []
  let pos = 0
  while (pos + BLOCO <= tar.length) {
    const cabecalho = tar.subarray(pos, pos + BLOCO)
    if (cabecalho.every((b) => b === 0)) break
    let soma = 0
    for (let i = 0; i < BLOCO; i++) soma += i >= 148 && i < 156 ? 0x20 : cabecalho[i]
    const somaGravada = parseInt(lerTexto(cabecalho, 148, 8).trim(), 8)
    if (soma !== somaGravada) throw new Error('Arquivo tar corrompido (soma de verificação não confere).')
    const curto = lerTexto(cabecalho, 0, 100)
    const prefixo = lerTexto(cabecalho, 345, 155)
    const tamanho = parseInt(lerTexto(cabecalho, 124, 12).trim() || '0', 8)
    const tipo = String.fromCharCode(cabecalho[156] || 0x30)
    pos += BLOCO
    if (pos + tamanho > tar.length) throw new Error('Arquivo tar cortado no meio.')
    if (tipo === '0') entradas.push({ nome: prefixo ? `${prefixo}/${curto}` : curto, dados: tar.slice(pos, pos + tamanho) })
    pos += Math.ceil(tamanho / BLOCO) * BLOCO
  }
  return entradas
}
