import { describe, expect, it } from 'vitest'
import { gunzipSync, gzipSync } from 'node:zlib'
import { criarAgente } from '../../../src/lib/agentes'
import { novaHabilidade } from '../../../src/lib/esquema'
import { lerJson } from '../../../src/lib/importacao'
import { agenteParaDocumento } from '../../../src/lib/nuvemMapeamento'
import { cifrar, decifrar, gerarParDeChaves, lerChavePrivada, lerChavePublica } from './cifra'
import { lerPacote, montarPacote, resumoPublico, slug, type Instantaneo } from './pacote'
import { dataLocal, escolherParaApagar, nomeDoBackup } from './retencao'
import { deJsonSimples, paraJsonSimples } from './serializacao'
import { criarTar, lerTar } from './tar'
import { verificar } from './verificacoes'

const bytes = (s: string) => new TextEncoder().encode(s)
const texto = (b: Uint8Array) => new TextDecoder().decode(b)

describe('tar', () => {
  it('ida e volta, com nome longo, acento e arquivo vazio', () => {
    const entradas = [
      { nome: 'LEIA-ME.txt', dados: bytes('olá') },
      { nome: 'vazio.json', dados: new Uint8Array() },
      { nome: `fichas/${'a'.repeat(90)}/${'b'.repeat(80)}.json`, dados: bytes('x'.repeat(1500)) },
      { nome: 'fichas/joão-ção.json', dados: bytes('{"a":1}') },
    ]
    const tar = criarTar(entradas)
    expect(tar.length % 512).toBe(0)
    const lidas = lerTar(tar)
    expect(lidas.map((e) => e.nome)).toEqual(entradas.map((e) => e.nome))
    expect(lidas.map((e) => texto(e.dados))).toEqual(entradas.map((e) => texto(e.dados)))
  })

  it('acusa arquivo corrompido', () => {
    const tar = criarTar([{ nome: 'a.txt', dados: bytes('abc') }])
    tar[10] ^= 0xff
    expect(() => lerTar(tar)).toThrow(/corrompido/)
  })

  it('sobrevive ao gzip', () => {
    const tar = criarTar([{ nome: 'a.txt', dados: bytes('abc'.repeat(1000)) }])
    expect(texto(lerTar(new Uint8Array(gunzipSync(gzipSync(tar))))[0].dados)).toBe('abc'.repeat(1000))
  })
})

describe('cifra', () => {
  it('cifra com a pública e abre só com a privada certa', async () => {
    const par = await gerarParDeChaves()
    expect(lerChavePublica(par.arquivo)).toBe(par.publica)
    expect(lerChavePrivada(par.arquivo)).toBe(par.privada)
    const cifrado = await cifrar(bytes('segredo'), par.publica)
    expect(texto(cifrado)).not.toContain('segredo')
    expect(texto(await decifrar(cifrado, par.privada))).toBe('segredo')
    const outro = await gerarParDeChaves()
    await expect(decifrar(cifrado, outro.privada)).rejects.toThrow(/Não consegui abrir/)
  })

  it('lê a chave pública sozinha num arquivo', () => {
    expect(lerChavePublica('age1abc123\n')).toBe('age1abc123')
    expect(() => lerChavePublica('nada aqui')).toThrow(/age1/)
  })
})

