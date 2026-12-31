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

## Etapa 3: base da versão online (feita em 16/12/2026, na `main`)

- **Backend escolhido (16/12/2026): Firebase** (Auth com Google + Firestore + Hosting na Etapa 5), plano gratuito Spark, sem cartão. Comparado com Supabase (pausa o projeto após 7 dias sem uso; sem hospedagem) e Convex (login exige outro serviço); o PocketBase no Pixel 7a foi descartado como base (dados pessoais num aparelho sem PIN, disponibilidade da internet de casa).
- Projeto `marcadosui`, Firestore em `southamerica-east1` (São Paulo). Configuração pública em `.env.local` (fora do git).
- Limites do plano Spark que pesam: documento até 1 MiB (por isso as imagens ficam em subdocumentos), sem Cloud Storage, sem Cloud Functions, **sem backup automático** (ver Etapa 4.5).
- Feito: login/logout com Google; modo Nuvem / Este navegador; fichas no Firestore com dono; regras de acesso (`firestore.rules`, publicadas com `npx firebase deploy --only firestore:rules`) com testes no emulador; lista de e-mails permitidos (`permitidos/{email}`, editada no console); limite de 5 fichas por pessoa na conta (garantido pelas regras); cópia em bloco nos dois sentidos ("Enviar fichas deste navegador" e "Atualizar com a nuvem", com tela de confirmação e sem sobrescrever versão mais nova); janela de compartilhamento na ficha; importação/exportação JSON e conversão do C.R.I.S. iguais.
- Pendente: incluir os e-mails dos outros 10 do grupo em `permitidos`.

## Etapa 4: campanha (feita em 16/12/2026, na `main`)

- Decisões do usuário: entrada por **link de convite** (quem abre escolhe a ficha); Escudo com PV/SAN/PE atuais e máximos ao vivo, defesa, bloqueio, esquiva e resistências, ajuste pelo mestre só com "Mestre pode editar"; log com as **200** rolagens mais recentes e **rolagem secreta** do mestre; até **3 campanhas** por mestre.
- Feito: páginas Campanhas, Campanha (Escudo, convite, jogadores, log ao vivo, rolagem livre) e Convite; log da campanha no Firestore com `onSnapshot` (fora de campanha continua local); ficha aberta acompanha mudanças de fora; escolha da campanha na janela de compartilhamento; regras com testes no emulador (`npm run test:regras`, 23 casos) e espelho em `acesso.ts`; modo de teste local com emuladores (`npm run emuladores` + `npm run dev:emulador`), usado para testar mestre e jogador juntos.
- Regras publicadas (16/12/2026) e testadas na conta do usuário: criar campanha, link de convite, rolagem normal e secreta no log, apagar.
- Para usar de verdade: os outros jogadores precisam estar em `permitidos` (ver Etapa 3) e ter as fichas na conta; aí o mestre manda o link. A entrada de outra pessoa pelo convite só foi testada nos emuladores (duas contas de teste).

## Etapa 4.5: Pixel 7a como ajudante do Firebase (antes ou logo depois da Etapa 5)

Objetivo: cobrir o que o plano Spark não tem (backup e tarefas agendadas) usando o Pixel 7a, servidor 24/7 do usuário (ver `D:\Projetos Claude\Pixel7a\CONTEXTO-PIXEL7A.md`), sem pôr em risco os dados do grupo. **Confirmar com o usuário antes de mexer no Pixel.**

### Situação (em andamento, na `main` desde 16/12/2026)
- Feito no PC (16/12/2026): `ferramentas/pixel/` com backup, restauração, tarefa do Windows, instalação no Pixel e `LEIA-ME.md`. Testes: `npm test` (unidade) e `npm run test:backup` (ida e volta nos emuladores, passou). Tarefa do Windows testada no PC com backup de teste (confere e avisa backup velho).
- Mudanças em relação ao plano: a cifragem usa a biblioteca oficial do age em JavaScript (`age-encryption`, mesmo formato do `age`), então o Pixel não precisa do pacote `age`. O relatório semanal com nomes é gerado **no PC** (`restaurar-backup.mjs --relatorio`, pela tarefa do Windows), a partir do backup decifrado em memória; no Pixel fica só a contagem de problemas em `ultimo-backup.json`, sem nomes. Assim o Pixel não guarda dados pessoais abertos. Para "e-mails que nunca entraram", a conta de serviço precisa também do papel *Firebase Authentication Viewer*; sem ele, essa parte do relatório fica de fora.

- 16/12/2026, 19h26: primeiro backup real no Pixel ok (1 ficha, 16 imagens, 1 campanha, 269 KB, 5 s, 25 leituras); o PC puxou e decifrou (`puxar-backups.ps1 -Pasta`); a ficha restaurada (Roberto Córdova) tem a mesma impressão digital (SHA-256 do JSON) da que está no Firestore; importada no site ("Neste aparelho", como cópia) e conferida pelo usuário: igual à original.
- Falta para fechar: 2 noites seguidas de backup automático (17 e 18/12, às 4h). **17/12 ok** (backup automático das 4h, 299 KB). Scripts reenviados ao Pixel em 17/12 com o log de 30 rolagens (aviso só acima de 150). Merge na `main` e tarefa do Windows feitos em 16/12/2026.

### Pendências do usuário
- [x] Decisões: backup às 4h; retenção: **só os últimos 3 meses do calendário** (no Pixel e no PC; quando entra um 4º mês, sai o mais antigo); aviso pelo ntfy (sim, tópico já inscrito no app; o nome fica só no `config.json` do Pixel, fora do git, porque o repositório é público).
- [x] Conta de serviço `backup-pixel` com *Cloud Datastore Viewer* e *Firebase Authentication Viewer*, chave JSON baixada pelo usuário (Claude não leu o arquivo). Escrita testada no Pixel: recusada (`PERMISSION_DENIED`).
- [x] Chaves levadas ao Pixel pelo usuário com `enviar-chave.ps1` (o `scp` do Windows não funciona com o Dropbear); backup das 4h agendado.
- [x] Chaves do age geradas no PC (`gerar-chaves.mjs`); cópias da privada em outro disco e num pendrive.
- [x] Autorizar a instalação no Pixel. Feito em 16/12/2026: `nodejs` e `cronie`, scripts em `~/marcados/`, `start-ssh` iniciando o `crond`, notificação de teste do ntfy (chegou no celular do usuário). O agendamento das 4h liga sozinho quando as chaves chegam (`enviar-chave.ps1`).
- [x] Depois do merge na `main`: registrar a tarefa do Windows (`registrar-tarefa-windows.ps1`), que aponta para o checkout principal. Feito em 16/12/2026; rodada de teste ok.

### Princípios
- **O Firebase continua sendo a base.** O Pixel não hospeda o site, as imagens nem o banco, e nunca tem credencial de escrita: ele está sem PIN, então quem pegar o aparelho tem acesso a tudo que está nele.
- **Só leitura:** conta de serviço do Google Cloud com o papel *Cloud Datastore Viewer* (`roles/datastore.viewer`), só para o backup. A chave fica no Pixel com `chmod 600`. Se o aparelho sumir: revogar a chave no console (passo a passo escrito em `ferramentas/pixel/LEIA-ME.md`).
- **Backups cifrados:** com `age` e a chave pública. A chave privada fica só no PC, com uma segunda cópia fora dele (pendrive ou papel). **Sem a chave privada os backups não servem para nada.**
- **Restaurar = importar no site:** cada ficha sai no mesmo formato da exportação JSON, com as imagens embutidas de volta. Nada de formato novo.
- **Custo zero:** um backup completo lê cerca de 1–2 mil documentos (55 fichas, subdocumentos de imagem, 3 campanhas × 30 rolagens). A cota grátis é de 50 mil leituras por dia.

### Partes
1. **Script de backup** (`ferramentas/pixel/backup-firestore.mjs`, Node):
   - lê `agentes` (com `imagens/`), `campanhas` (com membros e rolagens, sem `privado/convite`) e `usuarios`/`mestres`;
   - monta um JSON de exportação por ficha e reaproveita o mapeamento de `nuvemMapeamento.ts`, empacotado num arquivo só com o Vite em modo SSR para não duplicar código;
   - grava `marcados-AAAA-MM-DD.tar.gz.age` e um `ultimo-backup.json` sem dados pessoais (data, contagens, tamanho, erro).
   - Desenvolvido e testado **no PC contra os emuladores** (o Admin SDK respeita `FIRESTORE_EMULATOR_HOST`), com teste de ida e volta: semear → backup → decifrar → importar → comparar.
2. **Script de restauração** (`ferramentas/pixel/restaurar-backup.mjs`, só no PC): decifra com a chave privada e gera `backup-cris/restaurado/AAAA-MM-DD/*.json`, prontos para importar. Opção `--emulador` para repovoar os emuladores e conferir.
3. **No Pixel (Termux):**
   - `pkg install nodejs cronie` (o `age` não é necessário, ver Situação);
   - scripts em `~/marcados/`;
   - tarefa diária às 4h no `crond`, que o `~/.termux/boot/start-ssh` passa a iniciar junto com o Dropbear;
   - retenção dos últimos 3 meses do calendário (decisão do usuário), poucos MB no total.
4. **Cópia fora do Pixel:** uma tarefa agendada do Windows no PC, ao entrar e uma vez por semana, puxa os backups novos por `scp` (`ssh pixel-casa`, ou `pixel` pelo Meshnet) para `backup-cris/firestore/`, que fica fora do git. Ela também testa se o último backup decifra, sem gravar nada decifrado.
5. **Aviso de falha (opcional, decisão do usuário):** notificação no celular pelo ntfy.sh (gratuito), mandando só "backup ok/falhou", sem nenhum dado. Sem ntfy, o aviso aparece apenas na tarefa do PC, se o último backup tiver mais de 2 dias.
6. **Relatório semanal só de leitura (o "Cloud Functions de pobre"):** o Pixel aponta problemas sem corrigir nada:
   - imagens órfãs;
   - fichas sem dono ou de campanha apagada;
   - pessoas perto do limite de 5 fichas;
   - log acima de 200;
   - e-mails de `permitidos` que nunca entraram.

   As correções rodam no PC ou no site, onde existe credencial de escrita.

### Passos que são do usuário
- Criar a conta de serviço e baixar a chave JSON no console do Google Cloud; Claude guia pelo navegador, mas não lê a chave. O próprio usuário copia a chave para o Pixel.
- Gerar o par de chaves `age` no PC (`age-keygen`) e guardar a segunda cópia da privada.
- Decidir: horário, retenção, ntfy sim ou não.

