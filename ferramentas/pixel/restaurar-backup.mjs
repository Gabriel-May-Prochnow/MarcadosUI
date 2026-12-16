#!/usr/bin/env node
// Restauração de um backup cifrado (só no PC, onde fica a chave privada do age).
//
//   node ferramentas/pixel/restaurar-backup.mjs [arquivo.tar.gz.age] [opções]
//
// Sem arquivo, usa o backup mais novo da pasta de backups (backup-cris/firestore/).
// Opções:
//   --chave <arquivo>   chave privada do age (padrão: %USERPROFILE%\.marcados\chave-age.txt ou MARCADOS_CHAVE_AGE)
//   --saida <pasta>     onde gravar (padrão: backup-cris/restaurado/AAAA-MM-DD/)
//   --verificar         só confere se o backup abre e se as fichas são válidas; não grava nada
//   --relatorio         grava o relatório de problemas (relatorio-AAAA-MM-DD.md) na pasta de backups
//   --emulador          grava o backup nos emuladores (precisa de FIRESTORE_EMULATOR_HOST); nunca no projeto real
//   --pasta <pasta>     pasta dos backups (padrão: backup-cris/firestore/ ou MARCADOS_BACKUPS)

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import {
  PADRAO_ARQUIVO,
  agenteParaDocumento,
  deJsonSimples,
  desempacotar,
  gerarJsonExportacao,
  lerChavePrivada,
  lerJson,
  lerPacote,
  relatorioTexto,
} from './gerado/compartilhado.mjs'

const aqui = dirname(fileURLToPath(import.meta.url))
const raiz = resolve(aqui, '..', '..')

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    chave: { type: 'string' },
    saida: { type: 'string' },
    pasta: { type: 'string' },
    verificar: { type: 'boolean', default: false },
    relatorio: { type: 'boolean', default: false },
    emulador: { type: 'boolean', default: false },
  },
})

const pasta = resolve(args.pasta ?? process.env.MARCADOS_BACKUPS ?? join(raiz, 'backup-cris', 'firestore'))
const caminhoChave = resolve(args.chave ?? process.env.MARCADOS_CHAVE_AGE ?? join(homedir(), '.marcados', 'chave-age.txt'))

function backupMaisNovo() {
  if (!existsSync(pasta)) throw new Error(`A pasta de backups não existe: ${pasta}`)
  const nomes = readdirSync(pasta).filter((n) => PADRAO_ARQUIVO.test(n)).sort()
  if (nomes.length === 0) throw new Error(`Nenhum backup em ${pasta}`)
  return join(pasta, nomes[nomes.length - 1])
}

/** Valida a ficha do mesmo jeito que o site faz ao importar. */
function analisarFicha(texto) {
  const r = lerJson(texto, 'backup')
  return r.agentes.length === 1 && r.erros.length === 0 ? r.agentes[0] : null
}

async function gravarNosEmuladores(inst) {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('--emulador precisa de FIRESTORE_EMULATOR_HOST (rode npm run emuladores).')
  const { initializeApp } = await import('firebase-admin/app')
  const { getFirestore, Timestamp } = await import('firebase-admin/firestore')
  const db = getFirestore(initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-marcadosui' }, 'restaurar'))
  const volta = (v) => deJsonSimples(v, (d) => Timestamp.fromDate(d))
  let escritas = 0
  const gravar = async (ref, dados) => {
    await ref.set(volta(dados))
    escritas++
  }
  for (const a of inst.agentes) {
    const ref = db.collection('agentes').doc(a.id)
    if (a.agente) {
      // Remonta o documento a partir da ficha, como o site faz ao enviar (as imagens voltam para a subcoleção).
      const { doc, imagens } = await agenteParaDocumento(a.agente, String(a.doc.ownerName ?? ''))
      await gravar(ref, { ...doc, updatedAt: a.doc.updatedAt ?? doc.updatedAt })
      for (const [hash, dados] of imagens) await gravar(ref.collection('imagens').doc(hash), { dados })
    } else {
      await gravar(ref, a.doc)
    }
  }
  for (const c of inst.campanhas) {
    const ref = db.collection('campanhas').doc(c.id)
    await gravar(ref, c.doc)
    for (const [id, d] of Object.entries(c.membros ?? {})) await gravar(ref.collection('membros').doc(id), d)
    for (const [id, d] of Object.entries(c.rolagens ?? {})) await gravar(ref.collection('rolagens').doc(id), d)
    for (const [id, d] of Object.entries(c.secretas ?? {})) await gravar(ref.collection('secretas').doc(id), d)
    if (c.convite) await gravar(ref.collection('privado').doc('convite'), c.convite)
  }
  for (const nome of ['usuarios', 'mestres', 'permitidos']) {
    for (const [id, d] of Object.entries(inst[nome])) await gravar(db.collection(nome).doc(id), d)
  }
  return escritas
}

async function principal() {
  const arquivo = resolve(positionals[0] ?? backupMaisNovo())
  if (!existsSync(caminhoChave)) throw new Error(`Não achei a chave privada do age em ${caminhoChave} (use --chave).`)
  const chave = lerChavePrivada(readFileSync(caminhoChave, 'utf8'))
  const entradas = await desempacotar(new Uint8Array(readFileSync(arquivo)), chave)
  const pacote = lerPacote(entradas, analisarFicha)
  const { resumo, instantaneo } = pacote
  const data = basename(arquivo).match(PADRAO_ARQUIVO)?.slice(1, 4).join('-') ?? resumo.geradoEm.slice(0, 10)
  const validas = instantaneo.agentes.filter((a) => a.agente).length
  const c = resumo.contagens

  console.log(`Backup ${basename(arquivo)} aberto: ${c.fichas} fichas (${validas} válidas para importar), ${c.imagens} imagens, ${c.campanhas} campanhas, ${c.rolagens} rolagens.`)
  if (resumo.erros.length) console.log(`Atenção: ${resumo.erros.length} ficha(s) não puderam ser montadas no backup (documento original guardado).`)
  const invalidas = c.fichas - resumo.erros.length - validas
  if (invalidas > 0) throw new Error(`${invalidas} ficha(s) do backup não passaram na validação da importação.`)

  if (args.relatorio) {
    mkdirSync(pasta, { recursive: true })
    const caminho = join(pasta, `relatorio-${data}.md`)
    writeFileSync(caminho, relatorioTexto(resumo.problemas, data) + '\n')
    console.log(`Relatório gravado em ${caminho}`)
  }
  if (args.emulador) {
    const escritas = await gravarNosEmuladores(instantaneo)
    console.log(`Gravado nos emuladores: ${escritas} documentos.`)
  }
  if (args.verificar || args.relatorio || args.emulador) return

  const saida = resolve(args.saida ?? join(raiz, 'backup-cris', 'restaurado', data))
  for (const { nome, texto } of pacote.arquivos) {
    const destino = join(saida, ...nome.split('/'))
    mkdirSync(dirname(destino), { recursive: true })
    writeFileSync(destino, texto)
  }
  const todas = instantaneo.agentes.map((a) => a.agente).filter(Boolean)
  writeFileSync(join(saida, 'todas-as-fichas.json'), gerarJsonExportacao(todas))
  console.log(`Restaurado em ${saida}`)
  console.log(`Para importar no site: "Abrir arquivo" e escolha um arquivo de fichas/ (ou todas-as-fichas.json).`)
}

try {
  await principal()
  process.exit(0)
} catch (e) {
  console.error(`Erro: ${e instanceof Error ? e.message : e}`)
  process.exit(1)
}
