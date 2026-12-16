// Cifragem com age (https://age-encryption.org), pela biblioteca oficial em JavaScript.
// O arquivo gerado é o formato padrão do age: abre também com `age -d -i chave.txt arquivo.age`.

import { Decrypter, Encrypter, generateX25519Identity, identityToRecipient } from 'age-encryption'

/** Acha a chave pública (`age1...`) num texto: o arquivo da chave pública ou a linha "# public key:". */
export function lerChavePublica(texto: string): string {
  for (const linha of texto.split(/\r?\n/)) {
    const m = linha.trim().match(/^(?:#\s*public key:\s*)?(age1[0-9a-z]+)$/)
    if (m) return m[1]
  }
  throw new Error('Não achei uma chave pública do age (começa com "age1") no arquivo.')
}

/** Acha a chave privada (`AGE-SECRET-KEY-1...`) no arquivo gerado pelo age-keygen. */
export function lerChavePrivada(texto: string): string {
  for (const linha of texto.split(/\r?\n/)) {
    const l = linha.trim()
    if (l.startsWith('AGE-SECRET-KEY-')) return l
  }
  throw new Error('Não achei a chave privada do age (começa com "AGE-SECRET-KEY-") no arquivo.')
}

export async function cifrar(dados: Uint8Array, chavePublica: string): Promise<Uint8Array> {
  const e = new Encrypter()
  e.addRecipient(chavePublica)
  return e.encrypt(dados)
}

export async function decifrar(dados: Uint8Array, chavePrivada: string): Promise<Uint8Array> {
  const d = new Decrypter()
  d.addIdentity(chavePrivada)
  try {
    return await d.decrypt(dados, 'uint8array')
  } catch (e) {
    throw new Error(`Não consegui abrir o backup com esta chave privada (${e instanceof Error ? e.message : e}).`)
  }
}

/** Par novo, no mesmo formato do arquivo do `age-keygen`. */
export async function gerarParDeChaves(agora = new Date()): Promise<{ privada: string; publica: string; arquivo: string }> {
  const privada = await generateX25519Identity()
  const publica = await identityToRecipient(privada)
  const arquivo = `# created: ${agora.toISOString()}\n# public key: ${publica}\n${privada}\n`
  return { privada, publica, arquivo }
}
