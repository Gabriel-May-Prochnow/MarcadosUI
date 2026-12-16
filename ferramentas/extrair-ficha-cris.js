// Extrai a ficha aberta no C.R.I.S. (crisordemparanormal.com/agente/<id>) e baixa como JSON.
//
// Uso: com a conta logada e a ficha aberta, cole este código no console do navegador
// (F12 → Console) ou rode-o pela ferramenta de JavaScript do navegador. O arquivo
// cris-<id>.json vai para a pasta Downloads; depois mova-o para backup-cris/raw/.
//
// Só lê: não salva, não edita e não apaga nada no C.R.I.S.
//
// Como funciona: o site é um build de produção do Vue 3. A partir de #app._vnode,
// desce por component.subTree, children e suspense.activeBranch até o componente
// SheetHeader; a prop `character` dele é a ficha completa. Timestamps do Firestore
// viram { __timestamp: ISO } (o conversor em src/lib/cris.ts entende esse formato).
// Obs.: um POST para um receptor em localhost a partir da página falha (bloqueio de
// rede privada do navegador), por isso o arquivo é baixado via Blob.
(() => {
  function achar(vnode, nome, prof = 0) {
    if (!vnode || prof > 200) return null;
    const c = vnode.component;
    if (c) {
      if (c.type?.name === nome || c.type?.__name === nome) return c;
      const r = achar(c.subTree, nome, prof + 1);
      if (r) return r;
    }
    if (Array.isArray(vnode.children)) {
      for (const f of vnode.children) {
        const r = achar(f, nome, prof + 1);
        if (r) return r;
      }
    }
    if (vnode.suspense) {
      const r = achar(vnode.suspense.activeBranch, nome, prof + 1);
      if (r) return r;
    }
    return null;
  }

  const raiz = document.querySelector('#app')?._vnode;
  const cabecalho = raiz && achar(raiz, 'SheetHeader');
  if (!cabecalho) return 'SheetHeader não encontrado: a ficha está aberta e carregada?';

  const comoTimestamp = (v) =>
    v && typeof v === 'object' && typeof v.toDate === 'function'
      ? { __timestamp: v.toDate().toISOString() }
      : v;

  const limpar = (v) => {
    if (v && typeof v === 'object') {
      if (typeof v.toDate === 'function') return comoTimestamp(v);
      if (typeof v.seconds === 'number' && typeof v.nanoseconds === 'number' && Object.keys(v).length <= 2) {
        return { __timestamp: new Date(v.seconds * 1000 + v.nanoseconds / 1e6).toISOString() };
      }
      if (Array.isArray(v)) return v.map(limpar);
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, limpar(x)]));
    }
    return v;
  };

  const ficha = limpar(JSON.parse(JSON.stringify(cabecalho.props.character, (_k, v) => comoTimestamp(v))));
  const json = JSON.stringify(ficha);
  window.__fichaJson = json;

  const id = ficha.id || location.pathname.split('/').filter(Boolean).pop();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = `cris-${id}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();

  return {
    id,
    nome: ficha.name,
    campos: Object.keys(ficha).length,
    tamanho: json.length,
    ataques: ficha.attacks?.length,
    poderes: ficha.powers?.length,
    rituais: ficha.rituals?.length,
    itens: ficha.inventory?.length,
  };
})();
