// O que mudou numa ficha enquanto o mestre estava sem internet (puro, testado). Guarda só os pontos que
// ele mexeu, e não a ficha inteira: ao voltar, o que o jogador mudou no resto continua valendo.

/** Um ponto do JSON da ficha. Sem `valor`, o que estava ali saiu. */
export interface Mudanca {
  /** Nomes dos campos. Item de lista com id: `#id`; texto numa lista: `=texto`. */
  caminho: string[]
  valor?: unknown
}

type Objeto = Record<string, unknown>
const ehObjeto = (v: unknown): v is Objeto => !!v && typeof v === 'object' && !Array.isArray(v)

const chaveDoItem = (v: unknown): string | null =>
  typeof v === 'string' ? `=${v}` : ehObjeto(v) && typeof v.id === 'string' && v.id ? `#${v.id}` : null

/** As chaves dos itens, ou null se a lista não dá para comparar item a item. */
function chaves(lista: unknown[]): string[] | null {
  const c = lista.map(chaveDoItem)
  return c.every((x) => x !== null) && new Set(c).size === c.length ? (c as string[]) : null
}

export function diferencas(antes: unknown, depois: unknown, caminho: string[] = []): Mudanca[] {
  if (Object.is(antes, depois)) return []
  if (ehObjeto(antes) && ehObjeto(depois)) {
    return [...new Set([...Object.keys(antes), ...Object.keys(depois)])].flatMap((k) =>
      depois[k] === undefined ? (antes[k] === undefined ? [] : [{ caminho: [...caminho, k] }]) : diferencas(antes[k], depois[k], [...caminho, k]),
    )
  }
  if (Array.isArray(antes) && Array.isArray(depois)) {
    const [a, d] = [chaves(antes), chaves(depois)]
    if (a && d) {
      return [
        ...a.filter((k) => !d.includes(k)).map((k) => ({ caminho: [...caminho, k] })),
        ...d.flatMap((k, i) => (a.includes(k) ? diferencas(antes[a.indexOf(k)], depois[i], [...caminho, k]) : [{ caminho: [...caminho, k], valor: depois[i] }])),
      ]
    }
    if (JSON.stringify(antes) === JSON.stringify(depois)) return []
  }
  return [{ caminho, valor: depois }]
}

/** Aplica as mudanças no JSON da ficha. O que era de um item que não existe mais é deixado de lado. */
export function aplicarMudancas(raiz: Objeto, mudancas: Mudanca[]) {
  for (const { caminho, valor } of mudancas) aplicar(raiz, caminho, valor)
}

function aplicar(raiz: Objeto, caminho: string[], valor: unknown) {
  let onde: unknown = raiz
  caminho.forEach((passo, i) => {
    const fim = i === caminho.length - 1
    if (Array.isArray(onde)) {
      const n = onde.findIndex((v) => chaveDoItem(v) === passo)
      if (!fim) onde = onde[n]
      else if (valor === undefined) n >= 0 && onde.splice(n, 1)
      else if (n >= 0) onde[n] = structuredClone(valor)
      else onde.push(structuredClone(valor))
    } else if (ehObjeto(onde)) {
      if (!fim) onde = onde[passo] ??= /^[#=]/.test(caminho[i + 1]) ? [] : {}
      else if (valor === undefined) delete onde[passo]
      else onde[passo] = structuredClone(valor)
    }
  })
}

/** Junta com o que já esperava; no mesmo ponto vale a última, na ordem em que aconteceu. */
export function juntarMudancas(antigas: Mudanca[], novas: Mudanca[]): Mudanca[] {
  const mapa = new Map<string, Mudanca>()
  for (const m of [...antigas, ...novas]) {
    const chave = JSON.stringify(m.caminho)
    mapa.delete(chave)
    mapa.set(chave, m)
  }
  return [...mapa.values()]
}
