# CLAUDE.md

Este arquivo orienta o Claude Code ao trabalhar neste repositório.

## Visão geral

Nome do site na interface: **CRAP Ordem Paranormal** (`src/lib/marca.ts` + `<title>` do `index.html`; o endereço continua `marcadosui.web.app`).

Site próprio de ficha de agente para o RPG Ordem Paranormal. SPA estática em **Vite + Svelte 5 (runas) + TypeScript**. As fichas ficam no IndexedDB do navegador (modo local, sem login) ou no **Firebase** (modo nuvem: login com Google + Firestore), sem servidor próprio. A referência funcional é o `Contexto.md` (estudo da ficha do site C.R.I.S.). **Nunca copiar logo, imagens, textos ou código daquele site**; ícones e o pentágono são SVGs próprios, e textos descritivos dos livros (rituais, habilidades) não entram no projeto.

Código, comentários, textos da interface e mensagens de commit em **português (pt-BR)**. As chaves do JSON do agente são em inglês (formato público de importação/exportação); não renomeie sem migração.

## Comandos

```powershell
npm run dev      # http://localhost:5173
npm test         # Vitest (src/lib/*.test.ts)
npm run test:regras  # firestore.rules no emulador (firebase-tools 13, roda com Java 17; o emulador às vezes fica vivo no Windows: feche o java na porta 8080)
npx firebase deploy --only firestore:rules   # publica as regras (precisa de `npx firebase login` feito pelo usuário)
npm run entregar -- <arquivo.json> <email> [--confirmar] [--substituir]   # põe/atualiza ficha na conta do jogador (ver ferramentas/entregar/LEIA-ME.md)
npm run descricoes:extrair -- <livro.txt> <chave>   # descrições do catálogo a partir do TXT do livro (ver ferramentas/descricoes/LEIA-ME.md)
npm run descricoes:enviar -- <chave> [--confirmar]   # manda descricoes-livros/<chave>.json para descricoes/<chave> na conta
npm run auditar   # só leitura: regras publicadas = firestore.rules? e quem vê cada ficha na conta
npm run build; npx firebase deploy --only hosting   # publica o site em https://marcadosui.web.app (build com o .env.local na pasta; confirmar com o usuário)
npm run check    # svelte-check + tsc (inclui ferramentas/pixel)
npm run test:backup  # backup do Pixel: ida e volta nos emuladores (gera antes o pixel:build)
npm run build
npm run emuladores   # emuladores do Firestore e do login (projeto demo-marcadosui, Java 17)
npm run dev:emulador # site usando os emuladores (nada vai para o projeto real); login de teste pelo console:
                     # signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({sub, email, email_verified: true, name})))
                     # e-mails de teste entram em permitidos com PATCH no REST do emulador ("Authorization: Bearer owner")
```

## Estrutura

