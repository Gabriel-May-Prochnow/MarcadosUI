// Ponto de entrada empacotado pelo Vite (modo SSR) em `ferramentas/pixel/gerado/compartilhado.mjs`.
// Reúne o código do site que os scripts do backup usam (mapeamento da nuvem, exportação, esquema), sem duplicar.
// Gerar: npm run pixel:build

import { gunzipSync, gzipSync } from 'node:zlib'
import { cifrar, decifrar } from './cifra'
import { criarTar, lerTar, type EntradaTar } from './tar'

export { agenteParaDocumento, documentoParaAgente, imagensReferenciadas } from '../../../src/lib/nuvemMapeamento'
export { gerarJsonExportacao, lerJson } from '../../../src/lib/importacao'
export { LIMITE_CAMPANHAS, LIMITE_FICHAS, LIMITE_LOG } from '../../../src/lib/acesso'
export { cifrar, decifrar, gerarParDeChaves, lerChavePrivada, lerChavePublica } from './cifra'
export { criarTar, lerTar } from './tar'
export { dataLocal, escolherParaApagar, nomeDoBackup, PADRAO_ARQUIVO, primeiroMesGuardado } from './retencao'
export { contarProblemas, relatorioTexto, verificar } from './verificacoes'
export { lerPacote, montarPacote, resumoPublico, slug } from './pacote'
export { deJsonSimples, paraJsonSimples } from './serializacao'

/** tar → gzip → age. Tudo em memória. */
export async function empacotar(entradas: EntradaTar[], chavePublica: string, data = new Date()): Promise<Uint8Array> {
  return cifrar(gzipSync(criarTar(entradas, data), { level: 9 }), chavePublica)
}

/** age → gunzip → tar. Tudo em memória. */
export async function desempacotar(dados: Uint8Array, chavePrivada: string): Promise<EntradaTar[]> {
  return lerTar(new Uint8Array(gunzipSync(await decifrar(dados, chavePrivada))))
}
