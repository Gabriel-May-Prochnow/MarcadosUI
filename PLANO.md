# Plano do projeto

Cada etapa é uma sessão separada do Claude Code aberta nesta pasta (o `CLAUDE.md` carrega sozinho). Ao terminar uma etapa, atualize a situação aqui.

## Etapa 0: base do projeto (feita em 16/12/2026)

- Site local completo: ficha, rolagens, log, importação/exportação JSON, conversor do C.R.I.S.
- Fichas salvas: Roberto Córdova e Obá Occean (`backup-cris/`).
- Script de extração em `ferramentas/extrair-ficha-cris.js`; processo documentado no `CLAUDE.md`.
- Repositório: https://github.com/Gabriel-May-Prochnow/MarcadosUI (público; `backup-cris/` fica fora).

## Etapa 1: backup das fichas restantes (URGENTE, antes do C.R.I.S. fechar)

- O usuário abre o C.R.I.S. logado e passa os links das outras fichas do grupo (11 pessoas).
- Para cada uma: extrair → `backup-cris/raw/` → `node ferramentas/processar-backup.mjs` → `npm test`.
- Ver também o que der para salvar da campanha: dados do Escudo do Mestre e estrutura do log compartilhado (provavelmente exige a conta do mestre). Guardar o JSON bruto mesmo que o site ainda não use.
- Um modelo mais barato serve: o trabalho é mecânico.

## Etapa 2: ajustes após revisão (feita em 16/12/2026)

- O usuário importou `backup-cris/fichas/*.json` no próprio navegador (`npm run dev`, `localhost:5173`) e comparou com o C.R.I.S.: nenhuma diferença nas funções padrão das fichas de Roberto Córdova e Obá Occean.
- Fichas novas da etapa 1 que falharem na conversão: ver `backup-cris/problemas.md`.

## Etapa 2b: catálogo de poderes, itens e rituais (feita em 16/12/2026)

- Hoje cada habilidade, item e ritual é digitado na mão. Falta um catálogo para escolher e adicionar à ficha (livro básico e suplemento; o usuário tem os PDFs).
- **Direitos autorais**: o repositório é público e o site vai ser publicado. O catálogo leva só dados de regra (nome, círculo, elemento, execução, alcance, alvo, duração, resistência, custo, dano, categoria, espaço, pré-requisitos) e uma referência ao livro/página. **Não copiar as descrições dos livros** nem a base do C.R.I.S.; o texto descritivo fica com quem joga (campo editável na ficha).
- Feito: `src/lib/catalogo/` com 98 rituais, 181 itens e ~300 poderes do livro de regras v1.3 e do Sobrevivendo ao Horror, mais as classes Arcano e Holista do Homebrews 1.1 (marcado como **não oficial**, desligado por padrão na janela). Botão "Adicionar do catálogo" nas abas Habilidades, Rituais e Inventário: escolha de livros, abas, chips de filtro e busca sem acentos; a entrada abre no formulário de criação já preenchida, com a referência (livro e página) e a descrição em branco.
- Os custos em PE dos poderes foram extraídos do texto do PDF de forma heurística: conferir na mesa e corrigir no catálogo quando aparecer erro.
- Busca do catálogo procura em todas as abas, com etiqueta da aba de origem (na `main`).
- Classes Arcano e Holista (Homebrews 1.1) aceitas na ficha, com PV/PE/SAN próprios em `regras.ts` (`NOMES_CLASSES_HOMEBREW`), num grupo "Homebrew (não oficial)" do seletor de classe para cálculo (na `main`).
- Modificações e maldições: `src/lib/catalogo/modificacoes.ts` (26 modificações de armas, munições, proteções e acessórios; 35 maldições). No formulário de item, botão "Do catálogo" (filtrado pelo tipo do item) que inclui a entrada e ajusta categoria, espaço, Defesa e crítico; ao remover, desfaz. Barra entradas iguais, incompatíveis e maldições de elementos opressores (`ELEMENTO_OPRESSOR` em `regras.ts`). Bônus fixos de ataque e dano (Certeira, Cruel, Lancinante, Erosiva...) entram no ataque da arma equipada; efeitos que custam PE ou dependem de condição não. Conferir na mesa: a categoria da Lente de Revelação (SaH) foi suposta +I.

## Etapa 3: base da versão online

- Escolher backend (ex.: Firebase/Supabase), login (Google), fichas na nuvem, regras de acesso (dono edita; mestre edita se `sharing.gmCanEdit`; privado).
- Migrar do IndexedDB mantendo a importação/exportação JSON.

## Etapa 4: campanha

- Campanha com mestre e jogadores, log de rolagens em tempo real, Escudo do Mestre (visão das fichas do grupo).

## Etapa 5: publicação

- Deploy (hospedagem estática + backend), importar as 11 fichas, passar o link ao grupo.
