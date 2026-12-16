<script lang="ts">
  // Input numérico que nunca grava NaN/null no estado (a não ser que `nulo` permita campo vazio).
  import type { HTMLInputAttributes } from 'svelte/elements'

  let {
    valor = $bindable(),
    inteiro = true,
    nulo = false,
    min,
    max,
    ...resto
  }: {
    valor: number | null
    inteiro?: boolean
    nulo?: boolean
    min?: number
    max?: number
  } & Omit<HTMLInputAttributes, 'value' | 'min' | 'max' | 'type'> = $props()

  function atualizar(e: Event & { currentTarget: HTMLInputElement }) {
    const bruto = e.currentTarget.value
    if (bruto.trim() === '') {
      if (nulo) valor = null
      return
    }
    let v = e.currentTarget.valueAsNumber
    if (!Number.isFinite(v)) return
    if (inteiro) v = Math.trunc(v)
    if (min !== undefined) v = Math.max(min, v)
    if (max !== undefined) v = Math.min(max, v)
    valor = v
  }
</script>

<input type="number" value={valor ?? ''} {min} {max} oninput={atualizar} {...resto} />
