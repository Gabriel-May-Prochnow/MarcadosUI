// Campanha em uso: enquanto uma ficha de campanha ou a página da campanha estão abertas, o log de
// rolagens passa a ser o da campanha (ao vivo, para todos) em vez do log deste aparelho.

import { untrack } from 'svelte'
import type { Rolagem } from './armazenamento'
import { juntarLog, type Campanha } from './campanhaMapeamento'
import { quemSou, recarregarCampanhas } from './conta.svelte'
import { avisar, log, usarDestinoLog } from './estado.svelte'
import { mensagemAmigavel } from './mensagens'

export const campanhaAtiva = $state({
  campanha: null as Campanha | null,
  souMestre: false,
  /** O mestre marcou "rolagem secreta": as próximas rolagens dele só ele vê. */
  secreta: false,
})

let dono = 0
let parar: (() => void) | null = null

function pararAtual() {
  parar?.()
  parar = null
  usarDestinoLog(null)
  log.campanha = null
  campanhaAtiva.campanha = null
  campanhaAtiva.souMestre = false
  campanhaAtiva.secreta = false
}

/**
 * Passa a usar o log da campanha. Devolve a função que volta ao log deste aparelho (não faz nada se
 * outra página já ativou uma campanha depois).
 */
export async function ativarCampanha(c: Campanha): Promise<() => void> {
  return untrack(() => ativar(c))
}

async function ativar(c: Campanha): Promise<() => void> {
  const meu = ++dono
  const desativar = () => {
    if (meu === dono) pararAtual()
  }
  // A mesma campanha já está em uso (ex.: do Escudo para a ficha de um jogador): só troca o dono.
  if (campanhaAtiva.campanha?.id === c.id && parar) return desativar
  pararAtual()

  const { servicos } = await import('./firebase')
  const { observarLog, registrarNoLog } = await import('./campanhas')
  if (meu !== dono) return desativar
  const db = servicos().db
  const eu = quemSou()
  const souMestre = c.gmUid === eu.uid

  campanhaAtiva.campanha = c
  campanhaAtiva.souMestre = souMestre
  campanhaAtiva.secreta = false
  log.campanha = { titulo: c.name, rolagens: [], carregando: true, mestre: souMestre }

  let publicas: Rolagem[] = []
  let secretas: Rolagem[] = []
  const atualizar = () => {
    if (!log.campanha) return
    log.campanha.rolagens = juntarLog(publicas, secretas)
    log.campanha.carregando = false
  }
  const falhou = (e: unknown) => {
    console.error('Falha ao acompanhar o log da campanha', e)
    avisar({ tipo: 'erro', titulo: 'Não foi possível ler as rolagens da campanha', texto: mensagemAmigavel(e) })
    // Pode ser que a pessoa tenha saído da campanha ou que ela tenha sido apagada: relê a lista.
    if ((e as { code?: string }).code === 'permission-denied') recarregarCampanhas()
  }

  const paradas = [
    observarLog(
      db,
      c.id,
      false,
      souMestre,
      ({ rolagens, novas }) => {
        publicas = rolagens
        // Rolagens de outras pessoas aparecem como aviso (as próprias já apareceram ao rolar).
        for (const r of novas) {
          if (r.uid !== eu.uid) avisar({ tipo: 'rolagem', titulo: `${r.characterName}: ${r.label}`, rolagem: r })
        }
        atualizar()
      },
      falhou,
    ),
  ]
  if (souMestre) {
    paradas.push(
      observarLog(
        db,
        c.id,
        true,
        true,
        ({ rolagens }) => {
          secretas = rolagens
          atualizar()
        },
        falhou,
      ),
    )
  }

  usarDestinoLog({
    nomeSemFicha: souMestre ? 'Mestre' : eu.nome,
    registrar: (r) => registrarNoLog(db, c.id, r, eu, souMestre && campanhaAtiva.secreta),
  })
  parar = () => paradas.forEach((p) => p())
  return desativar
}

/** Apaga o log da campanha em uso para todos (só o mestre). */
export async function limparLogDaCampanha() {
  const c = campanhaAtiva.campanha
  if (!c || !campanhaAtiva.souMestre) return
  const { servicos } = await import('./firebase')
  const { limparLog } = await import('./campanhas')
  await limparLog(servicos().db, c.id)
}
