# Plano de melhorias (Etapa 6, iniciado em 17/12/2026)

Com as Etapas 0 a 5 prontas e o site no ar em https://marcadosui.web.app, esta etapa melhora o site sem pôr em risco as fichas do grupo nem as cotas grátis do Firebase. Ela é dividida em **frentes**. Cada frente é uma sessão própria, aberta pela sessão mestre **Melhorias**, que coordena a ordem, evita que duas sessões mexam nos mesmos arquivos ao mesmo tempo e junta o trabalho quando o usuário pedir.

## Regras para todas as frentes

- Ler antes `CLAUDE.md`, `PLANO.md` e este arquivo. Seguir as convenções de lá: pt-BR, tokens de `src/app.css`, textos para quem não é da área, valores derivados nunca salvos.
- **Começar propondo.** Cada frente abre com uma lista curta de propostas priorizadas, com esforço e ganho de cada uma, e espera o usuário escolher antes de programar o que for grande ou mudar o jeito de usar o site.
- **Cotas do plano Spark** (50 mil leituras, 20 mil gravações e 20 mil exclusões por dia; 10 GB/mês de hospedagem): nenhuma mudança pode aumentar as leituras por pessoa sem medir antes. Ao mudar o formato do documento, rodar `npm run test:backup` (backup do Pixel).
- **Direitos autorais:** nada de texto dos livros, nem de código, imagens ou logo de outros sites, nem da base do C.R.I.S. A análise de concorrentes só descreve funções com palavras próprias.
- **Antes de cada commit**, sem erros: `npm run check`, `npm test` e `npm run build`. Quando mexer em `firestore.rules`, rodar também `npm run test:regras` e atualizar `acesso.ts`.
- **Sem merge na `main` e sem deploy** (`firebase deploy`) sem o usuário pedir. Nada de testar com dados reais do grupo sem avisar; usar os emuladores (`npm run emuladores` + `npm run dev:emulador`).
- Ao terminar, registrar o que foi feito na seção da frente, abaixo.

## Frentes

### M1. Performance (medir antes de otimizar)
Situação hoje:
- O pacote principal tem 445 KB (126 KB comprimido). O catálogo inteiro provavelmente está dentro dele.
- O Firebase vem em pedaços separados (~590 KB) e só carrega no modo "Na conta".

Itens:
- **Medir:**
  - Lighthouse em celular (site publicado e build local);
  - tempo até a ficha abrir;
  - leituras do Firestore por ação: abrir a lista, abrir uma ficha, uma sessão de campanha com 11 pessoas e o log ao vivo.
- **Carregamento:** carregar o catálogo e a janela do catálogo só quando forem abertos (`import()` dinâmico); ver se o Zod e as tabelas pesam no início; pré-carregar o Firebase só para quem já está logado.
- **Leituras do Firestore:** cache local persistente do Firestore (`persistentLocalCache`) para não reler fichas e imagens que não mudaram; conferir que os `onSnapshot` são desligados ao sair da página; imagens carregadas só quando aparecem na tela.
- **Gravações:** conferir que o salvamento automático (400 ms) não grava várias vezes a mesma versão; juntar gravações no Escudo do Mestre.
- **Telas:** listas longas (inventário, catálogo com centenas de entradas) e re-render da ficha a cada tecla.
- **Pronto quando:** existe um relatório antes/depois em `docs/performance.md`, com números, e as melhorias aprovadas foram feitas.

### M2. Qualidade de vida
Propostas iniciais, que a frente M4 complementa:
- **Recuperar o que foi apagado:** "Desfazer" por alguns segundos depois de apagar ficha, item, ataque ou ritual; lixeira de 7 dias no modo local.
- **Na mesa:**
  - botões de descanso e interlúdio (recuperar PE/PV/SAN conforme a regra) e "subir de NEX", com um assistente que mostra o que muda;
  - condições com efeito visível, como penalidades aplicadas e lembradas na rolagem;
  - rolagens favoritas e fixadas no topo da ficha.
- **Log:** filtrar por pessoa e por tipo, rolar de novo a partir do log e mostrar a conta da rolagem por extenso.
- **Atalhos de teclado** para rolar e trocar de aba; busca rápida na ficha.
- **App instalável (PWA):** ícone na tela inicial do celular e abertura sem internet no modo "Neste aparelho".
- **Avisos claros:** sem internet, com o limite de fichas e quando há uma versão nova do site, com um botão para atualizar.
- **Pronto quando:** as propostas escolhidas pelo usuário estão feitas, com testes nas funções puras.

