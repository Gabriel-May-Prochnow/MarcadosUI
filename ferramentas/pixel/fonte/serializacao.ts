// Documentos do Firestore ↔ JSON. Datas do Firestore (Timestamp) viram { "__tipo": "timestamp", "iso": ... }
// para voltarem como Timestamp na restauração nos emuladores.

interface TimestampLike {
  toDate(): Date
  seconds: number
  nanoseconds: number
}

function ehTimestamp(v: unknown): v is TimestampLike {
  return !!v && typeof v === 'object' && typeof (v as TimestampLike).toDate === 'function' && typeof (v as TimestampLike).seconds === 'number'
}

export function paraJsonSimples(valor: unknown): unknown {
  if (ehTimestamp(valor)) return { __tipo: 'timestamp', iso: valor.toDate().toISOString() }
  if (Array.isArray(valor)) return valor.map(paraJsonSimples)
  if (valor instanceof Uint8Array) return { __tipo: 'bytes', base64: Buffer.from(valor).toString('base64') }
  if (valor && typeof valor === 'object') {
    const o = valor as Record<string, unknown>
    if (typeof o.path === 'string' && typeof o.id === 'string' && 'firestore' in o) return { __tipo: 'referencia', caminho: o.path }
    if (typeof o.latitude === 'number' && typeof o.longitude === 'number' && Object.keys(o).length <= 2) {
      return { __tipo: 'ponto', latitude: o.latitude, longitude: o.longitude }
    }
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, paraJsonSimples(v)]))
  }
  return valor
}

/** Caminho de volta; `criarTimestamp` vem do firebase-admin (Timestamp.fromDate). */
export function deJsonSimples(valor: unknown, criarTimestamp: (d: Date) => unknown): unknown {
  if (Array.isArray(valor)) return valor.map((v) => deJsonSimples(v, criarTimestamp))
  if (valor && typeof valor === 'object') {
    const o = valor as Record<string, unknown>
    if (o.__tipo === 'timestamp' && typeof o.iso === 'string') return criarTimestamp(new Date(o.iso))
    if (o.__tipo === 'bytes' && typeof o.base64 === 'string') return Buffer.from(o.base64, 'base64')
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deJsonSimples(v, criarTimestamp)]))
  }
  return valor
}
