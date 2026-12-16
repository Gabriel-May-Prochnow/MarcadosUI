# CLAUDE.md

Este arquivo orienta o Claude Code ao trabalhar neste repositório.

## Visão geral

Site próprio de ficha de agente para o RPG Ordem Paranormal. SPA estática em **Vite + Svelte 5 (runas) + TypeScript**, sem backend: as fichas ficam no IndexedDB do navegador. A referência funcional é o `Contexto.md` (estudo da ficha do site C.R.I.S.). **Nunca copiar logo, imagens, textos ou código daquele site**; ícones e o pentágono são SVGs próprios, e textos descritivos dos livros (rituais, habilidades) não entram no projeto.

Código, comentários, textos da interface e mensagens de commit em **português (pt-BR)**. As chaves do JSON do agente são em inglês (formato público de importação/exportação); não renomeie sem migração.

## Comandos

```powershell
npm run dev      # http://localhost:5173
npm test         # Vitest (src/lib/*.test.ts)
npm run check    # svelte-check + tsc
npm run build
```

## Estrutura

- `src/lib/regras.ts`: tabelas fixas (perícias, classes, patentes, NEX, tipos de dano...). Só dados.
- `src/lib/esquema.ts`: esquema Zod do agente = formato salvo e formato de import/export. Campo ausente → padrão (`.default` / `.prefault({})`); tipo errado → erro. Mensagens em pt-BR (`z.locales.ptBR`).
- `src/lib/calculos.ts`: funções puras com todos os valores derivados (`calcular(agente)`). **Valores derivados nunca são salvos**; quando o jogador força um número, grava-se um `*Override` (null = usar o calculado).
- `src/lib/dados.ts`: motor de dados (expressões `XdY+Z`, teste com pool de d20, ataque com crítico). Aleatório injetável para testes.
- `src/lib/importacao.ts`: leitura/validação de JSON, cópia, exportação e download.
- `src/lib/armazenamento.ts`: IndexedDB (`idb`): stores `agentes` e `rolagens` (log limitado a 300).
- `src/lib/estado.svelte.ts`: estado global com runas: rota por hash (`#/`, `#/agente/:id`), `ficha` (agente aberto + `calc` derivado), avisos (toasts) e log.
- `src/lib/rolagens.ts`: ações de rolar a partir da ficha aberta (registram aviso + log).
- `src/paginas/`: `ListaAgentes` (lista, novo, importar/exportar, duplicar, apagar) e `Ficha` (layout + salvamento automático com debounce de 400 ms).
- `src/ficha/`: seções da ficha e as cinco abas.
- `src/componentes/`: genéricos (Modal, Card recolhível, Icone, CampoNumero, CampoImagem, Avisos, LogRolagens).
- `src/lib/catalogo/`: catálogo de rituais, itens e poderes (só dados de regra + livro/página, **nunca** texto dos livros) e conversão para o esquema (`ritualDoCatalogo` etc.). Material homebrew fica em arquivo próprio com fonte `homebrew` (`oficial: false` em `LIVROS`). A janela é `src/componentes/Catalogo.svelte`.
- `src/lib/cris.ts`: conversor de fichas do C.R.I.S. (ver seção abaixo). `src/lib/imagens.ts`: reduz imagens (canvas → WebP/JPEG).
- `ferramentas/`: `extrair-ficha-cris.js` (roda no navegador, na página do C.R.I.S.) e `processar-backup.mjs` (Node, embute as imagens).
- `backup-cris/` (fora do git): `raw/` fichas originais, `imagens/` imagens baixadas, `fichas/` fichas prontas para importar.

## Convenções

- Componentes da ficha leem e alteram `ficha.agente` direto (estado de módulo), em vez de receber o agente por props.
- Inputs numéricos ligados ao agente usam `CampoNumero` (ou `valueAsNumber` com checagem), para nunca gravar `NaN`/`null` onde o esquema espera número.
- Formulários de criação/edição trabalham num rascunho (`structuredClone($state.snapshot(...))`) e só gravam ao salvar.
- Listas (ataques, habilidades, rituais, itens) são exibidas em ordem alfabética do nome, com filtro sem acentos (`contemTexto`).
- Estilos usam os tokens de `src/app.css` (`--space-*`, `--raio*`, cores). Tema escuro com destaque verde-azulado (`--destaque`), propositalmente diferente do roxo do C.R.I.S.
- Ao mudar o formato do agente: atualizar o esquema com valor padrão (fichas antigas são normalizadas ao carregar), os testes e o `exemplos/agente-exemplo.json`.

## Contexto do projeto