- `src/lib/regras.ts`: tabelas fixas (perícias, classes, patentes, NEX, tipos de dano...). Só dados.
- `src/lib/esquema.ts`: esquema Zod do agente = formato salvo e formato de import/export. Campo ausente → padrão (`.default` / `.prefault({})`); tipo errado → erro. Mensagens em pt-BR (`z.locales.ptBR`).
- `src/lib/calculos.ts`: funções puras com todos os valores derivados (`calcular(agente)`). **Valores derivados nunca são salvos**; quando o jogador força um número, grava-se um `*Override` (null = usar o calculado).
- `src/lib/dados.ts`: motor de dados (expressões `XdY+Z`, teste com pool de d20, ataque com crítico). Aleatório injetável para testes.
- `src/lib/importacao.ts`: leitura/validação de JSON, cópia, exportação e download.
- `src/lib/armazenamento.ts`: camada trocável `ArmazenamentoAgentes` (`listarAgentes`, `obterAgente`, `salvarAgente`, `apagarAgente` delegam ao modo atual). Modo local = IndexedDB (`idb`), stores `agentes` e `rolagens` (log limitado a 300; o log continua local).
- `src/lib/armazenamentoNuvem.ts`: modo nuvem (Firestore). `src/lib/nuvemMapeamento.ts`: agente ↔ documento (puro, testado). `src/lib/acesso.ts`: regras de acesso em TS puro, espelho de `firestore.rules`. `src/lib/conta.svelte.ts`: login, lista de permitidos, campanhas da pessoa (`conta.campanhas`, `mestreDe`, `jogadorDe`) e escolha do modo. `src/lib/firebase.ts` (SDK, import dinâmico) e `firebaseConfiguracao.ts` (lê `.env.local`).
- `src/lib/estado.svelte.ts`: estado global com runas: rota por hash (`#/`, `#/agente/:id`, `#/campanhas`, `#/campanha/:id`, `#/convite/:id/:codigo`), `ficha` (agente aberto + `calc` derivado), avisos (toasts) e log (deste aparelho ou, com `log.campanha`, o da campanha).
- Campanhas: `src/lib/campanhas.ts` (Firestore: criar, convite, entrar/sair, log ao vivo, Escudo, `alterarFicha` em transação), `campanhaMapeamento.ts` (puro: código/link do convite, rolagem ↔ documento), `escudo.ts` (puro: resumo de cada ficha no Escudo), `campanhaAtiva.svelte.ts` (campanha em uso: liga o log da campanha e manda as rolagens para lá). Páginas `src/paginas/Campanhas.svelte`, `Campanha.svelte` (Escudo do Mestre para o mestre, escolha de ficha para o jogador, log ao vivo) e `Convite.svelte`; peças em `src/campanha/`.
- Mesa virtual (`#/mesa/:codigo`, aberta pela página da campanha): `src/lib/mesa/` (`cena.ts` e `protocolo.ts` puros, testados; `armazenamentoMesa.ts` = IndexedDB `marcados-mesa`: várias cenas por campanha e a biblioteca de mapas/tokens, só no aparelho do mestre; `copia.ts` = arquivo `.mesa` de cópia de segurança; `imagemMesa.ts`; `sinal.ts` = encontro pelo Firestore; `conexao.ts` = WebRTC; `sala.svelte.ts` = `SalaMestre`/`SalaJogador`), `src/paginas/Mesa.svelte` e `src/mesa/`. O navegador do mestre é o centro: mapa, tokens e nomes vão direto dele para os jogadores; o Firestore só leva a oferta e a resposta da conexão. Tudo que chega de fora passa pelos esquemas do `protocolo.ts`, e tudo que sai para os jogadores passa por `cenaParaJogador` (tira tokens escondidos e PV). Os PV começam visíveis só para o mestre, que pode liberá-los para os jogadores (pedido do usuário, 25/12/2026). A mesa mostra só as rolagens públicas da campanha. Com névoa ou visão, o jogador recebe só as células do mapa e os tokens que pode ver (`recorte.ts` decide, `pedacos.ts` corta e monta); mapa em vídeo vai inteiro. Sem servidor TURN: redes muito fechadas podem não conectar. No celular a tela mostra só ícones (pedido do usuário). **A ligação token–ficha parte da ficha** (pedido do usuário, 25/12/2026, como no D&D Beyond): a ficha entra na campanha e o mestre põe o token dela na mesa; não há como ligar um token qualquer a uma ficha. PV e condições mudam nos dois lados (`mudarPv`/`mudarCondicao` gravam na ficha se `gmCanEdit`) e não entram no desfazer. Mudanças na cena passam por `SalaMestre.alterar(mudar, chave?)`, que registra o desfazer (`historico.ts`). A cena aberta pelo mestre (`cenaId`) pode não ser a que os jogadores veem (`cenaNoArId`): o que vem deles ou das fichas passa por `noAr()`/`mudarNoAr`, e nada da cena em preparo é enviado. Quem move cada token: `jogadorPodeMover` (dono pelo nome na mesa ou pela conta dona da ficha; `soDono` desligado libera todos); o mestre manda a cada jogador a lista `meus`. A imagem mostrada a todos e a câmera não são gravadas; o nome do arquivo nunca vai para os jogadores. Também em `src/lib/mesa/`: `iniciativa.ts`, `efeitos.ts`, `visao.ts` (paredes, portas, luz e o que cada token enxerga) `acharGrade.ts` e `acharParedes.ts` (puros). **Visão por personagem** (`visaoLigada`): o mestre manda a cada jogador `olhos` (tokens dele, ou todos os que têm dono se ele não tiver nenhum); `vistasDe`/`naVista` decidem o que aparece no navegador do mestre, que filtra antes de enviar; a tela do jogador repete a conta. Luzes: tokens com `luz` e `cena.luzes` (`fontesDeLuz`); a lista não vai para os jogadores. Com a mesa pausada, quem chega recebe uma cena vazia. Quem sorteia os dados da mesa é o navegador do mestre (`rolarNaMesa`). Pedidos de jogador (`pv`, `figura`, `escrever`, `desenho`) são sempre conferidos no `receber` do mestre; os PV de um token de ficha só mudam pela **conta** do dono, porque o nome na mesa qualquer um digita. Pinos só vão para os jogadores se `visivel`; `defesa`, `dono`, `presoA` e a cena a que o pino leva nunca vão. Diário, anotações do mestre e modelos de token ficam em `opcoes` (IndexedDB) e entram na cópia `.mesa`. Mapa em vídeo: até 50 MB, enviado inteiro a cada jogador. Token: `temporarios` (PV a mais, só da mesa, gastos primeiro por `somarVida`) e `prazos` (rodada em que a condição acaba, contada pela iniciativa); `porCima` = telhado. Pinos: `segredo`, `avisar` e `cena` nunca vão para os jogadores. `paredesSeguram` barra só os jogadores: a tela deles segura o token e o mestre confere de novo (`atravessa`). `movimento` (opções): livre, só na vez ou parado; quem decide é `jogadorMove`, no mestre. Mapa pronto do Dungeondraft (.dd2vtt/.uvtt): `mapaPronto.ts`. Cenas têm `pasta`, `ordem` e miniatura; `trazerGrupo` leva os personagens para a cena em preparo. A ficha abre ao lado do mapa em `src/mesa/FichaAoLado.svelte`. Testes no navegador, com os emuladores ligados: `ferramentas/teste-mesa/*.mjs` (`SITE=... PLAYWRIGHT=... node ferramentas/teste-mesa/sala.mjs`). Condições: `src/lib/condicoes.ts` (só nomes; Morrendo/Enlouquecendo usam `dying`/`maddening`, as outras `conditions.active`).
- `src/lib/rolagens.ts`: ações de rolar a partir da ficha aberta (registram aviso + log).
- `src/paginas/`: `ListaAgentes` (lista, novo, importar/exportar, duplicar, apagar) e `Ficha` (layout + salvamento automático com debounce de 400 ms).
- `src/ficha/`: seções da ficha e as cinco abas.
- `src/componentes/`: genéricos (Modal, Card recolhível, Icone, CampoNumero, CampoImagem, Avisos, LogRolagens = gaveta, LogLista = lista de rolagens).
- Descrições do catálogo: o texto dos livros do grupo fica **só na conta** (`descricoes/{livro}`, lido por quem está em `permitidos`), nunca no código, no repositório ou no build. `ferramentas/descricoes/` extrai do TXT do livro (gerado do PDF pelo programa à parte PDF para TXT, em `D:\Projetos Claude\PdfParaTxt`) (`extracao.ts`, puro, testado com texto inventado) para `descricoes-livros/` (fora do git) e envia. No site: `src/lib/descricoes.svelte.ts` (carrega uma vez por sessão, `salvarDescricao`) e `descricoesTexto.ts` (`trecho`, "Ler mais"); a janela do catálogo mostra o começo do texto e permite "Editar descrição"; ao adicionar, a descrição vai para a ficha.
- `src/lib/catalogo/`: catálogo de rituais, itens e poderes (só dados de regra + livro/página, **nunca** texto dos livros) e conversão para o esquema (`ritualDoCatalogo` etc.). Material homebrew fica em arquivo próprio com fonte `homebrew` (`oficial: false` em `LIVROS`). A janela é `src/componentes/Catalogo.svelte`.
- `src/lib/cris.ts`: conversor de fichas do C.R.I.S. (ver seção abaixo). `src/lib/imagens.ts`: reduz imagens (canvas → WebP/JPEG).
- `ferramentas/entregar/entregar-ficha.ts` (roda com `vite-node`): grava fichas direto na conta de um jogador pelo REST do Firestore com o login do `firebase-tools` deste PC (dono do projeto, passa por cima das regras). Confere sozinho: a pessoa já entrou no site (uid pelo Identity Toolkit), a ficha não é de outra pessoa, limite de 5, `--substituir` para trocar a versão da conta; commit único e leitura de volta. `--emulador` para testar.
- `ferramentas/`: `extrair-ficha-cris.js` (roda no navegador, na página do C.R.I.S.) e `processar-backup.mjs` (Node, embute as imagens).
- `backup-cris/` (fora do git): `raw/` fichas originais, `imagens/` imagens baixadas, `fichas/` fichas prontas para importar.

