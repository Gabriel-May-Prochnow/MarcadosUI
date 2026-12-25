<script lang="ts">
  // O recado de quando a internet cai. O texto é do dono do site: não mudar.
  let { pequena = false }: { pequena?: boolean } = $props()
</script>

<div class="frase" class:pequena>
  <span class="coco" aria-hidden="true">💩</span>
  <strong>C.R.A.P : parece que a sua internet é horrível, melhore.</strong>
</div>

<style>
  .frase {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    text-align: center;
  }
  .coco {
    font-size: 72px;
    line-height: 1.1;
  }
  .pequena .coco {
    font-size: 48px;
  }
</style>
