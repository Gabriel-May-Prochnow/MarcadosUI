// Formas de revelar e cobrir a névoa.
export const FORMAS_NEVOA = { retangulo: 'Retângulo', circulo: 'Círculo', poligono: 'Polígono', pincel: 'Pincel' } as const
export type FormaNevoa = keyof typeof FORMAS_NEVOA
