import { describe, expect, it } from 'vitest'
import { cenaVazia, cenaParaJogador, tokenSchema, type Cena } from './mesa/cena'
import { areasQueAgem, atingidosPelaArea, dentroDaArea, dtDasAreas, gastarAreas, levarAreas, saidasDeArea, vulneravelPelaArea } from './mesa/areas'
import { linhaDoPerigo, sanidadeDoPerigo } from './mesa/perigo'
import { perigoDe } from './perigos'
import { ritualDaChave } from './rituaisNoAlvo'
import { areaDoRitual, chaveDasPartes, RITUAIS_DE_AREA } from './rituaisDeArea'
import { ritualNoCatalogo } from './ritualNoCatalogo'

const token = (id: string, x: number, mais = {}) => tokenSchema.parse({ id, nome: id, x, y: 100, cor: '#ff0000', imagem: null, tamanho: 1, jogadorMove: true, ...mais })
function cena(ritual: object = {}): Cena {
  const c = cenaVazia()
  c.tokens = [token('mago', 100), token('perto', 170), token('longe', 1500)]
  c.efeitos = [{ id: 'a', tipo: 'circulo', cor: '#ffffff', x: 100, y: 100, x2: 380, y2: 100, nome: 'Área', ritual: { id: 'poeira-da-podridao', forma: 0, autor: 'mago', titulo: '', dtDoRitual: 20, chave: chaveDasPartes('poeira-da-podridao', '4d8 Morte; fort DT metade', 20), quando: 'comeco', rodadas: null, segue: false, poupa: false, dt: 0, lembrete: '', ...ritual } }]
  return c
}

describe('rituais de área', () => {
  it('todos são do catálogo e toda parte se entende, nas três formas', () => {
    for (const id of RITUAIS_DE_AREA) {
      expect(ritualNoCatalogo({ catalogId: id, name: '' }), id).toBeTruthy()
      for (const f of [0, 1, 2]) {
        const a = areaDoRitual(id, f)
        // O Backup só tem área na forma verdadeira.
        if (!a) continue
        for (const partes of [a.partes, a.noAgarrado, a.botao?.partes, a.aoSair?.partes, ...(a.opcoes ?? []).map((o) => o.partes)]) if (partes) {
          const chave = chaveDasPartes(id, partes, 20, 'x', 15)
          expect(perigoDe(chave), chave).toBeTruthy()
          expect(ritualDaChave(chave)).toBe(id)
        }
      }
    }
    expect(areaDoRitual('eletrocussao', 0)).toBeNull()
  })
  it('age em quem está dentro, na hora certa', () => {
    const c = cena()
    expect(areasQueAgem(c, 'comeco', ['perto'])[0].quem.map((t) => t.id)).toEqual(['perto'])
    expect(areasQueAgem(c, 'comeco', ['longe'])).toEqual([])
    expect(areasQueAgem(c, 'autor', ['mago'])).toEqual([])
    const doAutor = cena({ quando: 'autor', poupa: true })
    expect(areasQueAgem(doAutor, 'autor', ['mago'])[0].quem.map((t) => t.id)).toEqual(['perto'])
    expect(atingidosPelaArea(c, c.efeitos[0]).map((t) => t.id)).toEqual(['mago', 'perto'])
  })
  it('onde o livro fala em alvo, quem conjurou e o lado dele ficam de fora até ele querer', () => {
    const c = cena({ id: 'purgatorio', chave: '' })
    c.tokens[0].dono = 'Bia'
    c.tokens.push(token('amigo', 200, { dono: 'Ana' }))
    const quem = () => atingidosPelaArea(c, c.efeitos[0]).map((t) => t.id)
    expect(dentroDaArea(c, c.efeitos[0]).map((t) => t.id)).toEqual(['mago', 'perto', 'amigo'])
    expect(quem()).toEqual(['perto'])
    c.efeitos[0].ritual!.escolhas = { perto: false, amigo: true, mago: true }
    expect(quem()).toEqual(['mago', 'amigo'])
    // "Seres na área" pega todos.
    c.efeitos[0].ritual!.id = 'poeira-da-podridao'
    expect(quem()).toEqual(['mago', 'perto', 'amigo'])
    expect(['tentaculos-de-lodo', 'presenca-do-medo', 'as02-capturar-momento', 'purgatorio'].every((id) => areaDoRitual(id, 0)!.escolhe)).toBe(true)
    expect(['fim-inevitavel', 'deflagracao-de-energia'].map((id) => [areaDoRitual(id, 0)!.escolhe, areaDoRitual(id, 2)!.escolhe])).toEqual([[false, true], [false, true]])
  })
  it('Purgatório: afetados vulneráveis, e quem sai é segurado', () => {
    const c = cena({ id: 'purgatorio', chave: '' })
    c.tokens[0].dono = 'Bia'
    expect(vulneravelPelaArea(c, 'perto')).toEqual(['Balístico', 'Corte', 'Impacto', 'Perfuração'])
    expect(vulneravelPelaArea(c, 'mago')).toEqual([])
    expect(vulneravelPelaArea(c, 'longe')).toEqual([])
    const antes = new Map(c.tokens.map((t) => [t.id, { x: t.x, y: t.y }]))
    for (const t of c.tokens) t.x += 900
    expect(saidasDeArea(c, antes).map((s) => s.quem)).toEqual([['perto']])
    expect(saidasDeArea(c, new Map([['perto', { x: 1000, y: 100 }]]))).toEqual([])
  })
  it('só condição, em quem já está com ela, não age de novo', () => {
    const c = cena({ chave: chaveDasPartes('dissonancia-acustica', 'fica surdo', 20) })
    expect(areasQueAgem(c, 'comeco', ['perto'])).toHaveLength(1)
    c.tokens[1].condicoes = ['surdo']
    expect(areasQueAgem(c, 'comeco', ['perto'])).toEqual([])
  })
  it('perde rodadas na vez de quem conjurou e acaba', () => {
    const c = cena({ rodadas: 2 })
    expect(gastarAreas(c, ['perto'])).toEqual([])
    expect(gastarAreas(c, ['mago'])).toEqual([])
    expect(gastarAreas(c, ['mago'])).toEqual(['Área'])
    expect(c.efeitos).toEqual([])
  })
  it('anda com quem conjurou e muda a DT de dentro', () => {
    const c = cena({ segue: true, dt: 5 })
    c.tokens[0].x = 300
    expect(levarAreas(c)).toBe(true)
    expect(c.efeitos[0]).toMatchObject({ x: 300, x2: 580 })
    expect(levarAreas(c)).toBe(false)
    expect(dtDasAreas(c, ['perto'])).toBe(5)
    expect(dtDasAreas(c, ['longe'])).toBe(0)
  })
  it('os jogadores recebem só o desenho e o nome', () => {
    const { efeitos } = cenaParaJogador(cena(), false)
    expect(efeitos[0].nome).toBe('Área')
    expect(JSON.stringify(efeitos)).not.toContain('ritual')
  })
  it('dano de Medo e mental no mesmo teste', () => {
    const l = linhaDoPerigo('a', chaveDasPartes('presenca-do-medo', '5d8 Medo; mental 5d8; fica atordoado 1; von DT metade', 20), undefined, 25, () => 11)
    expect(l.passou).toBe(true)
    expect(sanidadeDoPerigo(l.seFalhar, 50, 0)).toBe(11)
    expect(sanidadeDoPerigo(l.sePassar, 50, 0)).toBe(5)
    expect(l.seFalhar.dano).toBe(11)
  })
})