### Pronto quando
- Backup rodou sozinho no Pixel por 2 noites seguidas.
- O PC puxou e decifrou.
- Uma ficha restaurada importou no site igual à original.
- O procedimento de revogação está escrito.

### Fora desta etapa
- PocketBase no Pixel como servidor reserva. O plano B real é o modo "Este navegador": com os backups no formato de importação, o site funciona sem backend. PocketBase só se o Firebase deixar de servir.

## Pendências gerais (atualizado em 16/12/2026)

Lista única do que ainda falta, fora da Etapa 5. Marque aqui ao concluir.

- [ ] **URGENTE: Etapa 1.** Salvar as 9 fichas restantes do C.R.I.S. antes de ele fechar, em dezembro de 2026. Depende dos links que os amigos vão mandar e do login do usuário. Se der, salvar também os dados da campanha e do log; para isso é provável que seja preciso a conta do mestre.
- [ ] **Etapa 3:** incluir os e-mails dos outros 10 do grupo em `permitidos/{email}`, pelo console do Firebase. Sem isso, só o usuário entra no site.
- [ ] **Etapa 4:** testar a entrada pelo link de convite com uma segunda conta real do grupo. Até agora isso só foi testado nos emuladores.
- [ ] **Etapa 4.5:** confirmar a 2ª noite de backup automático (18/12, às 4h; a de 17/12 foi ok). Opcional: dar à conta de serviço o papel *Firebase Authentication Viewer*, para o relatório mostrar os e-mails que nunca entraram.
- [x] **Na mesa (Etapa 2b):** conferir os custos em PE dos poderes, que foram extraídos de forma heurística, e a categoria da Lente de Revelação, que foi suposta +I. Corrigir no catálogo. (Conferido no PDF em 17/12/2026, frente M6 do PLANO-MELHORIAS.)
- [ ] **Depois da Etapa 5:** com o link publicado (https://marcadosui.web.app), cada jogador entra, importa a própria ficha "Na conta" e recebe o convite do mestre.
- [ ] **Limpeza (só quando o usuário pedir):** apagar branches `claude/*` e worktrees que não forem mais usados e arquivar as sessões das etapas concluídas.

## Etapa 5: publicação (site no ar em 16/12/2026)

- **Site: https://marcadosui.web.app** (Firebase Hosting no projeto `marcadosui`, plano Spark). `firebase.json` com `hosting` em `dist`, sem rewrites (rotas por hash), cache longo em `assets/` e sem cache no `index.html`. Publicar: `npm run build` e `npx firebase deploy --only hosting` (o `.env.local` precisa estar na pasta do build). Domínio próprio: opcional, decisão do usuário.
- Primeiro teste real com um amigo: ele viu a ficha do usuário, porque toda ficha nascia "não privada". **Decisão do usuário: na conta, cada pessoa vê só as próprias fichas.** Regras e `acesso.ts` mudados (ver = dono ou mestre da campanha; editar = dono ou mestre com `gmCanEdit`), lista "Na conta" só com as próprias, opções "Privada" e "Qualquer pessoa pode editar" retiradas. Regras publicadas e testadas no emulador.
- E-mails em `permitidos` vão em minúsculas (o site procura em minúsculas).
- Obá (ficha nova do C.R.I.S., `fZA4oGABHcCNDHv5aw6s`, NEX 75%): extraída e entregue na conta do André com `npm run entregar` (17/12/2026). Oliver Lindholm (`GMU6beENhiSM1bHrP6Rs`, Arthur): extraído; entregar quando o Arthur entrar no site pela primeira vez.
- Apagar ficha não funcionava para um amigo: `confirm()`/`alert()`/`prompt()` são bloqueados em navegadores dentro de apps. Trocados por janelas do site (`src/lib/dialogos.svelte.ts`). Publicado.
- **Entrega direta (pedido do usuário):** `npm run entregar` põe ou atualiza a ficha na conta do jogador, sem ele importar (`ferramentas/entregar/LEIA-ME.md`). Testado nos emuladores (criar, recusar sem `--substituir`, substituir, recusar ficha de outra pessoa, pessoa sem conta; dono lê e outro não).
- Nome na interface "CRAP Ordem Paranormal" (`src/lib/marca.ts`); o endereço continua o mesmo (projeto não pode ser renomeado).
- Log da campanha reduzido para as **30** rolagens mais recentes (era 200), para economizar leituras.
- `npm run auditar` (17/12/2026): regras publicadas iguais ao repositório; Roberto Córdova só o usuário vê, Oba só o André.
- Tudo na `main` em 17/12/2026 (squash da branch `claude/etapa5-publicacao-31abff`) e enviado ao GitHub.
- Falta: entregar o Oliver ao Arthur (`npm run entregar`, depois que ele entrar no site uma vez); testar no site publicado com a conta do usuário (login, lista, ficha, rolagem, campanhas, celular); liberar os outros e-mails; mandar o texto ao grupo (avisar para abrir o link no Chrome/Safari, não dentro do WhatsApp).

### Cuidados com o site publicado

- **Cotas grátis do Firestore (Spark), por dia:** 50 mil leituras, 20 mil gravações e 20 mil exclusões; 1 GiB guardado. Se passar, o banco recusa pedidos até a cota zerar, por volta das 5h de Brasília. **Não há cobrança.** Onde mais pesa: abrir a página da campanha lê o log inteiro, que tem até 30 rolagens (eram 200). Conferir em Console → Firestore → Uso.
- **Hosting:** 10 GB guardados e cerca de 360 MB/dia de transferência. O site tem uns 300 KB compactado e fica guardado no navegador, então folga muito para 11 pessoas.
- **Limites do próprio site:** 5 fichas por pessoa, 3 campanhas por mestre, 30 rolagens no log, 1 MiB por documento. As imagens grandes vão para subdocumentos.
- **Login com Google não funciona dentro do WhatsApp, Instagram etc.:** o Google bloqueia login em navegador de app. Abrir o link no Chrome ou no Safari.
- **Novos jogadores:** e-mail em `permitidos`, em minúsculas. Para `npm run entregar`, a pessoa precisa ter entrado no site uma vez.
- **Fichas "Neste aparelho"** ficam só naquele navegador e somem se os dados do navegador forem limpos. Para o grupo, usar "Na conta".
- **Regras:** só publicar a partir de um checkout com as regras novas (dono e mestre). Depois, rodar `npm run auditar`.
- **Login de dono no PC** (`npx firebase login`): ele passa por cima das regras e é o que o `npm run entregar` usa. Não compartilhar o PC logado.

## Etapa 6: melhorias (iniciada em 17/12/2026)

- Plano completo, frentes M1 a M7 e situação de cada uma: ver `PLANO-MELHORIAS.md`. Coordenação pela sessão mestre "Melhorias".

## Etapa 7: mesa virtual (iniciada em 24/12/2026)

Mapa com tokens para o grupo jogar junto, no estilo do Owlbear Rodeo, sem mensalidade: as imagens ficam no aparelho do mestre e vão direto para os jogadores (WebRTC).

Feito:

1. **Mesa por link:** mapa, zoom, grade, tokens com ou sem imagem, movimento ao vivo, entrada só com link e nome.
2. **Uso no dia a dia:** várias cenas por campanha, biblioteca de mapas e tokens, grade alinhada ao desenho do mapa, cópia de segurança em arquivo.
3. **Extras:** névoa, régua (1 quadrado = 1,5 m, até o mestre mudar), desenho, tokens escondidos, PV (à mão ou da ficha ligada ao token) e rolagens da campanha aparecendo no mapa.
4. **Ajustes do mapa (pedido do usuário, 25/12/2026):** metros por quadrado, opacidade da grade, tamanho livre de tokens e mapa (campos ou alça no canto), token com fundo transparente e opacidade própria, Shift inverte o encaixe na grade, duplicar token (Ctrl+D) e Delete para remover.
5. **Segunda rodada (pedido do usuário, 25/12/2026):** token da ficha com PV e condições iguais nos dois lados (a ligação parte da ficha, como no D&D Beyond), condições também na ficha e no Escudo, desfazer/refazer, iniciativa, seleção de vários tokens, apontar no mapa e áreas de efeito.
6. **Terceira rodada (pedido do usuário, 25/12/2026):** imagem transparente sem a bolinha colorida (opção em cada token), preparar uma cena sem os jogadores verem, névoa com polígono e pincel, marca de machucado com metade dos PV e régua/arrasto com a distância para todos.
7. **Quarta rodada (pedido do usuário, 25/12/2026):** mostrar uma imagem para todos, cada jogador move só o próprio token (com opção de tirar a trava em cada token) e levar a câmera de todos, só quando o mestre aciona.
8. **Diferenças para o Owlbear e o Maps (pedido do usuário, 25/12/2026; publicar só com aprovação dele):**
   - pinos com anotações que só o mestre vê;
   - paredes, portas e visão por personagem, e o mestre pode ver a mesa como os jogadores;
   - mapa animado (vídeo MP4 ou WebM de até 50 MB);
   - pausar a mesa para os jogadores;
   - rolar dados na própria mesa, também para quem não tem conta (quem sorteia é o navegador do mestre);
   - token com 0 PV aparece caído, aura em volta do token, pôr todas as fichas de uma vez, objetos do cenário, token preso no lugar, névoa em círculo e desenho pelos jogadores (se o mestre deixar);
   - grade hexagonal, clima por cima do mapa (chuva, neve, neblina, cinzas) e diário do grupo, com anotações só do mestre (tudo no aparelho do mestre e na cópia de segurança);
   - achar sozinho a grade desenhada no mapa, lembrar (apagado) o que cada jogador já viu e token que acompanha outro;
   - pino que o mestre mostra aos jogadores, e SAN, PE, defesa, bloqueio e esquiva da ficha no cartão do token (só o mestre);
   - copiar tokens e colar em outra cena, duplicar a cena, dano e cura em um ou vários tokens de uma vez e aviso "É a sua vez!" para o jogador;
   - luz: na cena escura só aparece o que tochas e lanternas iluminam (qualquer token pode iluminar);
   - novidades do Maps em 2026: o jogador vê e muda os PV do próprio token e acrescenta ao diário; arrastar imagens do computador para a mesa (em cima de um token, troca a figura dele); pino com imagem e com ligação para outra cena; vídeo curto mostrado a todos; defesa no token durante a iniciativa (só o mestre); o jogador troca a imagem do próprio token, se o mestre deixar;
   - modelos de token (inimigos prontos, com imagem, PV, defesa e tamanho), guardados na campanha e na cópia de segurança;
   - girar a imagem e escolher a cor do token, mover e girar áreas de efeito, uma tecla para cada ferramenta (aparece ao passar o mouse no botão) e Shift+H para esconder ou mostrar;
   - ações no token (ataque com teste e dano) que o mestre rola com um clique e que vão junto no modelo;
   - busca pelo nome na biblioteca, quando há muitos mapas ou figuras;
   - achar sozinho as paredes do mapa, quando são escuras e grossas (`acharParedes.ts`; testado só com mapas inventados).
9. **Revisão a fundo e novas funções (pedido do usuário, 25/12/2026; publicar só com aprovação dele):**
   - conexão, gravação e telas revistas com mestre e jogadores simulados no navegador (`ferramentas/teste-mesa/`), também no Firefox;
   - com névoa ou visão, o jogador recebe só a parte do mapa e os tokens que pode ver (mapa em vídeo vai inteiro);
   - combate: PV com Enter, PV temporários, dano rolado com Tirar/Metade/Curar, condições com rodadas, iniciativa que não denuncia escondidos, PV na lista da iniciativa, jogador mira num alvo;
   - preparo: cenas com miniatura, busca, pastas e ordem, trazer os personagens para a cena nova, pinos com tópicos, ligações, parte só do mestre e aviso de quem chega perto, diário por sessão, lembrete de cópia;
   - mapa: arquivo pronto do Dungeondraft com paredes, portas e luzes, luzes paradas, paredes que seguram os jogadores, mover só na vez, telhados, ver a mesa como um jogador, régua com curvas;
   - ficha ao lado do mapa e lista de atalhos (?);
   - telas: ferramentas com nome e em grupos, menu do celular sem rolagem, "Comece por aqui" na cena vazia, jogador acha o próprio personagem;
   - para a história: sons e música para todos, pistas para rever no Diário, bilhete que só uma pessoa lê, escada que leva o grupo a outra cena, SAN e PE das fichas no painel do token.
   - Ficou de fora: loja de extensões, grade isométrica, dados 3D.
10. **Grupo dividido (pedido do usuário, 25/12/2026; publicar só com aprovação dele):** jogadores em cenas diferentes ao mesmo tempo. O mestre divide pelo pino que leva a outra cena ("Levar só alguns") ou em "Quem está na mesa"; o personagem vai junto. Cada um só recebe a cena em que está; o quadro "Grupo dividido" mostra quem está onde, troca de cena com um toque e junta todos de novo. Teste: `ferramentas/teste-mesa/dividir.mjs`.
11. **Pastas e tamanho dos tokens (pedido do usuário, 25/12/2026):** janela "Organizar", aberta pelos painéis Mapa e Token, com cenas, mapas e tokens (figuras e modelos) em pastas: criar, renomear, juntar, apagar sem perder o que está dentro, arrastar ou mover vários de uma vez, renomear e apagar. O tamanho de cada token é dado na biblioteca, antes de ele ir para o mapa (como no Maps do D&D Beyond), um a um ou vários juntos. Vários mapas viram uma cena cada. No painel Token dá para arrastar da lista até o mapa. Teste: `ferramentas/teste-mesa/pastas.mjs`.
12. **Luz, paredes, portas e pincéis (pedido do usuário, 25/12/2026):**
   - a luz da sala ao lado não passa mais pela parede na tela do jogador, e quem está na beirada do mapa ou em cima de uma parede volta a enxergar;
   - a porta abre mesmo com duas paredes no mesmo lugar (salas vizinhas) ou marcada na emenda de duas; apagar a porta devolve a parede; clicar nela funciona com o painel aberto;
   - paredes novas encostam nas que já existem; luz pode ser arrastada e ter o alcance mudado, e o mestre vê até onde ela chega de verdade;
   - token aparece quando uma parte dele está à vista, não só o meio;
   - pincel da névoa redondo, quadrado, losango ou por casas da grade.
13. **Saídas e quedas (pedido do usuário, 25/12/2026; publicar só com aprovação dele):**
   - quem cai de repente aparece "(sem sinal)" em "Quem está na mesa" até voltar ou sair da lista (a demora é só na queda; quem fecha a página some na hora);
   - o jogador sem sinal vê o aviso e o token dele não anda, para o movimento não se perder; o que ele moveu nos 5 a 8 s antes do aviso ainda se perde se a queda for longa;
   - o mestre que fecha a página avisa os jogadores, que voltam sozinhos quando ele abre de novo;
   - quem cai e abre a mesa outra vez deixa de aparecer repetido em até uns 8 s. Teste: `ferramentas/teste-mesa/quedas.mjs`.
14. **Dezenas de testes de luz, portas, paredes e névoa (pedido do usuário, 25/12/2026; publicar só com aprovação dele):** 72 situações montadas à mão, cenas sorteadas e o site aberto com o mestre e dois jogadores, tudo comparado ponto a ponto com uma conta à parte. Apareceram e foram corrigidos:
   - onde duas paredes se cruzam (ou uma passa da beirada do mapa), um pedaço do canto ficava escuro sem motivo;
   - perto demais da ponta de uma parede, a luz ou o personagem deixava de ver o que está logo depois dela;
   - parede colada em quem olha ou numa luz podia não chegar à tela do jogador, que mostrava lugares a mais (sem o mapa embaixo);
   - token com uma parte na névoa e a outra atrás da parede aparecia;
   - "Enxerga até" conta da borda do token, como já era em "Ilumina até";
   - com o aparelho ocupado, a tela do jogador podia levar segundos para acompanhar a porta ou o personagem.
   Testes: `src/lib/mesa/muralha.test.ts` e `ferramentas/teste-mesa/muralha.mjs`.

Falta:

- [x] Publicar o item 13 (25/12/2026).
- [x] Publicar o item 14 (25/12/2026).
- [x] Publicar o item 12 (25/12/2026).
- [x] Publicar a primeira versão (regras e site, 25/12/2026). O usuário testou e funcionou.
- [x] Publicar as melhorias do item 4 (25/12/2026).
- [x] Publicar as melhorias do item 5 (25/12/2026).
- [x] Publicar as melhorias do item 6 (25/12/2026).
- [x] Publicar as melhorias dos itens 7 e 8 (25/12/2026).
- [x] Publicar as melhorias do item 9 (25/12/2026).
- [x] Publicar o item 10 (25/12/2026).
- [x] Publicar o item 11 (25/12/2026).
- [ ] Testar no Safari/iPhone e num Android de verdade.

## Etapa 8: temas dos elementos e novo visual (25/12/2026, pedido do usuário)

- Cinco temas (Sangue, Morte, Conhecimento, Energia, Medo), para o site inteiro e, separado, para cada ficha. Símbolos e ícones próprios.
- Ficha com cabeçalho grande, vida no alto, botões −5/−1/+1/+5 e, no celular, barra de partes embaixo. Lista de agentes em cartões com foto. Rituais e habilidades com a cor e o símbolo do elemento.
- As regras do Firestore não mudaram. O programa de backup do Pixel precisa ser reenviado para o tema entrar nas fichas prontas para importar (o documento bruto do backup já guarda o tema).

## Etapa 9: criação de ficha passo a passo (25/12/2026, pedido do usuário)

- "Novo agente" oferece o passo a passo ou a ficha em branco. Nove passos: Começo, Origem, Classe, Atributos, Perícias, Poderes, Equipamento, Detalhes e Revisão, para qualquer NEX.
- Regras conferidas no Livro de Regras 1.2. As regras do Firestore não mudaram.

Falta:

- [x] Publicar (25/12/2026).
- [x] Publicar o texto inteiro ao tocar no nome, os detalhes dentro da opção escolhida, a conta de quanto falta, Arcano e Holista e a afinidade do NEX 50% (25/12/2026).
- [x] Testar com a conta logada (emuladores, `ferramentas/teste-mesa/descricoes.mjs`).
- [ ] Terminar uma ficha num celular de verdade.
- [x] Quantidades de perícias e rituais de Arcano e Holista (Homebrews 1.1, 25/12/2026).
- [x] Perícias das origens do Sobrevivendo ao Horror (29/12/2026). As dos Arquivos Secretos entraram em 31/12/2026 (leva 25, Etapa 56).

## Etapa 10: imagem e tema da campanha (25/12/2026, pedido do usuário)

- O mestre escolhe a imagem e o tema na página da campanha; aparecem na lista, na página, no convite e (o tema) na mesa.
- [x] Publicar, regras do Firestore e site (25/12/2026).
- [ ] Tema da campanha na mesa para quem entra só com o link, sem conta: hoje vê o tema do site.

## Etapa 11: ameaças prontas e ordem de combate no alto (25/12/2026, pedido do usuário)

- Na mesa, painel Token, "Ameaças dos livros": busca, filtro por elemento, pessoas e animais, e a criatura entra com PV, defesa, ataques e iniciativa rolada (dá para entrar escondida). No cartão do token, testes e resistências.
- A ordem de iniciativa passou para o alto do mapa, com a figura de cada um e a de quem é a vez em destaque, para o mestre e os jogadores.
- [x] Publicar (25/12/2026).
- [x] Ataques das ameaças do Livro de Regras (versão 1.2): 20 fichas completadas; silhueta, máscara do desespero e os dois enxames não têm teste de ataque.
- [x] Ameaças do Sobrevivendo ao Horror (versão 1.3): 14 fichas ganharam ataques, 5 não têm teste de ataque no livro e os outros números foram conferidos (29/12/2026).
- [x] Ameaças dos Arquivos Secretos (01, 02, 04, 05, 06, 07 e 09), conferidas com os PDFs: 27 ganharam ataques, 4 não têm teste de ataque no livro, e as que já tinham receberam o crítico e os ataques que faltavam (29/12/2026).
- [x] Publicar as ameaças dos Arquivos Secretos (só hosting): no ar em 29/12/2026, 22:39 (7135f82).
- [x] Tamanho das criaturas colossais conferido no livro: 9 m, 6 quadrados.

## Etapa 12: alcance dos ataques no mapa (25/12/2026, pedido do usuário)

- No cartão do token, Toque, Curto, Médio e Longo desenham o círculo e destacam quem está nele. Ao lado de cada ataque (ficha ao lado do mapa e ações do token), um botão mostra o alcance daquela arma.
- O dano rolado só vai para quem está no alcance do ataque; a mira também, com o círculo aberto.
- "Tirar todos os tokens" em "Mais", com confirmação. O botão do menu mostra a ferramenta em uso.
- Distâncias conferidas no Livro de Regras 1.2. As regras do Firestore não mudaram.
- [x] Publicar (25/12/2026).
- [ ] Decidir o ataque até o dobro do alcance, com penalidade, que o livro permite: hoje fica fora.

## Etapa 13: sair dos painéis da mesa (25/12/2026, pedido do usuário)

- Todo painel tem nome e botão de fechar no alto, e um toque no mapa também fecha. Com a anotação de um pino aberta, o toque não põe mais outro pino. Na lista de pinos, um botão apaga os vazios.
- As regras do Firestore não mudaram.
- [x] Publicar (25/12/2026).
- [x] Conferir o gesto de voltar num Android de verdade (o usuário, 25/12/2026).

## Etapa 14: paredes e luz fáceis de entender (25/12/2026, pedido do usuário)

O usuário não sabia dizer se paredes, luzes e sombras funcionavam: "ficou pouco intuitivo". O mapa do mestre nunca mostrava sombra, só a tela dos jogadores.

- [x] Com o painel "Paredes e luz" aberto, o mapa do mestre escurece o que os jogadores não veem, e acompanha tokens, portas e luzes na hora.
- [x] Painel em três passos: desenhar, escolher o que cada jogador vê (mapa inteiro, só o que o token enxerga, no escuro) e conferir, com "Ver a tela dos jogadores". Sem dono nenhum, a sombra aparece pelos olhos de um token.
- [x] "Treinar numa cena pronta": duas salas e quatro passos que dizem o que deve aparecer. Ao terminar, a cena e o mapa dela somem.
- [x] Publicar (25/12/2026).

## Etapa 15: a mesa sem internet (25/12/2026, pedido do usuário)

- [x] Se a internet do mestre cai, a mesa continua, e também abre ou recarrega sem internet no aparelho em que já foi usada. Aviso com o texto do usuário, para o mestre e para o jogador que caiu.
- [x] As mudanças nas fichas (token, ficha ao lado do mapa) e as rolagens ficam no aparelho e vão para a conta na volta, sem apagar o que o jogador mudou em outra parte da ficha.
- [x] Os jogadores voltam sozinhos; quem está na mesma rede do mestre pode nem cair.
- As regras do Firestore não mudaram.
- [x] Publicar (25/12/2026).
- [ ] Testar desligando a internet de verdade, no computador e no celular.

## Etapa 16: ajustes no celular (25/12/2026, pedido do usuário)

- [x] A distância da régua, das áreas e do token arrastado aparece acima do dedo (ou ao lado, no alto da tela), maior e sempre inteira na tela.
- [x] "Pôr" virou "Adicionar" no site todo; na lista de ameaças, no celular, fica só o "+".
- As regras do Firestore não mudaram.
- [x] Publicar (25/12/2026).

## Etapa 17: apontar com rastro e virar tokens (26/12/2026, pedido do usuário)

- [x] Ferramenta "Apontar" (X), para o mestre e os jogadores: um clique marca o lugar para todos, arrastar mostra o ponteiro com um rastro que some. Cada pessoa tem uma cor.
- [x] O sinal de segurar o clique, que já existia, ficou maior e mais visível.
- [x] Virar a imagem do token na horizontal (Shift+F) e na vertical (Shift+V): o mestre em qualquer token, um ou vários; o jogador nos que pode mover.
- [x] A barra de cima cabe em telas de 1000 a 1330 px e no celular com todos os botões (antes, em 1100 px, as duas partes se cobriam).
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 26/12/2026.

## Etapa 18: mapas animados (26/12/2026, pedido do usuário)

- [x] GIF, WebP e PNG animados valem como mapa e se mexem para todos, até 50 MB (vídeo MP4 e WebM já valiam). Antes, um GIF virava imagem parada.
- [x] A névoa e a visão continuam por cima; como no vídeo, o arquivo vai inteiro para os jogadores, e o painel avisa.
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 26/12/2026.

## Etapa 19: dados 3D com skins (26/12/2026, pedido do usuário)

- [x] Dados 3D (d2, d3, d4, d6, d8, d10, d12, d20 e d100) rolam na tela antes do resultado, na ficha, na campanha e na mesa. No teste, o que não vale fica apagado.
- [x] 12 aparências prontas, "Igual ao tema" e "Personalizado" (três cores e seis materiais).
- [x] Na mesa, todos veem os dados de quem rolou, com a aparência dele. Rolagem secreta continua só com o mestre.
- [x] Ligar e desligar por aparelho. Ligados, baixam uns 8 KB uma vez só; desligados, nada.
- As regras do Firestore não mudaram.
- [ ] Conferir num celular de verdade.
- [x] Publicar (só hosting): no ar em 26/12/2026.

## Etapa 20: telas mais fáceis no celular (26/12/2026, pedido do usuário)

- [x] Catálogo: busca e lista primeiro, com os livros recolhidos.
- [x] Celular: topo em uma linha (tema, conta e "Sair" num menu) e Vida, Sanidade e Esforço no alto de Combate, Poderes e Rituais.
- [x] Perícias: treinadas primeiro, busca, tocar no nome abre a descrição e tocar no resto da linha rola. O lápis abre a tabela para editar.
- [x] Botão "Rolar" grande nos ataques.
- [x] Escudo do Mestre no começo da página da campanha, com −5, −1, +1 e +5; imagem, tema e renomear nos três pontos.
- As regras do Firestore não mudaram.
- [x] Enviar as descrições das 28 perícias para a conta (26/12/2026).
- [x] Publicar (só hosting): no ar em 26/12/2026.

## Etapa 21: publicar sem o notebook (26/12/2026, pedido do usuário)

- [x] Fluxo "Publicar o site" no GitHub: testa, monta, publica e confere no ar, só quando mandado. Ver `ferramentas/publicar/LEIA-ME.md`.
- [ ] Ligar o GitHub ao Google (o usuário, uma vez só).
- [ ] Rodar o ensaio e a primeira publicação por ele.

## Etapa 22: dados no mapa, sons e metais (26/12/2026, pedido do usuário)

- [x] Dados 3D mais fáceis de achar no mapa: no celular do mestre, o botão Dados fica na barra, fora do menu; "Dados 3D", som e "Meus dados" vêm no alto do painel.
- [x] A iniciativa rolada pelo mestre também joga os dados, só na tela dele.
- [x] Som dos dados com o 3D ligado ou não, com botão de ligar e volume por aparelho. Nenhum arquivo é baixado.
- [x] Cinco dados de metal novos (Ouro, Cobre, Aço negro, Titânio e Carmesim), reflexo melhor nos metais e som de metal.
- [x] Virar o celular com os dados na tela não os estica mais.
- As regras do Firestore não mudaram.
- [ ] Conferir o som num celular de verdade.
- [x] Publicar (só hosting): no ar em 26/12/2026.

## Etapa 23: gasto automático de PE (26/12/2026, pedido do usuário)

- [x] Usar um ritual gasta o PE da forma escolhida e rola os dados dela; rituais sem dados também têm botão.
- [x] Habilidades com custo ganham o botão "Usar", com o custo do catálogo ou da descrição; dá para corrigir em "Editar" e para gastar outro valor.
- [x] Sem PE bastante, pergunta antes. Todo gasto tem "Desfazer". Com Determinação, gasta PD.
- [x] Modo teste, nos três pontos de Rituais e Habilidades: usar sem gastar, até fechar a ficha.
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 26/12/2026.

## Etapa 24: som próprio nos dados (26/12/2026, pedido do usuário)

- [x] Em "Meus dados", cada pessoa pode usar um arquivo de som do aparelho, a cada batida ou uma vez por jogada, com o 3D ligado ou não.
- [x] Na mesa, todos ouvem o som de quem rolou. Vai uma vez só para cada pessoa, com até 110 KB.
- As regras do Firestore não mudaram.
- [x] Skins com imagem: ver a Etapa 27.
- [x] Publicar, junto com a Etapa 27: no ar em 26/12/2026.

## Etapa 25: teste de Ocultismo ao conjurar (26/12/2026, pedido do usuário)

- [x] Opcional por ficha (aba Rituais) e por campanha: quando o mestre exige, vale para todas as fichas dela.
- [x] Ao usar um ritual, rola Ocultismo contra DT 20 + o custo; na falha, perde Sanidade igual ao custo, e 1 do máximo se falhar por 5 ou mais. Desfazer devolve tudo.
- [x] Rituais de Medo não têm teste: a perda é certa, como no livro.
- As regras do Firestore mudaram (`ritualTest` na campanha): publicar as regras **antes** do site.
- [x] Publicar (regras e hosting): no ar em 26/12/2026.

## Etapa 26: interlúdio, maldições e munição (26/12/2026, pedido do usuário)

- [x] Botão "Interlúdio" em Status: qualidade do descanso, ações, pratos e quanto recupera.
- [x] Bônus de Exercitar-se e Ler guardados em Status; "Usar" soma +1d6 ao próximo teste em que valem.
- [x] Maldições, modificações e itens amaldiçoados gastam o PE por um botão, no item e no ataque da arma.
- [x] Botão "Gastar munição", por cena, em Combate e Inventário.
- As regras do Firestore não mudaram nesta etapa.
- [x] Publicar (só hosting): no ar em 26/12/2026.

## Etapa 27: imagens nos dados e animações do d20 (26/12/2026, pedido do usuário)

- [x] Imagem em cada face ou no dado inteiro, à escolha, e uma imagem no lugar do 1 e outra no lugar do 20. Na mesa, todos veem.
- [x] No 20, "SUCESSO CRÍTICO!" (nove animações); no 1, "FALHA CRÍTICA..." (seis), cada uma com som. Cada dado tem as que combinam com ele, e dá para trocar por dado.
- [x] Arma que dá crítico com menos de 20: "CRÍTICO!", numa versão mais simples.
- [x] Um som para cada tipo de dado (15: sangue, osso, tumba, sino antigo, sussurro, água, ácido, moedas...), e qualquer um pode ser escolhido para qualquer dado.
- [x] No celular, o resultado da mesa aparece no alto quando um painel está aberto (ficava atrás dele).
- As regras do Firestore não mudaram nesta etapa.
- [x] Publicar: no ar em 26/12/2026.

## Etapa 28: símbolos originais dos elementos (26/12/2026, pedido do usuário)

- Os desenhos próprios dos cinco elementos deram lugar aos símbolos originais de Ordem Paranormal, das imagens que o usuário mandou, em todo o site: temas, fichas, rituais, poderes, catálogo, ameaças, afinidade, campanhas, mesa, avisos, ícone da aba e a animação "Círculo ritual" dos dados.
- O círculo em volta dos símbolos grandes também é o original, com as letras. Nos tamanhos pequenos o traço é mais grosso e Conhecimento tem menos letras.
- Medo passou a branco e Morte a cinza (no tema Medo, que é claro, Medo continua azul).
- [x] Publicar (só hosting), junto com as Etapas 24 e 27: no ar em 26/12/2026.

## Etapa 29: sons próprios nos críticos e dados salvos (26/12/2026, pedido do usuário)

- [x] Arquivo de som da pessoa, de até 5 segundos, para o sucesso crítico, o crítico da arma e a falha crítica. Na mesa, todos ouvem.
- [x] Salvar dados personalizados com nome (até 30, neste aparelho), com cores, imagens, sons e animações; mudar o nome, copiar e apagar.
- [x] O som próprio das batidas passou a ser de cada dado; o que já estava guardado ficou no dado em uso.
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 26/12/2026.

## Etapa 30: nome completo e recursos sempre à vista (26/12/2026, pedido do usuário)

- [x] Itens, ataques, poderes e rituais mostram o nome inteiro. Quando não cabe ao lado, as etiquetas e os botões descem para a linha de baixo.
- [x] Ao escrever, o nome vai até 60 letras: no máximo 3 linhas num celular de 360 px. Nomes maiores já salvos não são cortados.
- [x] No celular, Vida, Sanidade e Esforço no alto de todas as partes da ficha, menos Notas, com um botão para esconder e mostrar (fica guardado no aparelho).
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 26/12/2026.
- [x] A faixa saiu da parte Agente, onde repetia as barras.
- [x] Publicar a faixa sem repetição (só hosting), junto com as habilidades de classe: no ar em 26/12/2026.

## Etapa 31: habilidades de classe na rolagem (26/12/2026, pedido do usuário)

- [x] Combate: Ataque Especial em cada ataque, dividindo os bônus entre ataque e dano (Combatente) ou num lado só (Arcano), com Potência Máxima.
- [x] Perícias: Perito, Eclético e Engenhosidade (Especialista), Estudo Individual, Expansão de Repertório e Estudo Ampliado (Holista) e Conhecimento Aplicado.
- [x] O PE sai ao rolar, com "Desfazer"; o botão de rolar de sempre continua sem gastar.
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 26/12/2026.
- [x] O aviso e o histórico mostram quanto saiu no dado de Perito e no dos bônus do interlúdio.
- [x] Publicar o valor do dado extra (só hosting): no ar em 26/12/2026.

## Etapa 32: combate mais rápido na mesa (26/12/2026, pedido do usuário)

O usuário aprovou as seis melhorias, em três levas, cada uma mostrada a ele antes de publicar.

- [x] Leva 1: barra "Sua vez" para o jogador (alvo com um toque, ataques da ficha, "Terminar a minha vez").
- [x] Leva 1: acertou ou errou contra a Defesa, com as resistências das ameaças do catálogo; o mestre confirma.
- [x] Publicar a leva 1 (só hosting; as regras do Firestore não mudaram): no ar em 26/12/2026.
- [x] Leva 2: pedir iniciativa a todos (inimigos iguais juntos, surpreendidos) e cartão curto na vez do inimigo, com o alvo mais perto.
- [x] Leva 2: a Defesa conta as condições (desprevenido, caído, indefeso...).
- [x] Publicar a leva 2 (só hosting), em 26/12/2026.
- [x] Leva 3: dano em área com teste de resistência; atrasar, preparar, desempate, bloqueio, esquiva e contra-ataque.
- [x] Publicar a leva 3 (só hosting): no ar em 26/12/2026.

## Etapa 33: passar de nível (26/12/2026, pedido do usuário)

- [x] Botão "Passar de nível" na parte Agente da ficha: a pessoa escolhe o NEX, vê o que ele dá e passa só pelos passos que têm escolha.
- [x] Revisão com o que falta e os números de antes e depois. Avisa, mas não impede de subir. "Desfazer" depois.
- [x] Fichas do C.R.I.S.: classe e trilha lidas do texto, números à mão sobem só o que o nível dá, e o que parece faltar de antes é opcional.
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 26/12/2026.
- [x] O botão foi para junto dos dados do agente (Jogador, Trilha...): no celular, só aparece com eles abertos.
- [x] Publicar o botão no lugar novo (só hosting): no ar em 26/12/2026.

## Etapa 34: tipos de token e pastas dos documentos (27/12/2026, pedido do usuário)

- [x] Tokens separados em NPCs, Players e Inimigos, com pastas do mestre dentro de cada tipo; props e o que não tem tipo ficam em "Outros".
- [x] Pasta inteira muda de tipo; imagem de ficha entra em Players e modelo de ameaça em Inimigos.
- [x] Pastas também para os documentos (pistas, fotos, cartas).
- Tudo fica no aparelho do mestre e entra na cópia de segurança. As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 26/12/2026.

## Etapa 35: grade isométrica na mesa (27/12/2026, pedido do usuário)

- [x] Dois formatos novos no painel Grade: losango 2 por 1 e 30 graus, com "Alinhar à mão".
- [x] Tokens em pé sobre o losango, com os da frente tapando os de trás; opção "Deitado no chão" em cada um.
- [x] Encaixe, setas, régua, alcance dos ataques, áreas, auras, luz, visão, salas e pincel da névoa seguem os losangos.
- Tudo fica no aparelho do mestre. As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 26/12/2026, 22:25 (bb23314).

## Etapa 36: criaturas homebrew do mestre (27/12/2026, pedido do usuário)

- [x] "Minhas criaturas", no painel Token: criar do zero ou copiar uma ameaça dos livros e mudar. Imagem, PV, Defesa, tamanho, testes, atributos, resistências, presença perturbadora e anotações.
- [x] Ações separadas por tipo: padrão, movimento, completa, livre, reação e habilidade passiva, na criatura, no cartão do token e na vez do inimigo.
- [x] Salvas no aparelho do mestre, servem em todas as campanhas e entram na cópia de segurança. Mudar a salva muda também as que estão na cena.
- [x] O combate usa os testes e as resistências dela, como nas ameaças dos livros. Nada disso vai para os jogadores.
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 26/12/2026, 22:28 (1924a94).

## Etapa 37: teste de Presença Perturbadora (27/12/2026, pedido do usuário)

- [x] Ao adicionar ou revelar uma criatura, o mestre decide se pede o teste e a quem, com a DT e o dano dela já preenchidos.
- [x] Cada jogador recebe um botão com a DT e rola com os dados 3D só na tela dele; o resultado aparece para o mestre, na mesa e no Escudo.
- [x] Quem falha vê uma animação e perde tudo; quem passa perde metade. Sai da Sanidade ou, com Determinação, dos PD. O mestre pode devolver.
- [x] A resistência mental da ficha desconta da perda, também a que vem de um item com maldição (Escudo Mental).
- As regras do Firestore não mudaram.
- [x] Conferir a regra de PD com o PDF do Sobrevivendo ao Horror (29/12/2026, Etapa 49): quem usa PD tem dados de dano próprios.
- [x] Publicar (só hosting): no ar em 26/12/2026.

## Etapa 38: vários mapas na mesma cena e mapas de até 100 MB (27/12/2026, pedido do usuário)

- [x] "Adicionar ao lado" junta mapas (até 16) na mesma cena; cada um pode ser movido, girado, empilhado, mudado de tamanho ou tirado, levando junto tokens, paredes e o resto que está em cima dele.
- [x] Névoa, visão, luz e paredes valem no conjunto. Cenas e cópias antigas abrem como antes.
- [x] Mapa animado de até 100 MB (eram 50). Os jogadores veem quanto já chegou.
- [x] Envio mais rápido (pedido do usuário): o computador do mestre prepara uma versão mais leve do mapa animado, os jogadores já jogam sobre uma imagem parada enquanto ela chega, o que chegou fica no aparelho e continua de onde parou depois de uma queda. As figuras dos tokens não esperam o mapa.
- [x] "Mapas animados se mexem", em "Quem está na mesa" (pedido do usuário): o mestre desliga para todos e cada jogador, só no aparelho dele.
- Medido no navegador de teste, com um vídeo de 104 MB (18 MB na versão leve, feita em uns 8 s) e envio limitado: 4 jogadores a 50 Mbps, de 70 a 79 s para 9 a 18 s; 1 jogador a 10 Mbps, 28 s contando a preparação. O mapa parado aparece em menos de 1 s.
- As regras do Firestore não mudaram.
- [x] Consertado: "Rolar os que faltam" pedia dois cliques depois de digitar uma iniciativa.
- [x] Publicar (só hosting): no ar em 26/12/2026, 23:35 (7841f84).
- [ ] Testar um mapa pesado num celular de verdade e no iPhone.

## Etapa 39: névoa automática (27/12/2026, pedido do usuário)

- [x] "Névoa automática" lê o desenho do mapa e propõe as paredes e as portas. A conta é feita no aparelho do mestre, sem mandar o mapa a lugar nenhum e sem internet.
- [x] O mestre confere antes: mais ou menos paredes, portas fechadas, abertas ou vãos livres, e um toque tira o que não é parede. Desfazer volta tudo.
- [x] A névoa abre sozinha, pelo que o token de cada jogador enxerga, ou sala por sala, com um toque do mestre ("Sala", no painel Névoa).
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 27/12/2026, 00:14 (5111c2e).

## Etapa 40: recortar a foto no dado (27/12/2026, pedido do usuário)

- [x] Ao escolher a foto que cobre o dado, uma janela mostra a forma da face (o triângulo do d20) e a pessoa arrasta, aproxima e gira a foto antes de confirmar
- [x] O dado pronto aparece ao lado, em 3D, no d20, d12, d10, d8, d6 e d4, em cada face ou no dado inteiro
- [x] "Ajustar" abre de novo a mesma foto, de onde a pessoa parou; "Cancelar" não muda nada
- [x] No dado inteiro, a foto agora fica de frente para o maior número, que é o que aparece ao tirá-lo
- [x] Publicar (só hosting): no ar em 27/12/2026, 15:34 (1aadea8)

## Etapa 41: combate mais rápido, segunda parte (29/12/2026, pedido do usuário)

Escolha do usuário: "Tudo, na ordem das três levas", cada uma mostrada a ele antes de publicar.

- Leva 1, para o mestre:
  - [x] Crítico dos inimigos multiplica os dados de dano (antes só era destacado), com a margem do livro.
  - [x] Ataques ×2 e ×3 num toque, com um só "Tirar" no fim.
  - [x] Inimigos iguais agem juntos, cada um no personagem mais perto.
  - [x] O dano dos inimigos tem tipo e desconta as resistências escritas na ficha.
  - [x] Inimigo com 0 PV é pulado; personagem com 0 PV fica morrendo, com os três turnos contados.
  - [ ] Publicar a leva 1 (só hosting; as regras do Firestore não mudaram).
- Leva 2, para os jogadores:
  - [x] Ataque Especial e rituais na barra "Sua vez"; o aviso de PE não cobre os botões.
  - [x] Ritual com teste de resistência do alvo contra a DT da ficha.
  - [x] "Você é o próximo", com vibração.
  - [ ] Publicar a leva 2 (só hosting).
- Leva 3, regras do livro:
  - [x] Bônus e penalidades no ataque: flanquear, condições de quem ataca, atirar em quem está no corpo a corpo.
  - [x] Sangrando e Em chamas no começo da vez, aplicados num toque.
  - [ ] Publicar a leva 3 (só hosting).

## Etapa 42: correções de segurança (29/12/2026, pedido do usuário)

- [x] A mesa confia só na conta conferida pelas regras: ninguém mais mexe em ficha fingindo ser outra pessoa.
- [x] Apagar a campanha ou tirar alguém dela desliga as fichas; quem foi tirado não volta pelo convite antigo, e o mestre pode tirar alguém da mesa.
- [x] Fotos de endereços de fora não são mais carregadas, e o site só carrega o que está na lista dele.
- [x] App Check pronto e desligado, para proteger a cota grátis (falta a chave, no console).
- **As regras do Firestore mudaram**: publicar as regras primeiro e o site logo em seguida; depois, testar o login do Google.
- [ ] Publicar (regras e hosting).

## Etapa 43: site mais rápido (29/12/2026, pedido do usuário)

Medido em celular simulado (processador 4 vezes mais lento), nunca num aparelho de verdade.

- [x] Neblina da mesa: de 93% para 11% do processador do jogador, com o mesmo desenho.
- [x] Ficha na conta: seis toques seguidos na vida viram uma gravação só. O que faltava gravar ao fechar a página não se perde.
- [x] Voltar da ficha para a lista: de 1,3 s para 0,05 s (4G fraco).
- [x] Primeira visita: de 4,0 para 3,0 s no 4G fraco e de 1,45 para 0,94 s no 4G bom. Entrar direto na mesa continua em 4,5 s.
- [x] Biblioteca da mesa: reabrir com 400 imagens, de 7,8 s para 0,6 s até todas as miniaturas aparecerem. A primeira vez continua igual.
- As regras do Firestore não mudaram.
- [ ] Publicar (só hosting).
- [ ] Testar num celular de verdade.

## Etapa 44: poderes de trilha e outras habilidades automáticas (29/12/2026, pedido do usuário)

Pedido: "automatizações como o Ataque Furtivo de Infiltrador e coisas assim", para um dia ter todas as habilidades necessárias do jogo.

- [x] Leva 1, ataques: Ataque Furtivo, Assassinar, Técnica Secreta, Disparo Letal, Ataque Extra, Revidar e outros, escolhidos ao rolar; Técnica Letal, Mira de Elite, Balística Avançada e outros somam sozinhos.
- [x] Leva 2, perícias e defesa: 110%, Hacker, Saber é Poder, Gatuno, Reflexos Defensivos e outros.
- [x] Leva 3, rituais: Ampliar, Acelerar, Camuflar Ocultismo, Poder do Flagelo, Mestre e Especialista em Elemento, Ritual Predileto, Ritual Potente, Tatuagem Ritualística, Presença Poderosa.
- [x] Leva 4, cura e cena: Paramédico, Técnica Medicinal, Duro de Matar, Abraçar a Dor, Sentido Tático, Discurso Motivador, Encarar a Morte, Campo Protetor, Inquebrável e PE temporários.
- [x] Publicar (só hosting): no ar em 29/12/2026.
- [ ] Reenviar o programa ao Pixel: até lá, as fichas prontas do backup perdem os campos novos (`automatic`, `choice`, `favoriteWeapon`, `scene`).

Falta automatizar:

- Do livro básico, do Sobrevivendo ao Horror e dos Arquivos Secretos: ver a Etapa 50.
- Do Homebrews 1.1, por o texto deixar dúvida: Ataque Brutal, Caçador Primordial, Exército de um Homem, a Presença do Pente Amaldiçoado, as cartas do Cartomante e os invólucros do Xamã. O usuário decide como cada um funciona.
- Limites de uso (uma vez por rodada, por cena): a ficha só lembra.

## Etapa 45: fora do combate (29/12/2026, pedido do usuário: pesquisar e desenvolver melhorias)

A mesa ajudava muito no combate e quase nada na investigação, que é metade do jogo. Pesquisa: módulos de Ordem Paranormal e de sessão para o Foundry, extensões do Owlbear e novidades do Roll20.

- [x] Pedir teste de perícia: a cada um ou em grupo, com DT à vista ou escondida, ou por todos em segredo. Um toque rola pela ficha.
- [x] Cena de investigação em rodadas, com a urgência do livro: procurar pistas, facilitar, ajudar. O mestre só toca na DT.
- [x] Quadro do caso: pistas, pessoas, lugares e perguntas, com fotos e fios. Todos mexem, se o mestre deixar.
- [x] Contadores e cronômetros no alto do mapa, à vista de todos ou só do mestre.
- Título de cena e fala de personagem chegaram a ser feitos e saíram antes de publicar, a pedido do usuário.
- As regras do Firestore não mudaram.
- [ ] Publicar (só hosting), com o ok do usuário.
- [ ] Testar numa sessão de verdade.

## Próximo envio (29/12/2026): as Etapas 41 (levas 2 e 3) a 45 juntas

- [x] Seis PRs juntados e testados em conjunto (60, 62, 63, 64, 65 e 66).
- [ ] Publicar, com o ok do usuário e a mesa fechada: primeiro as regras do Firestore, logo depois o site.
- [ ] Testar o login do Google no site publicado, por causa da lista do que o site pode carregar.

## Etapa 46: testes nas anotações e quadro no jeito do Canva (29/12/2026, pedidos do usuário)

- [x] Testes prontos nas notas do mestre e nos pinos: um toque pede na hora do jogo.
- [x] Quadro do caso: todos adicionam, editam e apagam; imagens e PDF de qualquer um; texto, formas, cores, tamanho, giro, camadas, trancar, duplicar, alinhar sozinho, Desfazer e Refazer.
- As regras do Firestore não mudaram. Entrou a dependência `pdfjs-dist`, baixada só por quem abre um PDF.
- [ ] Publicar (só hosting), com o ok do usuário.
- [ ] Testar num celular de verdade.

## Etapa 47: tipos de luz nos tokens (29/12/2026, pedido do usuário)

- [x] "Emite luz" no cartão de qualquer token, com o tipo: vela, isqueiro, lamparina, tocha, luz do celular, lanterna e sinalizador. As distâncias são sugestões: o livro não traz.
- [x] Editar, criar e apagar tipos (distância, forma, largura do facho e cor), ou ajustar só num token.
- [x] A lanterna ilumina para um lado só, vira para onde o personagem anda e pode ser apontada pela bolinha amarela.
- [x] O jogador acende, apaga e aponta a própria luz; o tipo quem escolhe é o mestre.
- [x] As luzes paradas do mapa também usam os tipos.
- [x] Correções: num token pequeno na tela, arrastar mudava o tamanho dele; Ctrl+Z não valia logo depois de escolher numa lista.
- As regras do Firestore não mudaram.
- [x] Levas 4 a 6 publicadas em 30/12/2026, 01:48 (32fe34a).
- [x] Levas 7 e 8 publicadas em 30/12/2026, 02:28 (bed70ec).
- [ ] Testar numa sessão de verdade.

## Etapa 48: DTs dos rituais e conferência do catálogo (29/12/2026, pedido do usuário)

- [x] DT do teste de Ocultismo conferida com o Livro de Regras (p. 119 e 121), nos quatro círculos e nas três formas, agora com teste.
- [x] Os 82 rituais do Livro de Regras conferidos com o PDF (versão 1.2): elemento, círculo, custo das formas, dados, alcance, alvo, duração e resistência. Os +3 PE de Desacelerar Impacto passam para a forma discente, também nas fichas que já o têm.
- [x] Custos em PE dos poderes e das maldições do mesmo livro conferidos, sem erro.
- [x] Os 16 rituais do Sobrevivendo ao Horror (v1.3, p. 48 a 56) conferidos com o PDF, sem erro.
- [x] Os 9 rituais dos Arquivos Secretos conferidos com os PDFs (29/12/2026): Rajada Caótica, Capturar Momento, Backup e Vampirismo ganharam os dados que faltavam, e a execução de Passagem de Conhecimento Expandido é de 1 dia. Nenhum outro ritual para jogadores nos volumes 1 a 7, 9 e 11.
- Estudo da Conjuração Complexa (Sobrevivendo ao Horror, p. 114 a 118): a DT continua 20 + custo, e afinidade não dispensa o teste em nenhum dos dois livros, só os componentes. Ritual desconhecido: +5 na DT. Aprender em campo (p. 113): DT 20, 25, 30 e 35 por círculo.
- [x] As propostas foram para a Etapa 49. Afinidade: o usuário pediu para ignorar.
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 29/12/2026, 14:18 (325c617).

## Etapa 49: Determinação, conjuração complexa e aprender rituais (29/12/2026, pedido do usuário)

Regras do Sobrevivendo ao Horror (v1.3), p. 104 a 118. Opcionais: nada muda em quem não as liga.

- [x] Determinação: máximo de PD por classe, Presença e NEX; interlúdio; perdas de Sanidade saem dos PD. Arcano e Holista não estão no livro: proporção com as outras classes, escolha do Claude.
- [x] Presença Perturbadora: quem usa PD tem dados de dano próprios, rolados à parte, que o mestre pode mudar.
- [x] Teste de Ocultismo ao conjurar: catalisadores, Traçado Conjuratório, Olhar Sinistro, Valer-se do Caos, Parareligiosidade, habilidades de classe e ajuste à mão.
- [x] Conjuração complexa, opção da ficha: três etapas, materiais, componentes, ações extras, rituais guardados. Também na barra "Sua vez".
- [x] Ritual desconhecido, com desastre, em "Outras ações com rituais".
- [x] Aprender ritual no interlúdio, aba "Outros".
- [ ] Exigir a conjuração complexa pela campanha: o usuário prefere por ficha, por enquanto.
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting), com a Etapa 48: no ar em 29/12/2026, 14:18 (325c617).
- [x] Teste de Ocultismo e conjuração complexa numa parte fechada da aba Rituais, "Regras opcionais" (pedido do usuário, 29/12/2026).

