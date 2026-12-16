// Importação e exportação de agentes em JSON.
//
// Formatos aceitos na importação:
//   1. Um agente:           { "info": {...}, "attributes": {...}, ... }
//   2. Uma lista:           [ {agente}, {agente} ]
//   3. Arquivo exportado:   { "formato": "ficha-ordem-paranormal", "versao": 1, "agentes": [...] }
// Campos ausentes recebem valor padrão; campos com tipo errado geram erro e o agente é recusado.

import { ZodError, type z } from 'zod'
import { agenteSchema, novoId, type Agente } from './esquema'
import { converterFichaCris, pareceFichaCris } from './cris'

function nomeDoBrutoCris(bruto: Record<string, unknown>, indice: number): string {
  return typeof bruto.name === 'string' && bruto.name.trim() ? `"${bruto.name.trim()}"` : `agente #${indice + 1}`
}

export const FORMATO_EXPORTACAO = 'ficha-ordem-paranormal'
export const VERSAO_EXPORTACAO = 1

export interface ErroImportacao {
  origem: string
  mensagem: string
  detalhes: string[]
}

export interface AvisoImportacao {
  origem: string
  id: string
  nome: string
  mensagens: string[]
}

export interface ResultadoLeitura {
  agentes: Agente[]
  erros: ErroImportacao[]
  /** Observações sobre agentes importados (ex.: convertidos do C.R.I.S.). */
  avisos: AvisoImportacao[]
}

const ROTULOS: Record<string, string> = {
  info: 'Identificação',
  name: 'nome',
  player: 'jogador',
  origin: 'origem',
  class: 'classe',
  classCalc: 'classe para cálculo',
  attributes: 'Atributos',
  nex: 'NEX',
  resources: 'Recursos',
  current: 'atual',
  maxOverride: 'máximo manual',
  defense: 'Defesa',
  skills: 'Perícias',
  attr: 'atributo',
  training: 'treino',
  other: 'outros',
  attacks: 'Ataques',
  abilities: 'Habilidades',
  rituals: 'Rituais',
  list: 'lista',
  inventory: 'Inventário',
  items: 'itens',
  description: 'Descrição',
  movement: 'Deslocamento',
}

function formatarCaminho(caminho: PropertyKey[]): string {
  if (!caminho.length) return 'agente'
  return caminho
    .map((parte) => (typeof parte === 'number' ? `#${parte + 1}` : (ROTULOS[String(parte)] ?? String(parte))))
    .join(' › ')
}

export function formatarErros(erro: z.ZodError): string[] {
  return erro.issues.map((i) => `${formatarCaminho(i.path)}: ${i.message}`)
}

function nomeDoBruto(bruto: unknown, indice: number): string {
  const nome = (bruto as { info?: { name?: unknown } })?.info?.name
  return typeof nome === 'string' && nome.trim() ? `"${nome.trim()}"` : `agente #${indice + 1}`
}

/** Lê o texto de um arquivo JSON e valida cada agente encontrado. */
export function lerJson(texto: string, origem = 'arquivo'): ResultadoLeitura {
  let dados: unknown
  try {
    dados = JSON.parse(texto)
  } catch (e) {
    return {
      agentes: [],
      avisos: [],
      erros: [{ origem, mensagem: 'O arquivo não é um JSON válido.', detalhes: [String((e as Error).message)] }],
    }
  }

  let brutos: unknown[]
  if (Array.isArray(dados)) {
    brutos = dados
  } else if (dados && typeof dados === 'object' && Array.isArray((dados as { agentes?: unknown }).agentes)) {
    brutos = (dados as { agentes: unknown[] }).agentes
  } else if (dados && typeof dados === 'object') {
    brutos = [dados]
  } else {
    return {
      agentes: [],
      avisos: [],
      erros: [{ origem, mensagem: 'O JSON não contém nenhum agente.', detalhes: [] }],
    }
  }

  const resultado: ResultadoLeitura = { agentes: [], erros: [], avisos: [] }
  brutos.forEach((bruto, indice) => {
    if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) {
      resultado.erros.push({ origem, mensagem: `Item #${indice + 1} não é um agente.`, detalhes: [] })
      return
    }
    if (pareceFichaCris(bruto)) {
      try {
        const { agente, avisos } = converterFichaCris(bruto)
        resultado.agentes.push(agente)
        resultado.avisos.push({
          origem,
          id: agente.id,
          nome: agente.info.name || `agente #${indice + 1}`,
          mensagens: ['Convertido do formato do C.R.I.S.', ...avisos],
        })
      } catch (e) {
        resultado.erros.push({
          origem,
          mensagem: `Não foi possível converter ${nomeDoBrutoCris(bruto, indice)} do C.R.I.S.`,
          detalhes: e instanceof ZodError ? formatarErros(e) : [String((e as Error)?.message ?? e)],
        })
      }
      return
    }
    const validado = agenteSchema.safeParse(bruto)
    if (validado.success) {
      resultado.agentes.push(validado.data)
    } else {
      resultado.erros.push({
        origem,
        mensagem: `Não foi possível importar ${nomeDoBruto(bruto, indice)}.`,
        detalhes: formatarErros(validado.error),
      })
    }
  })
  if (!brutos.length) {
    resultado.erros.push({ origem, mensagem: 'A lista de agentes está vazia.', detalhes: [] })
  }
  return resultado
}

/** Cópia do agente com novo id (os ids internos de ataques, itens etc. podem ficar iguais). */
export function copiarAgente(agente: Agente, sufixo = ' (cópia)'): Agente {
  const agora = new Date().toISOString()
  const copia = structuredClone(agente)
  copia.id = novoId()
  copia.info.name = (copia.info.name || 'Agente sem nome') + sufixo
  copia.createdAt = agora
  copia.updatedAt = agora
  return copia
}

export function gerarJsonExportacao(agentes: Agente[]): string {
  return JSON.stringify(
    {
      formato: FORMATO_EXPORTACAO,
      versao: VERSAO_EXPORTACAO,
      exportadoEm: new Date().toISOString(),
      agentes,
    },
    null,
    2,
  )
}

export function nomeArquivoExportacao(agentes: Agente[]): string {
  const data = new Date().toISOString().slice(0, 10)
  if (agentes.length === 1) {
    const nome = (agentes[0].info.name || 'agente')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase()
    return `${nome || 'agente'}-${data}.json`
  }
  return `agentes-${data}.json`
}

export function baixarArquivo(nome: string, conteudo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
