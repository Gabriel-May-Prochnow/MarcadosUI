// Poderes que atingem alguém com teste de resistência: os de quem foi sacrifício no Hexatombe (Arquivos Secretos 3,
// p. 110 e 111). Só números e resumos nossos, na linguagem de `especiais.ts`, com DT no lugar do número. Puro, testado.
// O botão fica em `acoesDeHabilidade.ts`; na mesa, `rituaisDaFicha` acha o poder pelo nome da rolagem.

import { calcular } from './calculos'
import type { Agente } from './esquema'
import type { ItemNoAlvo } from './itensNaMesa'

type PoderNoAlvo = Omit<ItemNoAlvo, 'nome' | 'dt'> & { dt: 'PRE' | null }

export const PODERES_NO_ALVO: Record<string, PoderNoAlvo> = {
  'Causar culpa': { dt: 'PRE', alcance: 'curto', partes: 'fica indefeso cena; von DT anula; turno', lembrete: 'Novo teste no começo de cada vez dele.' },
  'Arrogância diabólica': { dt: 'PRE', alcance: 'medio', partes: 'von DT anula', lembrete: 'Quem falha faz algo muito imprudente no próximo turno. Quem passa sofre 2d6 de dano mental.' },
  'Arrogância: resistiu': { dt: null, alcance: 'medio', partes: '2d6 Mental', lembrete: 'Nada reduz esse dano.' },
  'Obsessão: encarou': { dt: 'PRE', alcance: 'curto', partes: 'von DT anula', lembrete: 'Quem falha passa a rodada obcecado: gasta as ações indo até a obsessão, ou se ataca.' },
  'Obsessão: desviou': { dt: null, alcance: 'curto', partes: 'fica desprevenido 1' },
  'Ódio suprimido: golpe': { dt: 'PRE', alcance: 'curto', partes: 'fica caido; fort DT anula', lembrete: 'Quem falha sofre também o dano do seu ataque corpo a corpo: role à parte.' },
  'Ódio suprimido: disparo': { dt: 'PRE', alcance: 'curto', partes: 'ref DT anula', lembrete: 'Quem falha sofre o dano do seu ataque à distância, ou 1d4 de impacto sem ele: role à parte.' },
  'Estimular hedonismo': { dt: 'PRE', alcance: 'curto', partes: 'fica indefeso 1; von DT anula' },
}

/** 10, mais o limite de PE por turno, mais a Presença, mais 5. */
export const dtDoPoder = (agente: Agente) => 15 + (agente.peLimitOverride ?? (agente.nex >= 99 ? 20 : Math.max(1, Math.floor(agente.nex / 5)))) + calcular(agente).atributos.PRE
