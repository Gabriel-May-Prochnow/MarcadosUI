// Este aparelho está com internet? O navegador só avisa quando a rede some; com o Wi-Fi ligado e a
// internet morta ele não percebe, então a mesa também pergunta de vez em quando ao próprio site.

const PERGUNTA = 5000
const INTERVALO = 15_000
/** Sem internet, pergunta mais vezes, para voltar logo. */
const INTERVALO_FORA = 5000

export const internet = $state({
  /** Sem internet agora. */
  fora: false,
})

type Ouvinte = (fora: boolean) => void
const ouvintes = new Set<Ouvinte>()

/** Avisa quando a internet cai e quando volta. Devolve como parar. */
export function aoMudarInternet(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte)
  return () => ouvintes.delete(ouvinte)
}

function mudar(fora: boolean) {
  if (internet.fora === fora) return
  internet.fora = fora
  for (const o of [...ouvintes]) o(fora)
}

async function responde(): Promise<boolean> {
  if (!navigator.onLine) return false
  try {
    // O endereço muda a cada vez e nada fica guardado: a resposta só pode vir da internet.
    await fetch(`/favicon.svg?internet=${Date.now()}`, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(PERGUNTA) })
    return true
  } catch {
    return false
  }
}

let conferindo: Promise<void> | null = null

/** Pergunta agora. Uma falha só pode ser acaso: a segunda decide. */
export function conferirInternet(): Promise<void> {
  conferindo ??= (async () => {
    const tem = (await responde()) || (navigator.onLine && !internet.fora && (await responde()))
    mudar(!tem)
  })().finally(() => (conferindo = null))
  return conferindo
}

addEventListener('offline', () => mudar(true))
addEventListener('online', () => void conferirInternet())
if (!navigator.onLine) internet.fora = true

let vigias = 0
let proxima: ReturnType<typeof setTimeout> | undefined

function agendar() {
  clearTimeout(proxima)
  proxima = setTimeout(() => void conferirInternet().then(() => vigias && agendar()), internet.fora ? INTERVALO_FORA : INTERVALO)
}
aoMudarInternet(() => vigias && agendar())

/** Fica de olho na internet enquanto a página precisar. Devolve como parar. */
export function vigiarInternet(): () => void {
  if (!vigias++) agendar()
  return () => {
    if (!--vigias) clearTimeout(proxima)
  }
}

export class ErroSemInternet extends Error {
  code = 'unavailable'
  constructor() {
    super('Sem conexão com a internet.')
    this.name = 'ErroSemInternet'
  }
}

export const ehFaltaDeInternet = (e: unknown) =>
  internet.fora || ['unavailable', 'auth/network-request-failed'].includes((e as { code?: string } | null)?.code ?? '')

/** Espera a resposta da conta, mas desiste assim que se sabe que não há internet (sozinho, o banco esperaria muito mais). */
export async function comInternet<T>(fazer: () => Promise<T>): Promise<T> {
  if (internet.fora) throw new ErroSemInternet()
  let parar = () => {}
  let demora: ReturnType<typeof setTimeout> | undefined
  const caiu = new Promise<never>((_, falhar) => {
    parar = aoMudarInternet((fora) => fora && falhar(new ErroSemInternet()))
    demora = setTimeout(() => void conferirInternet(), 3000)
  })
  try {
    return await Promise.race([fazer(), caiu])
  } finally {
    parar()
    clearTimeout(demora)
  }
}