## Etapa 50: Vida temporária, condições nos testes e mais habilidades (30/12/2026, pedidos do usuário)

- [x] Vida temporária na ficha, no Escudo e na mesa, e em todos os rituais que a dão (Tela de Ruído nos dois modos).
- [x] Leva 1: cerca de 50 poderes somam sozinhos (treinamento ou +2, Foco em Perícia, Vida, PE, carga, resistências). Em fichas antigas, só depois de conferir.
- [x] Leva 2: as condições marcadas descontam dos testes, e um toque desliga; Saúde Sobrenatural, Escapar da Morte, Sangue Vivo, Fôlego de Emergência, Placas Sanguinolentas e outros.
- [x] Leva 3: pagar por um bônus, trocar de perícia e rolar de novo depois de ver o resultado (O Sorriso, Poder da Fé, Afortunado...).
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 30/12/2026, 00:45 (907995b).
- [ ] Testar num celular de verdade.
- Faltam as levas 4 a 8 do estudo e os homebrews em dúvida da Etapa 44.

## Etapa 51: PE temporário (30/12/2026, pedido do usuário)

- [x] Campo pequeno junto do PE (ou dos PD, com Determinação), gasto primeiro, na ficha, no Escudo e na mesa. Dois tipos: até o fim da cena e até gastar.
- [x] Leitura Fria, Minha Teoria Absurda, Pergaminho da Pertinácia e o prato favorito do interlúdio (com Determinação) ligados; os outros poderes já estavam.
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 30/12/2026, 01:10 (d9dd34f).

