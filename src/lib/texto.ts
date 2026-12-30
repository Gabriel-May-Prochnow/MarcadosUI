// Funções de texto sem nenhuma dependência: usadas por módulos que se importam entre si.

/** Minúsculas e sem acentos, para comparar e buscar. */
export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