## Convenções

- Componentes da ficha leem e alteram `ficha.agente` direto (estado de módulo), em vez de receber o agente por props.
- Inputs numéricos ligados ao agente usam `CampoNumero` (ou `valueAsNumber` com checagem), para nunca gravar `NaN`/`null` onde o esquema espera número.
- Formulários de criação/edição trabalham num rascunho (`structuredClone($state.snapshot(...))`) e só gravam ao salvar.
- Listas (ataques, habilidades, rituais, itens) são exibidas em ordem alfabética do nome, com filtro sem acentos (`contemTexto`).
- Textos da interface para quem não é da área de tecnologia: "Na conta" / "Neste aparelho" (não "nuvem", "navegador", "JSON"), botões com rótulo de ação ("Abrir arquivo", "Baixar cópia"). Erros do Firebase passam por `mensagemAmigavel` (`src/lib/mensagens.ts`).
- Estilos usam os tokens de `src/app.css` (`--space-*`, `--raio*`, cores). Tema escuro com destaque verde-azulado (`--destaque`), propositalmente diferente do roxo do C.R.I.S.
- Ao mudar o formato do agente: atualizar o esquema com valor padrão (fichas antigas são normalizadas ao carregar), os testes e o `exemplos/agente-exemplo.json`.

## Versão online (Firebase)

