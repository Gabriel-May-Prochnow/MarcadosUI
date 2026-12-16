// Conteúdo do backup: do instantâneo lido do Firestore para as entradas do tar, e o caminho de volta.
//
// Dentro do .tar.gz.age:
//   LEIA-ME.txt
//   resumo.json                       contagens, problemas (com nomes) e erros
//   fichas/<nome>-<id>.json           uma ficha por arquivo, no formato da exportação do site (importa direto)
//   firestore/agentes/<id>.json       documento como está no banco (JSON da ficha sem as imagens)
//   firestore/agentes/<id>.imagens.json   só quando a ficha não pôde ser montada (para não perder as imagens)
//   firestore/campanhas/<id>.json     { doc, membros, rolagens, secretas?, convite? }
//   firestore/usuarios.json, mestres.json, permitidos.json, contas.json

import { documentoParaAgente, type DocumentoFicha } from '../../../src/lib/nuvemMapeamento'
import { gerarJsonExportacao } from '../../../src/lib/importacao'
import type { Agente } from '../../../src/lib/esquema'
import type { EntradaTar } from './tar'
import { contarProblemas, verificar, type Problemas } from './verificacoes'

export const FORMATO_BACKUP = 'marcados-backup'
export const VERSAO_BACKUP = 1

export type Dados = Record<string, unknown>

export interface AgenteLido {
  id: string
  doc: Dados
  /** hash → data URL (subcoleção `imagens/`). */
  imagens: Record<string, string>
}

export interface CampanhaLida {
  id: string
  doc: Dados
  membros: Record<string, Dados>
  rolagens: Record<string, Dados>
  secretas?: Record<string, Dados>
  convite?: Dados
}

export interface ContaLida {
  uid: string
  email: string
  nome: string
  criadaEm: string
  ultimoLogin: string
}

export interface Instantaneo {
  geradoEm: string
  projeto: string
  agentes: AgenteLido[]
  campanhas: CampanhaLida[]
  usuarios: Record<string, Dados>
  mestres: Record<string, Dados>
  permitidos: Record<string, Dados>
  /** null quando não há permissão para listar as contas de login. */
  contas: ContaLida[] | null
}

export interface Contagens {
  fichas: number
  fichasComErro: number
  imagens: number
  campanhas: number
  membros: number
  rolagens: number
  usuarios: number
  mestres: number
  permitidos: number
  contas: number | null
}

export interface Resumo {
  formato: typeof FORMATO_BACKUP
  versao: number
  geradoEm: string
  projeto: string
  contagens: Contagens
  problemas: Problemas
  erros: { agenteId: string; nome: string; mensagem: string }[]
}

const codificador = new TextEncoder()
const decodificador = new TextDecoder()
const json = (v: unknown) => codificador.encode(JSON.stringify(v, null, 2))

/** Nome de arquivo seguro: sem acentos, minúsculo, curto. */
export function slug(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase()
      .slice(0, 40)
      .replace(/-$/, '') || 'agente'
  )
}

export function contar(inst: Instantaneo, fichasComErro = 0): Contagens {
  return {
    fichas: inst.agentes.length,
    fichasComErro,
    imagens: inst.agentes.reduce((n, a) => n + Object.keys(a.imagens).length, 0),
    campanhas: inst.campanhas.length,
    membros: inst.campanhas.reduce((n, c) => n + Object.keys(c.membros).length, 0),
    rolagens: inst.campanhas.reduce((n, c) => n + Object.keys(c.rolagens).length + Object.keys(c.secretas ?? {}).length, 0),
    usuarios: Object.keys(inst.usuarios).length,
    mestres: Object.keys(inst.mestres).length,
    permitidos: Object.keys(inst.permitidos).length,
    contas: inst.contas ? inst.contas.length : null,
  }
}

const LEIA_ME = `Backup das fichas do site (Firestore).

fichas/      uma ficha por arquivo, no formato de exportação do site.
             Para restaurar: no site, "Abrir arquivo" e escolha o arquivo da ficha.
firestore/   os documentos como estavam no banco (para conferência ou restauração completa).
resumo.json  contagens e problemas encontrados.
`

