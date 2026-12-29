// Abre um arquivo ZIP aos poucos: lê só o índice, no fim dele, e depois cada item quando for pedido. Uma
// biblioteca de vários gigas não cabe na memória de uma vez. Puro, testado no Vitest.

export interface ItemZip {
  nome: string
  /** Lê o item inteiro. `limite` = bytes já abertos: um arquivo mal feito poderia crescer sem parar. */
  ler: (limite: number) => Promise<Uint8Array<ArrayBuffer>>
}

const LIMITE_INDICE = 64 * 1024 * 1024
const LIMITE_ITENS = 50_000

const invalido = () => new Error('Este arquivo está incompleto ou estragado. Exporte de novo e tente outra vez.')

async function trecho(arquivo: Blob, de: number, tamanho: number): Promise<DataView<ArrayBuffer>> {
  if (!(de >= 0 && tamanho >= 0 && de + tamanho <= arquivo.size)) throw invalido()
  return new DataView(await arquivo.slice(de, de + tamanho).arrayBuffer())
}

const grande = (v: DataView, em: number) => Number(v.getBigUint64(em, true))

/** Null = não é um ZIP. */
export async function abrirZip(arquivo: Blob): Promise<Map<string, ItemZip> | null> {
  if (arquivo.size < 22 || (await trecho(arquivo, 0, 2)).getUint16(0) !== 0x504b) return null
  // O fim do arquivo diz onde está o índice; depois dele só pode haver um comentário curto.
  const inicioFim = Math.max(0, arquivo.size - 22 - 65_535)
  const fim = await trecho(arquivo, inicioFim, arquivo.size - inicioFim)
  let i = fim.byteLength - 22
  while (i >= 0 && fim.getUint32(i, true) !== 0x06054b50) i--
  if (i < 0) throw invalido()
  let [quantos, tamanho, onde] = [fim.getUint16(i + 10, true), fim.getUint32(i + 12, true), fim.getUint32(i + 16, true)]
  if (quantos === 0xffff || tamanho === 0xffffffff || onde === 0xffffffff) {
    // Mais de 4 GB ou de 65 mil itens: os números ficam num registro maior.
    const aponta = await trecho(arquivo, inicioFim + i - 20, 20)
    if (aponta.getUint32(0, true) !== 0x07064b50) throw invalido()
    const maior = await trecho(arquivo, grande(aponta, 8), 56)
    if (maior.getUint32(0, true) !== 0x06064b50) throw invalido()
    ;[quantos, tamanho, onde] = [grande(maior, 32), grande(maior, 40), grande(maior, 48)]
  }
  if (tamanho > LIMITE_INDICE || quantos > LIMITE_ITENS) throw new Error('Este arquivo tem itens demais. Exporte a biblioteca em partes.')
  const indice = await trecho(arquivo, onde, tamanho)
  const itens = new Map<string, ItemZip>()
  for (let n = 0, p = 0; n < quantos; n++) {
    if (p + 46 > indice.byteLength || indice.getUint32(p, true) !== 0x02014b50) throw invalido()
    const [metodo, letras, extra, comentario] = [indice.getUint16(p + 10, true), indice.getUint16(p + 28, true), indice.getUint16(p + 30, true), indice.getUint16(p + 32, true)]
    const medidas = { guardado: indice.getUint32(p + 20, true), aberto: indice.getUint32(p + 24, true), onde: indice.getUint32(p + 42, true) }
    if (p + 46 + letras + extra + comentario > indice.byteLength) throw invalido()
    const nome = new TextDecoder().decode(new Uint8Array(indice.buffer, p + 46, letras))
    // Os números que não couberam vêm num campo à parte, nesta ordem.
    for (let e = p + 46 + letras; e + 4 <= p + 46 + letras + extra; e += 4 + indice.getUint16(e + 2, true)) {
      if (indice.getUint16(e, true) !== 1) continue
      let em = e + 4
      for (const qual of ['aberto', 'guardado', 'onde'] as const) {
        if (medidas[qual] !== 0xffffffff) continue
        if (em + 8 > indice.byteLength) throw invalido()
        medidas[qual] = grande(indice, em)
        em += 8
      }
    }
    if (!nome.endsWith('/')) itens.set(nome, { nome, ler: (limite) => lerItem(arquivo, metodo, medidas, limite) })
    p += 46 + letras + extra + comentario
  }
  return itens
}

async function lerItem(arquivo: Blob, metodo: number, m: { guardado: number; aberto: number; onde: number }, limite: number): Promise<Uint8Array<ArrayBuffer>> {
  const grandeDemais = () => new Error(`O arquivo é grande demais. O limite é ${Math.round(limite / 1024 / 1024)} MB.`)
  if (m.aberto > limite) throw grandeDemais()
  const cabeca = await trecho(arquivo, m.onde, 30)
  if (cabeca.getUint32(0, true) !== 0x04034b50) throw invalido()
  const inicio = m.onde + 30 + cabeca.getUint16(26, true) + cabeca.getUint16(28, true)
  if (inicio + m.guardado > arquivo.size) throw invalido()
  const dados = arquivo.slice(inicio, inicio + m.guardado)
  if (metodo === 0) return new Uint8Array(await dados.arrayBuffer())
  if (metodo !== 8) throw invalido()
  const leitor = dados.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const partes: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await leitor.read()
      if (done) break
      total += value.byteLength
      if (total > limite) break
      partes.push(value)
    }
  } catch {
    throw invalido()
  }
  if (total > limite) {
    await leitor.cancel().catch(() => {})
    throw grandeDemais()
  }
  const inteiro = new Uint8Array(total)
  let em = 0
  for (const parte of partes) {
    inteiro.set(parte, em)
    em += parte.byteLength
  }
  return inteiro
}