- Projeto `marcadosui` (plano Spark, sem cartão), Firestore em São Paulo. Chaves públicas em `.env.local` (`VITE_FIREBASE_*`, ignorado pelo git). Sem elas, o site roda só no modo local.
- Firestore: `agentes/{id}` = `{ json, name, ownerName, updatedAt, version, ownerId, campaignId, private, gmCanEdit, anyoneCanEdit }`. O agente vai inteiro como JSON (formato do esquema Zod); os campos de controle no primeiro nível são a verdade e sobrescrevem os do JSON ao ler. Imagens embutidas (data URL) vão para `agentes/{id}/imagens/{hash}` `{ dados }` (limite de 1 MiB por documento); só a foto pequena (≤ 120 KB) fica no JSON. Campanhas: `campanhas/{id}` = `{ name, gmUid, gmName, members: [uids], createdAt }`; `campanhas/{id}/privado/convite` = `{ codigo }` (só o mestre lê); `campanhas/{id}/membros/{uid}` = `{ name, convite, joinedAt }`; `campanhas/{id}/rolagens` (log, todos da campanha leem) e `secretas` (só o mestre); `mestres/{uid}` = `{ campanhas: [ids], alterada }` para o **limite de 3 campanhas por mestre** (`LIMITE_CAMPANHAS`, `limiteCampanhas()`), no mesmo padrão de `usuarios`. O log guarda as **30 rolagens** mais recentes (`LIMITE_LOG`; eram 200, reduzido em 17/12/2026 para economizar leituras): o site do mestre apaga as mais antigas (não há Cloud Functions no Spark). `usuarios/{uid}` = `{ fichas: [ids], alterada }`: as fichas de que a pessoa é dona, para o **limite de 5 fichas por pessoa** (`LIMITE_FICHAS` em `acesso.ts`, `limiteFichas()` nas regras); criar e apagar ficha vão num lote junto com a atualização dessa lista. `permitidos/{email}` = lista do grupo, editada só pelo console. `descricoes/{livro}` = `{ textos: {idDoCatálogo: texto}, alterada, atualizada }`: todos do grupo leem; cada gravação pelo site muda uma descrição só (a de `alterada`, até 20 000 caracteres); ninguém apaga.
- `mesas/{codigo}` = `{ name, gmUid, campaignId, aberta }` e `mesas/{codigo}/entradas/{id}` = `{ sessao, oferta, resposta? }`: **única parte aberta sem login** (o código do link é o segredo; ninguém de fora lista). Só o mestre da campanha cria, abre, responde e apaga; pedir entrada só com a mesa aberta. "Gerar link novo" apaga a mesa e cria outra.
- Regras (`firestore.rules`): só e-mails em `permitidos` (menos a mesa, acima); **cada pessoa vê só as próprias fichas** (pedido do usuário, 16/12/2026): ver = dono ou mestre da campanha da ficha; editar = dono ou mestre se `gmCanEdit`. `private` e `anyoneCanEdit` continuam no documento e no esquema por compatibilidade, mas não dão acesso e saíram da interface; a lista "Na conta" consulta só `ownerId == uid`; só o dono muda compartilhamento/campanha e apaga; a ficha só entra numa campanha de que o dono participa (mestre ou jogador). Campanha: entrar = lote que se inclui em `members` e cria `membros/{uid}` com o código do convite; sair/retirar = lote inverso (a pessoa ou o mestre); o mestre não põe ninguém em `members`; apagar = o mestre, limpando as subcoleções antes e saindo de `mestres/{uid}` no lote. Ao mudar, atualizar `acesso.ts` e os dois testes (`acesso.test.ts`, `regras-firestore.test.ts`).
- O dono da ficha é `ownerId` (campo do esquema). `source.ownerUid` é o dono no C.R.I.S., não confundir.
- Cópia entre os modos (`src/lib/sincronizacao.ts`, painel na lista, visível para quem está logado nos dois modos): "Enviar deste aparelho para a conta" e "Trazer da conta para este aparelho", mais um botão de enviar em cada ficha do modo local. O que passar do limite de 5 aparece na confirmação como "não cabe". Sempre mostram antes a tela "Você tem certeza?" com o plano. Regra: a origem vence, menos quando a versão do destino tem `updatedAt` mais novo; fichas só do destino não são tocadas; no envio, fichas de outros que não posso editar ficam de fora.
- A ficha aberta fixa o modo ao montar (a última gravação nunca vai para o outro modo); quem não pode editar vê "Somente leitura" e nada é gravado. Na conta, a ficha aberta acompanha gravações de fora (`observar`, ex.: o mestre mudando PV pelo Escudo); a alteração local pendente vence.
- Campanha: o mestre cria em "Campanhas", copia o link de convite (`#/convite/:id/:codigo`; "Gerar link novo" invalida o antigo) e manda aos jogadores; quem abre escolhe qual ficha sua vai jogar. Numa ficha de campanha (ou na página da campanha) as rolagens vão para o log da campanha, ao vivo para todos (`onSnapshot`); fora dela, ou no modo local, o log continua neste aparelho. O mestre pode marcar "Rolagem secreta". O Escudo do Mestre mostra PV/SAN/PE (ou PD) atuais e máximos, defesa, bloqueio, esquiva, resistências e condições; o mestre ajusta os recursos só nas fichas com "Mestre pode editar".