export async function montarPacote(inst: Instantaneo): Promise<{ entradas: EntradaTar[]; resumo: Resumo }> {
  const entradas: EntradaTar[] = []
  const erros: Resumo['erros'] = []
  for (const a of inst.agentes) {
    const nome = String(a.doc.name ?? '') || 'sem nome'
    entradas.push({ nome: `firestore/agentes/${a.id}.json`, dados: json(a.doc) })
    try {
      const agente = await documentoParaAgente(a.doc as unknown as DocumentoFicha, new Map(Object.entries(a.imagens)))
      entradas.push({ nome: `fichas/${slug(agente.info.name || nome)}-${a.id}.json`, dados: codificador.encode(gerarJsonExportacao([agente])) })
    } catch (e) {
      erros.push({ agenteId: a.id, nome, mensagem: e instanceof Error ? e.message : String(e) })
      entradas.push({ nome: `firestore/agentes/${a.id}.imagens.json`, dados: json(a.imagens) })
    }
  }
  for (const c of inst.campanhas) {
    const { id, ...resto } = c
    entradas.push({ nome: `firestore/campanhas/${id}.json`, dados: json(resto) })
  }
  entradas.push({ nome: 'firestore/usuarios.json', dados: json(inst.usuarios) })
  entradas.push({ nome: 'firestore/mestres.json', dados: json(inst.mestres) })
  entradas.push({ nome: 'firestore/permitidos.json', dados: json(inst.permitidos) })
  if (inst.contas) entradas.push({ nome: 'firestore/contas.json', dados: json(inst.contas) })

  const resumo: Resumo = {
    formato: FORMATO_BACKUP,
    versao: VERSAO_BACKUP,
    geradoEm: inst.geradoEm,
    projeto: inst.projeto,
    contagens: contar(inst, erros.length),
    problemas: verificar(inst),
    erros,
  }
  entradas.unshift({ nome: 'LEIA-ME.txt', dados: codificador.encode(LEIA_ME) }, { nome: 'resumo.json', dados: json(resumo) })
  return { entradas, resumo }
}

/** O que vai para o `ultimo-backup.json` (fica aberto no Pixel): só números, nenhum nome ou e-mail. */
export function resumoPublico(resumo: Resumo): { contagens: Contagens; problemas: Record<string, number | null> } {
  return { contagens: resumo.contagens, problemas: contarProblemas(resumo.problemas) }
}

export interface PacoteLido {
  resumo: Resumo
  /** caminho dentro do pacote → texto da exportação */
  fichas: { arquivo: string; texto: string }[]
  /** todos os arquivos, para gravar a restauração completa */
  arquivos: { nome: string; texto: string }[]
  instantaneo: Omit<Instantaneo, 'agentes'> & { agentes: { id: string; doc: Dados; agente: Agente | null }[] }
}

/** Lê as entradas do tar. Os agentes vêm das fichas (com as imagens já embutidas). */
export function lerPacote(entradas: EntradaTar[], analisarFicha: (texto: string) => Agente | null): PacoteLido {
  const arquivos = entradas.map((e) => ({ nome: e.nome, texto: decodificador.decode(e.dados) }))
  const porNome = new Map(arquivos.map((a) => [a.nome, a.texto]))
  const ler = <T>(nome: string, padrao: T): T => (porNome.has(nome) ? (JSON.parse(porNome.get(nome)!) as T) : padrao)
  const resumo = ler<Resumo | null>('resumo.json', null)
  if (!resumo || resumo.formato !== FORMATO_BACKUP) throw new Error('Este arquivo não parece um backup das fichas (falta o resumo.json).')

  const fichas = arquivos.filter((a) => a.nome.startsWith('fichas/')).map((a) => ({ arquivo: a.nome, texto: a.texto }))
  const agentePorId = new Map<string, Agente>()
  for (const f of fichas) {
    const agente = analisarFicha(f.texto)
    if (agente) agentePorId.set(agente.id, agente)
  }
  const agentes = arquivos
    .filter((a) => /^firestore\/agentes\/[^/]+\.json$/.test(a.nome) && !a.nome.endsWith('.imagens.json'))
    .map((a) => {
      const id = a.nome.slice('firestore/agentes/'.length, -'.json'.length)
      return { id, doc: JSON.parse(a.texto) as Dados, agente: agentePorId.get(id) ?? null }
    })
  const campanhas = arquivos
    .filter((a) => a.nome.startsWith('firestore/campanhas/'))
    .map((a) => ({ id: a.nome.slice('firestore/campanhas/'.length, -'.json'.length), ...(JSON.parse(a.texto) as Omit<CampanhaLida, 'id'>) }))
  return {
    resumo,
    fichas,
    arquivos,
    instantaneo: {
      geradoEm: resumo.geradoEm,
      projeto: resumo.projeto,
      agentes,
      campanhas,
      usuarios: ler('firestore/usuarios.json', {}),
      mestres: ler('firestore/mestres.json', {}),
      permitidos: ler('firestore/permitidos.json', {}),
      contas: ler<ContaLida[] | null>('firestore/contas.json', null),
    },
  }
}