## Etapa 52: Condições nos tokens e colinha (30/12/2026, pedido do usuário)

- [x] Um desenho para cada uma das 38 condições; o token mostra todas, sem nomes à vista, e o prazo em rodadas no canto do selo.
- [x] Colinha do que cada condição faz, conferida com o Livro de Regras (p. 90, 310 e 311): numa parte "Condições" do cartão que abre ao tocar no token, com as dele explicadas em cima e as outras, com busca, embaixo. Para o mestre e os jogadores; sem botão no menu da mesa (pedido do usuário).
- [x] Na ficha e no Escudo, tocar numa condição explica ela; o X tira.
- As regras do Firestore não mudaram.
- [x] Publicar (só hosting): no ar em 30/12/2026, 01:10 (d9dd34f).
- [ ] Testar num celular de verdade.

## Etapa 53: as levas 4 a 8 das automações (30/12/2026, pedido do usuário)

Livro de Regras, Sobrevivendo ao Horror e Arquivos Secretos. O usuário pediu tudo de madrugada, com publicação por partes; as escolhas de regra ficam aqui para ele rever.

- [x] Leva 4, itens: o item do catálogo em uso soma na perícia (dois na mesma perícia não somam), remédios, drogas, explosivos e outros efeitos de cena, usos por dia.
  - Só soma depois de "Usar"; fichas do C.R.I.S. não mudam. À mão: Defesa das proteções, −5 da proteção pesada e deslocamento.