describe('retenção', () => {
  const dias = (inicio: string, n: number) =>
    Array.from({ length: n }, (_, i) => nomeDoBackup(new Date(Date.parse(`${inicio}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10)))

  it('guarda 30 diários e o primeiro de cada um dos 12 meses', () => {
    const nomes = [...dias('2025-10-01', 450), 'ultimo-backup.json', 'outro.txt']
    const hoje = '2026-12-24' // último dia da lista
    const apagar = new Set(escolherParaApagar(nomes, hoje, { diarios: 30, mensais: 12 }))
    const ficam = nomes.filter((n) => n.startsWith('marcados-') && !apagar.has(n))
    expect(apagar.has('ultimo-backup.json')).toBe(false)
    expect(ficam).toContain(nomeDoBackup('2026-12-24'))
    expect(ficam).toContain(nomeDoBackup('2026-11-25'))
    expect(ficam).not.toContain(nomeDoBackup('2026-11-24'))
    expect(ficam).toContain(nomeDoBackup('2026-01-01'))
    expect(ficam).not.toContain(nomeDoBackup('2025-12-01'))
    expect(ficam.length).toBe(30 + 11) // 01/12 já está entre os diários; mais 11 meses
  })

  it('nunca apaga o mais novo, mesmo antigo', () => {
    expect(escolherParaApagar([nomeDoBackup('2020-01-05')], '2026-12-16', { diarios: 30, mensais: 12 })).toEqual([])
  })

  it('data no fuso de São Paulo', () => {
    expect(dataLocal(new Date('2026-12-17T02:30:00Z'))).toBe('2026-12-16')
  })
})

describe('serialização', () => {
  it('Timestamp vira objeto marcado e volta', () => {
    const ts = { seconds: 10, nanoseconds: 0, toDate: () => new Date('2026-01-02T03:04:05Z') }
    const json = paraJsonSimples({ a: ts, b: [ts], c: 'x' })
    expect(json).toEqual({ a: { __tipo: 'timestamp', iso: '2026-01-02T03:04:05.000Z' }, b: [{ __tipo: 'timestamp', iso: '2026-01-02T03:04:05.000Z' }], c: 'x' })
    const volta = deJsonSimples(JSON.parse(JSON.stringify(json)), (d) => `TS(${d.toISOString()})`)
    expect(volta).toEqual({ a: 'TS(2026-01-02T03:04:05.000Z)', b: ['TS(2026-01-02T03:04:05.000Z)'], c: 'x' })
  })
})

async function instantaneoDeTeste(): Promise<{ inst: Instantaneo; original: ReturnType<typeof criarAgente> }> {
  const a = criarAgente({ info: { name: 'Iara Vasconcelos' } })
  a.ownerId = 'uid1'
  a.campaignId = 'camp1'
  const h = novaHabilidade()
  h.title = 'Poder com desenho'
  h.image = 'data:image/webp;base64,' + 'B'.repeat(200_000)
  a.abilities.push(h)
  const { doc, imagens } = await agenteParaDocumento(a, 'Fulana')
  const orfa = 'data:image/webp;base64,ZZZ'
  const semDono = criarAgente({ info: { name: 'Perdida' } })
  semDono.campaignId = 'apagada'
  const d2 = await agenteParaDocumento(semDono)
  const inst: Instantaneo = {
    geradoEm: '2026-12-16T07:00:00.000Z',
    projeto: 'teste',
    agentes: [
      { id: a.id, doc: doc as unknown as Record<string, unknown>, imagens: { ...Object.fromEntries(imagens), orfa123: orfa } },
      { id: semDono.id, doc: d2.doc as unknown as Record<string, unknown>, imagens: {} },
      { id: 'quebrada', doc: { name: 'Quebrada', json: '{"nao":"é ficha"', ownerId: 'uid1' }, imagens: { x: orfa } },
    ],
    campanhas: [
      {
        id: 'camp1',
        doc: { name: 'Mesa', gmUid: 'uid1', members: ['uid1'] },
        membros: { uid1: { name: 'Fulana' } },
        rolagens: Object.fromEntries(Array.from({ length: 205 }, (_, i) => [`r${i}`, { total: i }])),
      },
    ],
    usuarios: { uid1: { fichas: [a.id, 'quebrada', 'x', 'y'] } },
    mestres: { uid1: { campanhas: ['camp1'] } },
    permitidos: { 'fulana@exemplo.com': {}, 'nunca@exemplo.com': {} },
    contas: [{ uid: 'uid1', email: 'Fulana@exemplo.com', nome: 'Fulana', criadaEm: '', ultimoLogin: '' }],
  }
  return { inst, original: a }
}

describe('verificações', () => {
  it('aponta os problemas', async () => {
    const { inst, original } = await instantaneoDeTeste()
    const p = verificar(inst)
    expect(p.imagensOrfas.map((i) => i.hash).sort()).toEqual(['orfa123', 'x'])
    expect(p.imagensFaltando).toEqual([])
    expect(p.fichasSemDono.map((f) => f.nome)).toEqual(['Perdida'])
    expect(p.fichasDeCampanhaApagada.map((f) => f.campaignId)).toEqual(['apagada'])
    expect(p.pertoDoLimite).toEqual([{ uid: 'uid1', nome: 'Fulana', fichas: 4 }])
    expect(p.logAcimaDoLimite).toEqual([{ campanhaId: 'camp1', nome: 'Mesa', rolagens: 205 }])
    expect(p.listasDivergentes).toEqual([{ uid: 'uid1', nome: 'Fulana', naLista: 4, donoDe: 2 }])
    expect(p.permitidosQueNuncaEntraram).toEqual(['nunca@exemplo.com'])
    expect(original.id).toBeTruthy()
  })

  it('sem contas de login, não chuta quem nunca entrou', async () => {
    const { inst } = await instantaneoDeTeste()
    inst.contas = null
    const p = verificar(inst)
    expect(p.permitidosQueNuncaEntraram).toBeNull()
    expect(p.fichasSemDono.map((f) => f.nome)).toEqual(['Perdida'])
  })
})

describe('pacote', () => {
  it('monta fichas importáveis iguais às originais e lê de volta', async () => {
    const { inst, original } = await instantaneoDeTeste()
    const { entradas, resumo } = await montarPacote(inst)
    expect(resumo.contagens).toMatchObject({ fichas: 3, fichasComErro: 1, campanhas: 1, rolagens: 205, contas: 1 })
    expect(resumo.erros.map((e) => e.agenteId)).toEqual(['quebrada'])
    const nomes = entradas.map((e) => e.nome)
    expect(nomes).toContain(`fichas/iara-vasconcelos-${original.id}.json`)
    expect(nomes).toContain('firestore/agentes/quebrada.imagens.json')

    const arquivoFicha = entradas.find((e) => e.nome === `fichas/iara-vasconcelos-${original.id}.json`)!
    const importado = lerJson(texto(arquivoFicha.dados))
    expect(importado.erros).toEqual([])
    expect(importado.agentes[0]).toEqual(original)

    const lido = lerPacote(lerTar(criarTar(entradas)), (t) => lerJson(t).agentes[0] ?? null)
    expect(lido.resumo.contagens.fichas).toBe(3)
    expect(lido.instantaneo.agentes.find((a) => a.id === original.id)?.agente).toEqual(original)
    expect(lido.instantaneo.agentes.find((a) => a.id === 'quebrada')?.agente).toBeNull()
    expect(lido.instantaneo.campanhas[0].id).toBe('camp1')
    expect(lido.instantaneo.contas).toHaveLength(1)
  })

  it('o resumo público não tem nomes nem e-mails', async () => {
    const { inst } = await instantaneoDeTeste()
    const { resumo } = await montarPacote(inst)
    const publico = JSON.stringify(resumoPublico(resumo))
    for (const proibido of ['Iara', 'Fulana', 'Perdida', 'exemplo.com', 'Mesa', 'uid1']) expect(publico).not.toContain(proibido)
  })

  it('slug', () => {
    expect(slug('  Obá Occean!! ')).toBe('oba-occean')
    expect(slug('')).toBe('agente')
  })
})