### M3. Interface (UI)
- **Revisão visual completa** com a habilidade `unslop`, mantendo a identidade própria: tema escuro, destaque verde-azulado, sem o roxo do C.R.I.S.
- **Celular primeiro:** a ficha inteira usável com uma mão; o Escudo do Mestre legível num tablet.
- **Acessibilidade:** contraste, foco visível, rótulos para leitor de tela, áreas de toque de 44 px e respeito a "reduzir movimento".
- **Estados vazios e primeiros passos:** guiar quem entra pela primeira vez (entrar, abrir a ficha recebida, entrar na campanha).
- **Coerência:** espaçamentos, ícones, botões e janelas iguais em todas as páginas; nome **CRAP Ordem Paranormal** e um ícone próprio (favicon e ícone do app instalável).
- **Pronto quando:** existem capturas antes/depois (computador e celular) em `docs/ui/` e a revisão foi aprovada pelo usuário.

### M4. Análise de concorrentes (só pesquisa, sem código)
- **Quem olhar:**
  - fichas e ferramentas de Ordem Paranormal feitas pela comunidade;
  - o próprio C.R.I.S., pelo `Contexto.md`;
  - ferramentas gerais de RPG: fichas digitais, mesas virtuais e apps de dados, como D&D Beyond, Roll20, Foundry, Owlbear Rodeo e Demiplane.
- **Para cada um:** o que faz bem, o que falta, ideias que servem para um grupo de 11 pessoas e custo estimado de cada ideia no nosso site.
- **Resultado:** `docs/analise-concorrentes.md` com uma lista priorizada (impacto × esforço), separada por frente (M2, M3, M6, M7), para alimentar as outras sessões.
- Só leitura na web; descrever com palavras próprias, sem copiar textos, imagens ou código.

### M5. Testes em massa
- **Testes por propriedade** (`fast-check`) para `dados.ts`, `calculos.ts`, o esquema, a importação e exportação, o conversor do C.R.I.S. e `nuvemMapeamento.ts`. Exemplos: exportar e importar devolve o mesmo agente; nenhum cálculo dá `NaN`; o resultado da rolagem fica sempre dentro do intervalo possível.
- **Fichas geradas aos milhares:** fichas aleatórias válidas e "quase válidas" (campos faltando, tipos errados, textos enormes, imagens grandes) para testar a importação, o limite de 1 MiB e as mensagens de erro.
- **Testes de ponta a ponta (Playwright) nos emuladores:**
  - criar ficha, rolar, importar do C.R.I.S.;
  - campanha com mestre e jogador em duas janelas, com convite, log ao vivo, Escudo e rolagem secreta;
  - copiar entre "Neste aparelho" e "Na conta".
- **Carga nos emuladores:** 11 pessoas rolando ao mesmo tempo, conferindo o limite do log (30) e contando leituras e gravações para comparar com as cotas.
- **Telas:** capturas em celular e computador para pegar páginas quebradas.
- Um comando `npm run test:tudo` e instruções no `CLAUDE.md`.
- **Pronto quando:** os testes rodam com um comando, sem depender de dados reais, e o que quebrar vira correção ou item da lista.

### M6. Mais conteúdo no catálogo
- **Corrigir:** os custos em PE dos poderes (extraídos de forma heurística) e a Lente de Revelação (pendências da Etapa 2b), com a ajuda do usuário na mesa.
- **Completar:** antes, perguntar ao usuário quais livros e suplementos ele tem em PDF.
  - origens, trilhas e poderes de trilha, se ainda não estiverem;
  - itens e modificações que faltarem;
  - rituais de outros suplementos;
  - ameaças para o Escudo do Mestre, **só dados de regra digitados a partir dos livros, nunca da base do C.R.I.S.**