- [x] Leva 5, ajudas pela mesa: Discurso Motivador, Resgate, Aura de Confiança, Inspirar Confiança, Tática de Abordagem e outras vão para a ficha do aliado escolhido.
  - Só em ficha com "Mestre pode editar". Estrategista, Oficial Comandante e Desafiar o Ego só avisam. O Desfazer fica no aviso do mestre.
- [x] Leva 6, descanso: meditar, manual operacional, municiar, drone de vigia, Terrores Noturnos, fabricar itens, folga entre missões e dados de tática; bônus guardados também no dano.
  - Folga: um 20 no dado só melhora quem passou nos dois testes. Os dados de tática ficam com quem planejou, e plano novo troca o que sobrou.
- [x] Leva 7, na mesa: perseguição, furtividade, visões de medo e, na ficha, os efeitos do medo (testes `tensao.mjs` e `medo.mjs`).
  - Perseguição: cada um escolhe a ação e o mestre rola a rodada de uma vez; quem não escolheu só corre. A DT não aparece para os jogadores. Atrapalhar usa a melhor entre Luta e Reflexos da vítima.
  - Uma cena por vez (perseguição ou furtividade). Visões de medo pedem o personagem no mapa, como a Presença Perturbadora.
  - O medo é opcional em cada ficha e só vale sem Determinação. A perda de atributo do Trauma e a duração em rodadas ficam como lembrete.