## Backup do Firestore no Pixel 7a (`ferramentas/pixel/`)

- Detalhes, instalação, restauração e revogação: `ferramentas/pixel/LEIA-ME.md`. O Pixel (Termux, `ssh pixel-casa` / `ssh pixel`, sem PIN) só **lê** o banco com uma conta de serviço *Cloud Datastore Viewer* e grava `marcados-AAAA-MM-DD.tar.gz.age` às 4h (crond). Nunca pôr credencial de escrita, o site, imagens soltas ou dados abertos no Pixel. **Confirmar com o usuário antes de mexer no Pixel.**
- Código em `ferramentas/pixel/fonte/*.ts`, empacotado com o código do site (`nuvemMapeamento.ts`, `importacao.ts`, `acesso.ts`) em `gerado/compartilhado.mjs` por `npm run pixel:build` (fora do git). Os scripts `.mjs` importam esse arquivo. Ao mudar o formato do documento da ficha, rodar `npm run test:backup` e reenviar ao Pixel (`enviar-para-pixel.ps1`).
- Cifragem com `age-encryption` (formato padrão do age). Chave privada só no PC, em `%USERPROFILE%\.marcados\chave-age.txt`; Claude não lê chaves (nem a da conta de serviço, nem a privada do age).
- PC: `restaurar-backup.mjs` (fichas prontas para importar em `backup-cris/restaurado/`, `--verificar`, `--relatorio`, `--emulador`); `puxar-backups.ps1` (tarefa do Windows: puxa para `backup-cris/firestore/`, confere, relatório semanal, avisa se o último tiver mais de 2 dias).
- O tópico do ntfy fica só no `config.json` do Pixel (o repositório é público).