- O grupo tem 11 pessoas (10 jogadores + 1 mestre) e usava o C.R.I.S., que anunciou o fechamento em dezembro de 2026 **sem exportação de dados**. Objetivo: (1) salvar todas as fichas do grupo antes do fechamento; (2) ter um site próprio com as mesmas funções, incluindo **Escudo do Mestre** e **log de rolagens compartilhado** da campanha.
- Plano por sessões e situação de cada etapa: ver `PLANO.md`.
- Hoje o site é só local (IndexedDB, por navegador). Cada pessoa precisa importar os JSON no próprio navegador até existir a versão online.

## Regras com o C.R.I.S.

- **Só leitura**: nunca salvar, editar, apagar ou criar nada lá. O Claude não digita senha: o usuário faz login.
- Não copiar logo, imagens, código, a base de Ameaças nem textos dos livros. As descrições longas das perícias (texto do livro) são descartadas na conversão. Não usar o roxo `#A347FF`.
- `backup-cris/` tem dados pessoais do grupo e está no `.gitignore`. Nunca commitar.

## Backup das fichas do C.R.I.S.

1. Usuário logado, ficha aberta em `crisordemparanormal.com/agente/<id>`. A conta de um jogador consegue abrir fichas de outros jogadores pelo link; a conta do mestre só é necessária para fichas privadas e dados da campanha/log.
2. Rodar `ferramentas/extrair-ficha-cris.js` no console da página (ou pela ferramenta de JavaScript do navegador). Ele acha o componente Vue `SheetHeader` a partir de `#app._vnode`, pega `props.character` e baixa `cris-<id>.json` em **Downloads** (POST para localhost não funciona: bloqueio de rede privada).
3. Mover o arquivo para `backup-cris/raw/`.
4. `node ferramentas/processar-backup.mjs`: baixa as imagens `firebasestorage.googleapis.com` para `backup-cris/imagens/` (pula as já baixadas) e grava `backup-cris/fichas/<arquivo>.json` com as imagens embutidas como data URL. **É este arquivo que se importa no site** (as URLs do Firebase vão morrer com o C.R.I.S.).
5. `npm test`: a suíte "backup real" em `src/lib/cris.test.ts` converte todo `backup-cris/raw/*.json` (via `import.meta.glob`, só roda se houver arquivos) e confere PV/SAN/PE máximos e as contagens.

Fichas já salvas: Roberto Córdova (`Xm9yuRMo1fclnO7fszIy`, jogador May) e Obá Occean (`f0FxhyO4gOkPdnK1Le4G`, jogador André Fontes).

## Conversor C.R.I.S. → agente (`src/lib/cris.ts`)

- `lerJson` (`importacao.ts`) detecta o formato com `pareceFichaCris` (attributes com `dex`/`con` e `skills` em array), chama `converterFichaCris` e devolve avisos por agente (mostrados na tela de importação).
- Atributos: `dex/str/int/pre/con` → `AGI/FOR/INT/PRE/VIG`. Perícias por nome (sem acento). Ataques: `skillUsed`, `aditionalDamage` (com o erro de grafia deles) → `additionalDamage`, `criticalRange/Mult`; `extraDamage "0"` vira vazio. Poderes → habilidades (`pictureURL` → `image`). Rituais: `save` → resistência, formas de `normalDice/discenteDice/verdadeiroDice`, custo extra lido da descrição ("Discente (+3 PE)"). Inventário: `tag` → grupo, categoria, espaço, modificações/maldições, munição. Descrição: `anotation` → notas, `physical` → aparência, `personal` → personalidade. HTML vira texto (`htmlParaTexto`).
- Automações conhecidas (`AUTOMACOES`): Sangue de Ferro (+2 PV/NEX), Casca Grossa (+1 PV/NEX). Desconhecidas geram aviso.
- **Os números salvos no C.R.I.S. vencem**: depois de converter, onde o valor deles difere do nosso cálculo, grava-se o `*Override` (PV/SAN/PE máx., PE/turno, DT de rituais, bloqueio, esquiva, carga, PD).
- Campos sem equivalente vão para `extras` (resistências, imunidades, vulnerabilidades, skin de dados, iniciativa, marcas de PD...). A origem fica em `source` (`system: 'cris'`, id, dono, campanha, data).
- Campos adicionados por causa do C.R.I.S.: danos adicionais (somam, não multiplicam no crítico), imagens em habilidades/itens (`CampoImagem`, reduzidas por `src/lib/imagens.ts`), modificações/maldições de itens, munição, PD/Determinação (regra opcional), Morrendo/Enlouquecendo com 3 marcas, bloqueio/esquiva editáveis, compartilhamento.