- [x] Leva 8, regras próprias: Sobrevivente, Possuído, Monstruoso, drones e os poderes simples que faltavam (teste `monstro.mjs`).
  - Monstruoso: a etapa, o experimento ou a escarificação do dia conta como feita; quem não fez desliga em "Somar sozinha". Os +1 e −1 permanentes de atributo são postos à mão. O que foi devorado fica em "Nesta cena" até tirar.
  - Trocar o atributo dos PE: "pode usar" só troca se for maior; "passa a usar" troca sempre.
  - Possuído: 3 pontos de possessão e mais 2 por poder paranormal; dormir recupera. As perícias do Conhecimento e os deslocamentos são à mão.
  - Drones: o tipo vem do nome do item ("Drone médico", "Drone utilitário (Crime)"); sem tipo, oferece todos. A ajuda fica ligada até o fim da cena.
  - Sobrevivente: mostra "Estágio N" e guarda NEX 5% por dentro; a criação começa no estágio 1. Ao virar outra classe, os PD sobem pela diferença entre as bases, também nas homebrew.
  - Cicatrizado tira 1 do máximo a cada uso; Fuga Obstinada dá uma falha a mais; Mácula Ritualística desconta só o custo básico do 1º círculo.
  - Continuam só como texto: contatos, identidades, Método Investigativo e o que depende de conversa com o mestre.
