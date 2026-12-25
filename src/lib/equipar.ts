// Ataque gerado por uma arma do inventário ao ser equipada.

import { bonusDeAtaque } from './catalogo'
import { novoAtaque, type Ataque, type Item } from './esquema'

/** Ataque da arma equipada. Bônus e danos das modificações do catálogo e o dano extra da própria
 *  arma (armas amaldiçoadas) vêm do item; danos adicionais criados à mão no ataque são mantidos. */
export function ataqueDaArma(item: Item, base: Ataque = novoAtaque()): Ataque {
  const w = item.weapon!
  const bonus = bonusDeAtaque(item.mods)
  return {
    ...base,
    attackBonus: bonus.attackBonus + w.attackBonus,
    attackDice: w.attackDice,
    damageTable: [...w.damageTable],
    extraDamage: bonus.extraDamage,
    additionalDamage: [
      ...base.additionalDamage.filter((d) => !d.id.startsWith('mod-') && !d.id.startsWith('arma-')),
      ...w.additionalDamage.map((d) => ({ ...d, id: d.id.startsWith('arma-') ? d.id : `arma-${d.id}` })),
      ...bonus.additionalDamage,
    ],
    name: item.name,
    skill: w.skill,
    damage: w.damage,
    damageAttr: w.damageAttr,
    damageType: w.damageType,
    critMargin: w.critMargin,
    critMult: w.critMult,
    range: w.range,
    itemId: item.id,
  }
}