## Contexto do projeto

- O grupo tem 11 pessoas (10 jogadores + 1 mestre) e usava o C.R.I.S., que anunciou o fechamento em dezembro de 2026 **sem exportação de dados**. Objetivo: (1) salvar todas as fichas do grupo antes do fechamento; (2) ter um site próprio com as mesmas funções, incluindo **Escudo do Mestre** e **log de rolagens compartilhado** da campanha.
- Plano por sessões e situação de cada etapa: ver `PLANO.md`.
- Site publicado em https://marcadosui.web.app (Firebase Hosting, Etapa 5). `firebase.json`: `hosting.public = dist`, sem rewrites (rotas por hash), cache de 1 ano em `assets/` e `no-cache` no `index.html`. Quem não está em `permitidos` faz login mas vê "E-mail ainda não liberado": o dono inclui o e-mail (minúsculas, como ID do documento) pelo console.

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

Fichas já salvas: Roberto Córdova (`Xm9yuRMo1fclnO7fszIy`, jogador May) e Obá Occean (`f0FxhyO4gOkPdnK1Le4G`, versão antiga) e Oba (`fZA4oGABHcCNDHv5aw6s`, a ficha atual do Obá, NEX 75%, sem imagens), jogador André Fontes. Oliver Lindholm (`GMU6beENhiSM1bHrP6Rs`, jogador Arthur, Holista Artífice, NEX 60%).

## Conversor C.R.I.S. → agente (`src/lib/cris.ts`)

- `lerJson` (`importacao.ts`) detecta o formato com `pareceFichaCris` (attributes com `dex`/`con` e `skills` em array), chama `converterFichaCris` e devolve avisos por agente (mostrados na tela de importação).
- Atributos: `dex/str/int/pre/con` → `AGI/FOR/INT/PRE/VIG`. Perícias por nome (sem acento). Ataques: `skillUsed`, `aditionalDamage` (com o erro de grafia deles) → `additionalDamage`, `criticalRange/Mult`; `extraDamage "0"` vira vazio. Poderes → habilidades (`pictureURL` → `image`). Rituais: `save` → resistência, formas de `normalDice/discenteDice/verdadeiroDice`, custo extra lido da descrição ("Discente (+3 PE)"). Inventário: `tag` → grupo, categoria, espaço, modificações/maldições, munição. Descrição: `anotation` → notas, `physical` → aparência, `personal` → personalidade. HTML vira texto (`htmlParaTexto`).
- Automações conhecidas (`AUTOMACOES`): Sangue de Ferro (+2 PV/NEX), Casca Grossa (+1 PV/NEX). Desconhecidas geram aviso.
- **Os números salvos no C.R.I.S. vencem**: depois de converter, onde o valor deles difere do nosso cálculo, grava-se o `*Override` (PV/SAN/PE máx., PE/turno, DT de rituais, bloqueio, esquiva, carga, PD).
- Campos sem equivalente vão para `extras` (resistências, imunidades, vulnerabilidades, skin de dados, iniciativa, marcas de PD...). A origem fica em `source` (`system: 'cris'`, id, dono, campanha, data).
- Campos adicionados por causa do C.R.I.S.: danos adicionais (somam, não multiplicam no crítico), imagens em habilidades/itens (`CampoImagem`, reduzidas por `src/lib/imagens.ts`), modificações/maldições de itens, munição, PD/Determinação (regra opcional), Morrendo/Enlouquecendo com 3 marcas, bloqueio/esquiva editáveis, compartilhamento.