- As regras do Firestore não mudaram.
- [x] Levas 4 a 6 publicadas em 30/12/2026, 01:48 (32fe34a).
- [x] Levas 7 e 8 publicadas em 30/12/2026, 02:28 (bed70ec).

## Etapa 54: levas novas, propostas pelo Claude (30/12/2026)

Pedido do usuário: "Pense em mais levas de automação também para ir fazendo de madrugada com calma". As escolhas ficam aqui para ele rever.

- [x] Leva 9, perigos na ficha: 15 venenos, 5 doenças, quedas, fogo, fome, sono, frio, calor, sufocamento e armadilhas (teste `perigos.mjs`).
  - Dano de veneno sem tipo é perda de Vida, que resistência não segura; dano com tipo desconta as resistências da ficha.
  - Quem abre o perigo é a própria pessoa. As condições que vieram dele saem com ele.
  - Ricina: o primeiro teste decide (falhou, 4d6 por rodada até a cura; passou, 2d6 por 1d4+1 rodadas).
  - São lembretes: duração em rodadas de condição, deslocamento, lesão, vulnerabilidade e "vira ameaça" das doenças. A Vida máxima perdida soma até a cura.
- [x] Leva 10, cena de hacking e duração de baterias, regras opcionais (teste `hacking.mjs`).
  - A segurança é a DT de Hackear (15, 20, 25) ou à escolha. O andamento fica só no aparelho. Rastros cobertos valem para uma rolagem.
  - A bateria é opcional, dentro do cartão do item. Bateria Potente diminui o dado a cada dois usos.
- [x] Leva 11, usos das perícias com a DT pronta (testes `usos.mjs` e `ajudar.mjs`).
  - Testes opostos só rolam e dizem com o que comparar; quem decide é o mestre. Tratamento, Cuidados prolongados e Fintar dizem o que marcar, sem mudar a ficha do outro.
  - Primeiros socorros e Acalmar aumentam a DT em 5 por vez já feita: a ficha conta as suas, e as dos outros entram à mão. As marcas de Morrendo não são apagadas.
  - Plano de ação: quem ainda ia agir na rodada e passaria à frente de quem orientou fica logo depois dele, para não perder a vez.
- As regras do Firestore não mudaram.
- [x] Publicar as levas 9 a 11 (só hosting): no ar em 30/12/2026, 02:48 (574ab1a).
- [x] Leva 12, manobras de combate (testes `manobras.mjs` e `manobrasMesa.mjs`).
  - Na mesa, o teste do alvo é rolado sozinho e só o mestre vê. Ele pode trocar quem venceu, e nada muda no alvo sem um toque dele. Para criaturas, Luta é o melhor ataque de perto.
  - "Derrubar" por 5 ou mais empurra em linha reta; para outro lado, o mestre arrasta. Empurrar para em paredes e na beira do mapa.
  - Fintado fica desprevenido até a rodada seguinte: a mesa não conta "só contra o próximo ataque". Também não conta a distância da investida nem o dano no item quebrado.
  - Golpe de misericórdia mostra o d4 e o que ele quer dizer; ninguém morre sozinho.
- [x] Leva 13, veneno na arma e perigos na mesa (testes `veneno.mjs` e `perigoMesa.mjs`).
  - O veneno sai da arma no primeiro acerto ou no fim da cena. Fora da mesa, a pessoa toca em "Acertou: gastar". A ação padrão de passar o veneno e a compra dele não são contadas.
  - Veneno de ferimento só vale se o golpe tirar pelo menos 1 PV; o de contato, com qualquer acerto.
  - A mesa rola por todos, também pelos personagens; os jogadores só veem os testes dos personagens. O mestre pode trocar o resultado antes de aplicar.
  - Se a pessoa já rolou a rodada pela ficha, a mesa percebe e não tira de novo.
- [x] Leva 14, cobertura, camuflagem e dano massivo na mesa (teste `protecao.mjs`).
  - O mestre marca cobertura e camuflagem no cartão do ataque; a marca vale até o alvo sair do lugar e não é gravada. Quem ataca cego já entra com camuflagem total.
  - O d10 da camuflagem é rolado pela mesa, e só o mestre vê.
  - Dano massivo só para personagens dos jogadores, porque o texto do livro fala com eles; inimigos ficam de fora. A mesa rola a Fortitude, e o mestre pode trocar antes de confirmar.
  - A conta usa todo o dano que passou, também a parte que a vida temporária segurou.
- [x] Levas 12 a 14 publicadas em 30/12/2026, 08:37 (6d2828b).
- [x] Manobras numa aba própria no alto de Combate, ao lado de Ataques, e sem passar da largura do celular (pedido do usuário, 30/12/2026).

## Etapa 55: músicas na mesa e na ficha (30/12/2026)