- Só dados de regra + livro/página, como hoje. Testes que conferem que toda entrada é válida e sem repetição.
- **Pronto quando:** o conteúdo novo está no catálogo com a referência do livro e os testes passam.
- **Feito (17/12/2026, branch `claude/happy-hopper-7c9e93`):**
  - Custos em PE conferidos no PDF (298 de 303 poderes achados pelo nome; 13 custos que faltavam, Paramédico 1→2 PE, 3 custos retirados). Lente de Revelação: o livro não diz a categoria, vale a regra geral (+I); entrou o efeito de 1 PE.
  - Livros que o usuário tem: Livro de Regras, Sobrevivendo ao Horror e os Arquivos Secretos #1 a #11 (sempre a versão mais nova do PDF). A #3 só traz HQ e trilha sonora, a #8 está em arquivos com senha e a #10 é o playtest do Ordem 2 (outro sistema): ficaram de fora.
  - Novos livros em `LIVROS`: `as01`, `as02`, `as04`, `as05`, `as06`, `as07`, `as09`, `as11` (mudança mínima em `tipos.ts`, em commits separados). Dados em arquivos próprios (`*-arquivos.ts`), somados às listas que já existiam, sem mexer em `index.ts` nem na interface.
  - Entradas novas: **106 poderes** (14 de origem, 35 de classe, 28 de trilha em 7 trilhas, 14 gerais, 15 paranormais; #1: 19, #4: 21, #5: 26, #6: 15, #7: 10, #9: 14, #11: 1); **9 rituais** (#1: 2, #2: 4, #4: 1, #6: 1, #7: 1); **50 itens** (#1: 6, #2: 15, #4: 4, #5: 6, #6: 3, #7: 5, #9: 11); **15 modificações e maldições** (#4: 3, #6: 4, #9: 8); **172 ameaças** (Livro de Regras: 66, Sobrevivendo ao Horror: 30, #1: 11, #2: 23, #4: 4, #5: 10, #6: 11, #7: 9, #9: 8).
  - Ameaças: tipo `AmeacaCatalogo` em `tipos.ts` e dados em `src/lib/catalogo/ameacas.ts` (`AMEACAS`), sem interface. Extraídas dos PDFs e revisadas à mão; nas páginas com várias fichas (bandidos, animais) os ataques ficaram de fora.
  - Testes: forma de cada entrada, nada repetido no mesmo livro, prefixo do id dos Arquivos Secretos, contagem de ameaças por livro.
  - Limites que ficaram: rituais de dois elementos estão como "Varia" (o par está num comentário); a execução "1 dia" não existe na ficha (Passagem de Conhecimento Expandido ficou como Completa); armas amaldiçoadas não levam os números de arma; Transmissão (#5) é elemento novo e não está na lista de elementos da ficha.

### M7. Catálogos não oficiais criados pelo usuário
Ideia: qualquer pessoa cria um **pacote de conteúdo** (rituais, itens, poderes, modificações e, se a M6 trouxer, ameaças) e o usa no catálogo como os oficiais, marcado como "não oficial". O homebrew de hoje (Arcano e Holista) vira o primeiro pacote.
- **Formato:** um arquivo de pacote com nome, autor, versão e entradas, validado por um esquema Zod (o mesmo do catálogo interno). Abrir e baixar o arquivo como as fichas ("Abrir arquivo", "Baixar cópia").
- **Editor no site:** formulários para criar e editar entradas, reaproveitando os formulários de habilidade, ritual e item, com pré-visualização de como a entrada aparece no catálogo.
- **Onde fica:**
  - "Neste aparelho" no IndexedDB;
  - "Na conta" em `catalogos/{id}` (dono, nome, entradas; limite de tamanho por causa do 1 MiB e de quantidade por pessoa, como nas fichas);
  - o mestre pode **ligar um pacote na campanha**, e aí ele aparece para todos os jogadores dela.
- **Regras do Firestore** novas, com testes no emulador e espelho em `acesso.ts`; o backup do Pixel passa a incluir `catalogos`.
- **Na janela do catálogo:** liga e desliga cada pacote; etiqueta "não oficial" com o nome do autor; entrada adicionada à ficha guarda a origem (pacote e versão).
- **Segurança:** só texto, sem HTML; tamanhos máximos; o esquema recusa o que não reconhece.
- **Pronto quando:** dá para criar um pacote, usar na ficha, compartilhar na campanha e restaurar do backup, com testes e regras publicáveis (o deploy das regras só com o usuário).

## Ordem sugerida (a sessão mestre decide e ajusta)

1. **Onda 1, em paralelo:** M4 Concorrentes (só lê), M5 Testes (rede de segurança para as outras frentes), M1 Performance (primeiro só medição) e M6 Conteúdo (só arquivos de dados do catálogo).
2. **Onda 2, depois da M4:** M2 Qualidade de vida e M3 Interface. As duas mexem nos mesmos componentes: rodar uma de cada vez, ou dividir os arquivos de forma explícita.
3. **Onda 3, depois da M6:** M7 Catálogos do usuário (mexe em `src/lib/catalogo/index.ts`, `tipos.ts`, `Catalogo.svelte`, regras e backup).

Cada frente trabalha no próprio branch. A sessão mestre confere o resultado de cada uma, aponta conflitos e só junta na `main` quando o usuário pedir.

## Situação das frentes

- M1 Performance: não iniciada.
- M2 Qualidade de vida: não iniciada.
- M3 Interface: não iniciada.
- M4 Concorrentes: não iniciada.
- M5 Testes em massa: não iniciada.
- M6 Conteúdo do catálogo: feita em 17/12/2026 (branch `claude/happy-hopper-7c9e93`, sem merge): custos em PE e Lente conferidos, Arquivos Secretos no catálogo e 172 ameaças (só dados).
- M7 Catálogos do usuário: não iniciada.
