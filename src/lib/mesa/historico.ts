// Desfazer e refazer: guarda como a cena estava antes de cada mudança. Puro, testado no Vitest.

const LIMITE = 50
/** Mudanças seguidas com a mesma chave (digitar, puxar uma alça) contam como uma só. */
const JUNTAR = 1000

export class Historico<T> {
  private passado: T[] = []
  private futuro: T[] = []
  private chave: string | undefined
  private quando = 0

  get podeDesfazer() {
    return this.passado.length > 0
  }
  get podeRefazer() {
    return this.futuro.length > 0
  }

  /** Chamar antes de mudar. `foto` só é tirada quando a mudança abre um passo novo. */
  registrar(foto: () => T, chave?: string, agora = Date.now()) {
    const continua = chave !== undefined && chave === this.chave && agora - this.quando < JUNTAR
    this.chave = chave
    this.quando = agora
    if (continua) return
    this.passado = [...this.passado.slice(1 - LIMITE), foto()]
    this.futuro = []
  }

  desfazer(atual: T): T | undefined {
    return this.trocar(this.passado, this.futuro, atual)
  }

  refazer(atual: T): T | undefined {
    return this.trocar(this.futuro, this.passado, atual)
  }

  private trocar(de: T[], para: T[], atual: T): T | undefined {
    const estado = de.pop()
    if (estado === undefined) return undefined
    para.push(atual)
    this.chave = undefined
    return estado
  }

  limpar() {
    this.passado = []
    this.futuro = []
    this.chave = undefined
  }
}