Pedido do usuário: música tema em cada ficha e músicas do mestre na mesa, do aparelho, do YouTube ou do Spotify. Ele escolheu "Arquivos do aparelho, depois YouTube".

- [x] Listas de músicas, com passagem suave, música por cena e no combate, também com o grupo dividido (teste `musicas.mjs`).
- [x] Música tema da ficha com arquivo, tocada também na mesa pelo mestre, e botão para o Spotify (teste `tema.mjs`).
- [x] YouTube na mesa e na ficha.
- Escolhas do Claude, para ele rever:
  - A música da cena só troca quando a cena ou o combate mudam; a que o mestre põe à mão continua até a cena pedir outra.
  - A música inteira do tema fica no aparelho de quem escolheu; com a ficha vai um trecho de até 1 minuto. Num navegador que não comprime som, o trecho de um MP3 pode ficar menor.
  - O tema nunca começa sozinho na ficha. No acerto crítico, toca só o começo, 12 segundos, e só se o mestre ligar.
  - Tema do YouTube não toca na mesa pelo cartão do token: só o de arquivo.
  - Quem fecha o vídeo do YouTube na mesa deixa de ouvir, porque as regras deles não deixam tocar escondido.
- Falta conferir com o YouTube de verdade (os testes usam um de mentira) e num iPhone.
- As regras do Firestore não mudaram; a CSP ganhou o endereço do quadro do YouTube.
- [ ] Publicar (só hosting).

## Etapa 56: terminar as automações, levas 15 a 24 (30/12/2026, pedido do usuário)

O usuário escolheu "Todas, nesta ordem" para as levas 15 a 23; a 24 (homebrew) espera as respostas dele. Publicar só com o ok dele.

- [x] Leva 15, rituais que deixam algo somado, em você ou num aliado (testes `rituais.mjs` e `ajudar.mjs`). São 29.
  - Ao conjurar, a pessoa diz quem recebe, o atributo, a arma ou o elemento. Ao lado do mapa, os aliados no alcance aparecem na lista e o mestre grava na ficha deles, se ela deixar.
  - Conjurar de novo troca o efeito; em outra arma, valem os dois. A arma de um aliado é ele quem escolhe, em "Nesta cena"; até lá, vale em todas.
  - Amaldiçoar Arma não rola mais os dados ao conjurar: eles entram em cada ataque com a arma.
  - Armadura de Sangue só soma o que passar da proteção vestida. Aprimorar Mente em Presença sobe também a DT dos rituais; os PE não mudam.
  - Ódio Incontrolável verdadeiro: metade do dano físico, sem a resistência 5 junto.
  - Contato Paranormal dura um dia e não acaba com a cena. O dado entra no próximo teste, quando a pessoa pede.
  - Ficam só como lembrete: a modificação de Amaldiçoar Tecnologia, os −1d20 dos inimigos (Fortalecimento Sensorial), a imunidade a condições (Medo Tangível) e a perda do personagem (Martírio de Sangue).
- [x] Leva 16, rituais no alvo (23), sustentados, concentração e poderes (testes `alvo.mjs` e `sustentar.mjs`).
  - O ritual que faz algo além do dano abre um cartão só do mestre: ele confere em quem, a mesa rola a resistência e um toque aplica. O que dura volta sozinho no começo (ou no fim) da vez do alvo.
  - Um ritual sustentado por vez; conjurar outro acaba com o anterior (dois com Fluxo de Poder). "Manter" custa 1 PE no começo do turno; parar tira o efeito do alvo.
  - Criatura do mesmo elemento do ritual resiste com +2 dados; do elemento oprimido, −2.
  - Concentração: em Vontade, "Manter a concentração", com o custo do ritual ou o dano sofrido somado à DT.
  - Só lembretes: Reter Ritual de Combate (a regra opcional de reter não está no site), a imunidade a medo de Forças para Enfrentar e a Hesitação Forçada verdadeira.
- [x] Leva 17, ações da vez (teste `alvo.mjs`).
  - A barra "Sua vez" conta uma ação padrão e uma de movimento. Atacar, conjurar, manobrar e o primeiro passo descontam; tocar usa ou devolve. Nada é impedido.
  - Nove poderes dão ação a mais por "+ Ação". O que é uma vez por cena ou por rodada fica marcado e, repetido, só avisa. A marca da cena sai com "Fim da cena".
- [x] Leva 18, habilidades das 172 ameaças (teste `especiais.mjs`).
  - Na vez do inimigo e no cartão do token, cada habilidade tem o que usar: teste, dano, condição, cura e quantas vezes por cena. Só o mestre vê e confirma.
  - Policial e zumbi de sangue não têm habilidade com regra além dos ataques.
- [x] Leva 19, rituais de área (teste `area-ritual.mjs`). São 19.
  - Ao conjurar, o mestre recebe o círculo pronto no mapa, já com o tamanho certo, arrasta para o lugar e a mesa rola por quem está dentro.
  - A área que continua fica no mapa e volta sozinha na vez certa (de quem está dentro ou de quem conjurou). Parar de sustentar tira a área.
  - Os jogadores veem só o desenho; nome, DT e lembretes ficam com o mestre.
  - Capturar Momento explode por um botão no painel Área; Apagar as Luzes apaga as luzes dos tokens e do mapa que estão dentro.
  - Correção do Gabriel (31/12/2026): onde o livro fala em alvo ou inimigos, quem conjurou escolhe quem é afetado. Ele e o lado dele começam de fora em Tentáculos de Lodo, Purgatório, Presença do Medo, Capturar Momento e, na forma verdadeira, Fim Inevitável e Deflagração de Energia. Onde o livro diz "seres na área", a área pega todos.
  - Purgatório completo: o dano físico vale em dobro nos afetados, e quem tenta sair é segurado até o teste (teste `purgatorio.mjs`).
- [x] Leva 20, itens, selos e itens criados na hora (testes `itens-novos.mjs` e `itens-mesa.mjs`).
  - Granadas, armadilhas, taser, spray e outros 29 itens abrem na mesa a área ou o teste de quem foi atingido, só para o mestre.
  - Selos: criados no interlúdio (aba "Outros"), guardam o ritual. Quem conhece paga só o que a forma tem a mais; quem não conhece usa a normal, com teste. O selo se gasta mesmo na falha.
  - Improvisar, Preparado para Tudo, Achado Conveniente, Profissão Perigo e O Calor do Momento abrem o catálogo só com o que o livro deixa. O improvisado some com "Fim da cena".
  - Munição Jurada, Projétil de Lodo, Combustível de Sangue, Punhos Enraivecidos, Espelho Refletor e outros aparecem entre as opções ao rolar.
  - O item escolhido por Foco Gravitacional não ocupa espaço (antes estava em Traço de Inconsistência, por engano).
  - Só lembretes: as "uma vez por missão", o preço das maldições (Acostumado à Maldição) e o que a Dose d'A Praga dá.
- [x] Leva 21, investigação, medo e perseguição (teste `cenas.mjs`). São 13 habilidades.
  - Investigação ganhou, se o mestre marcar, as três ações e os eventos do Sobrevivendo ao Horror (2d6 por rodada). O mestre sorteia, e o que dá para rolar rola por todos.
  - Cada pessoa vê as habilidades dela dentro de "Habilidades", ou junto da ação em que valem. O mestre cobra os PE da ficha na hora.
  - Causalidade Fortuita e Esconderijo Desesperado contam sozinhas. Quem usa Sentido Premonitório vê o evento antes dos outros e paga 1 PE por rodada.
  - Estigmado: depois do teste de medo, a pessoa pode trocar a perda de Sanidade por Vida. Apego Angustiado não desmaia a 0 de Vida e perde 2 de Sanidade no fim de cada vez, na mesa.
  - Acolher o Terror só lembra que são duas vezes por sessão. O −1d20 da ação discreta também é lembrete.
- [x] Leva 22, aliados e reações (testes `emprestar.mjs` e `aliados.mjs`). São 17 habilidades e 5 rituais.
  - Habilidades, rituais e perícias de outra pessoa ficam na ficha só por um tempo, e saem no fim da cena ou no interlúdio.
  - Transfusão Vital, Dissipar Ritual, Canalizar o Medo, Teletransporte e Milagre Ionizante têm um passo depois de conjurados, no próprio cartão.
  - Dissipar mostra ao mestre os rituais ativos. Os que deixam bônus na ficha não guardam a DT: o mestre confere.
  - Só lembretes: Ruído de Comunicação, Sincronia Conectiva, Conexão Comunicativa, Vontade Sobre-humana e Xeque-Mate. Manipular Entropia rola o dado, e a pessoa troca à mão.
- [x] Leva 23, escolhas na criação e no nível (teste `aprender.mjs`): 30 habilidades que ensinam rituais, poderes ou proficiências.
  - Nas fichas que já existem, o cartão mostra o que falta e tem "Já está na ficha", porque o site não sabe o que foi escolhido antes.
  - Grimório: se o Intelecto subir, abre mais uma vaga (o livro não diz). O ritual lembra a ação completa, mas não a cobra.
  - Pré-requisito que falta é avisado e não impede.
  - Os rituais do homebrew que não estão no catálogo (Punho, Marca, Assembleia e Abismo do Medo, Fúria Mortal) ficam para a leva 24, com as respostas do Gabriel.
- [x] Leva 25, Arquivos Secretos completos (testes `arquivos.mjs`, `arquivos-mesa.mjs` e `criar.mjs`), pedido do Gabriel em 31/12/2026: "especialmente as origens".
  - Criação: as origens dos Arquivos Secretos trazem as perícias e o poder certos.
  - Volume 3 no catálogo, que tinha ficado de fora: trilha Performático, poderes, itens, as condições Apaixonado e Trêmulo e 18 ameaças com as habilidades delas.
  - Performático: o Ensaio é uma ação do interlúdio e vale até o próximo; Frase de Efeito só cobra no crítico.
  - Itens: lançador de granadas gasta a granada escolhida; a granada Dupla solta dois efeitos de uma vez, e o segundo não gasta outra. A Armadura de Guevara conta as semanas num botão. A Antena guarda um ritual por vez, sem prender PE. O Catalisador Sofisticado tem três dados por cena.
  - Rituais: os vasos do Vampirismo e a troca de corpo de Passagem de Conhecimento ficam somados na ficha, até tirar em "Nesta cena". Na forma que troca tudo, usar a ficha do corpo novo.
  - Só lembretes: Acostumado à Maldição e Fruto da Ambição.
  - Regras opcionais de fora, à espera de alguém usar: veículos, Paixão, reter ritual e limite de dados.
- [ ] Leva 24, homebrew: espera as respostas do Gabriel.
