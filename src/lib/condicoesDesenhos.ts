// O desenho de cada condição, em traço (24×24), para reconhecer num token pequeno. Desenhos nossos.

import type { ChaveCondicao } from './colinha'

const ROSTO = 'M12 3a9 9 0 1 0 .01 0z'
const ESCUDO = 'M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z'
const OLHO = 'M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z'
const RISCO = 'M4 20.5 20 3.5'
const PILHA = 'M3 7.5h15v9H3z M21.5 11v2'

export const DESENHOS: Record<ChaveCondicao, string> = {
  abalado: 'M12 4v10 M12 18.7v.3 M5.5 7v8 M18.5 7v8',
  agarrado: 'M7.5 12V6.5 M11 11V4 M14.5 11V4.5 M18 12V7.5 M7.5 12c-3-2-5 .5-3 3l3.5 5h7c2.5-2 3-5 3-8',
  alquebrado: 'M10 3 4 13h5l-2 8 8-11h-5z M18.5 3.5v6 M15.5 6.5h6',
  apaixonado: 'M12 20C5 15 3 11.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 11.5 19 15 12 20z',
  apavorado: `${ROSTO} M8.5 8.8v1 M15.5 8.8v1 M12 13a2 2.6 0 1 0 .01 0z`,
  asfixiado: `M4 8h8.5A2.5 2.5 0 1 0 10 5.5 M4 12.5h13a2.5 2.5 0 1 1-2.5 2.5 ${RISCO}`,
  atordoado: 'M12 3l2.4 6 6.3.4-4.9 4 1.6 6.3-5.4-3.5-5.4 3.5 1.6-6.3-4.9-4L9.6 9z',
  caido: 'M5.5 10.5a2.2 2.2 0 1 0 .01 0z M10 14h10.5 M14 14l4-5 M3 20h18',
  cego: `${OLHO} ${RISCO}`,
  confuso: 'M7.5 8.5a4.5 4.5 0 1 1 6.3 4.1c-1.2.6-1.8 1.3-1.8 2.6 M12 19.7v.3',
  debilitado: 'M5.5 5l6.5 6 6.5-6 M5.5 13l6.5 6 6.5-6',
  desprevenido: `${ESCUDO} M13 4l-3 6 4 3-3 7`,
  doente: 'M12 7.5a4.5 4.5 0 1 0 .01 0z M12 2.5v5 M12 16.5v5 M2.5 12h5 M16.5 12h5 M5.3 5.3l3.5 3.5 M15.2 15.2l3.5 3.5 M18.7 5.3l-3.5 3.5 M8.8 15.2l-3.5 3.5',
  'em-chamas': 'M12.5 2.5c.5 4.5 6 6.5 6 12a6.5 6.5 0 0 1-13 0c0-2.8 1.5-4.5 2.8-6 .4 1.7 1.2 2.7 2.4 2.7 1.3-2.7.3-5.5 1.8-8.7z',
  enjoado: `${ROSTO} M8.5 9v.6 M15.5 9v.6 M7 15.5c1.7-2 3.3 1 5 0s3.3-2 5 0`,
  enlouquecendo: 'M12 12.5a1.7 1.7 0 0 1 3.2-.8 4.2 4.2 0 0 1-7.7 2.3A6.5 6.5 0 0 1 18 7.8 9 9 0 0 1 12 21',
  enredado: 'M4 4l16 16 M20 4 4 20 M12 4l8 8-8 8-8-8z',
  envenenado: 'M8.5 3h7 M10 3v5.5L4.8 17a2.6 2.6 0 0 0 2.2 4h10a2.6 2.6 0 0 0 2.2-4L14 8.5V3 M7.5 14.5h9',
  esmorecido: `${ROSTO} M7.5 9h2.5 M14 9h2.5 M8 17c1.7-2.7 6.3-2.7 8 0 M7.8 12v2`,
  exausto: PILHA,
  fascinado: `${OLHO} M12 9.5a2.5 2.5 0 1 0 .01 0z M12 1.8v1.4 M5 3.3l.9 1.3 M19 3.3l-.9 1.3`,
  fatigado: `${PILHA} M7 11v2`,
  fraco: 'M12 4v15 M5.5 12.5l6.5 6.5 6.5-6.5',
  frustrado: `${ROSTO} M7.5 8l3 1.7 M16.5 8l-3 1.7 M8.5 16h7`,
  imovel: 'M12 7.5V21 M12 3a2.2 2.2 0 1 0 .01 0z M8 11.5h8 M4 14c.5 4.5 4 7 8 7s7.5-2.5 8-7',
  inconsciente: 'M4 5h8l-8 9h8 M14.5 12.5h6l-6 7h6',
  indefeso: `${ESCUDO} M9 9l6 6 M15 9l-6 6`,
  lento: 'M6 3h12 M6 21h12 M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9 M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9',
  machucado: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z',
  morrendo: 'M12 3a8 8 0 0 0-5 14.2V20.5h10v-3.3A8 8 0 0 0 12 3z M9 11v1.5 M15 11v1.5 M12 17.5v3',
  ofuscado: 'M12 8a4 4 0 1 0 .01 0z M12 2v2.5 M12 19.5V22 M2 12h2.5 M19.5 12H22 M5 5l1.7 1.7 M17.3 17.3 19 19 M19 5l-1.7 1.7 M6.7 17.3 5 19',
  paralisado: 'M5 11h14v9.5H5z M8 11V8a4 4 0 0 1 8 0v3',
  pasmo: 'M3.5 4.5h17V16H11l-5 4.5V16H3.5z M8 10.2v.1 M12 10.2v.1 M16 10.2v.1',
  perturbado: 'M2.5 12h3.5l2.5-7 4.5 14 3-10 1.8 3h3.7',
  petrificado: 'M4 18.5 6 9l6-5 7 4 2 10.5z M6 9l6 3.5L19 8 M12 12.5v6',
  sangrando: 'M9 3c3.3 4.5 4.8 6.8 4.8 9.2a4.8 4.8 0 0 1-9.6 0C4.2 9.8 5.7 7.5 9 3z M18 12.5c1.7 2.3 2.5 3.5 2.5 4.8a2.5 2.5 0 0 1-5 0c0-1.3.8-2.5 2.5-4.8z',
  surdo: `M6.5 10.5a5.5 5.5 0 0 1 11 0c0 4-4.2 4.5-4.2 7.8a2.7 2.7 0 0 1-5.3.7 ${RISCO}`,
  surpreendido: 'M12 2 22 12 12 22 2 12z M12 7.5v5.5 M12 16.3v.2',
  tremulo: 'M3 7c1.5-2.5 3-2.5 4.5 0s3 2.5 4.5 0 3-2.5 4.5 0 3 2.5 4.5 0 M8 12v5a4 4 0 0 0 8 0v-5 M4.5 13v5 M19.5 13v5',
  vulneravel: `${ESCUDO} M8.5 12h7`,
}
