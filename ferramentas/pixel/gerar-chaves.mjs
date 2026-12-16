#!/usr/bin/env node
// Gera o par de chaves do age no PC (alternativa ao `age-keygen`, sem instalar nada).
//   node ferramentas/pixel/gerar-chaves.mjs
// Grava:
//   %USERPROFILE%\.marcados\chave-age.txt          chave PRIVADA: abre os backups. Nunca vai para o Pixel nem para o git.
//   %USERPROFILE%\.marcados\chave-age-publica.txt  chave pública: vai para o Pixel (~/marcados/age-publica.txt).
// Não sobrescreve uma chave que já existe.

import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { gerarParDeChaves } from './gerado/compartilhado.mjs'

const pasta = join(homedir(), '.marcados')
const privada = join(pasta, 'chave-age.txt')
const publica = join(pasta, 'chave-age-publica.txt')

if (existsSync(privada)) {
  console.error(`Já existe uma chave em ${privada}. Não vou sobrescrever (os backups antigos só abrem com ela).`)
  process.exit(1)
}
mkdirSync(pasta, { recursive: true })
const par = await gerarParDeChaves()
writeFileSync(privada, par.arquivo, { mode: 0o600 })
writeFileSync(publica, par.publica + '\n')
console.log(`Chave privada: ${privada}`)
console.log(`Chave pública: ${publica}`)
console.log('')
console.log('IMPORTANTE: guarde uma segunda cópia da chave privada fora do PC (pendrive ou papel).')
console.log('Sem ela, nenhum backup abre.')
