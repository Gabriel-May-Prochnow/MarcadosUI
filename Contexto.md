# Contexto: ficha de agente digital de Ordem Paranormal

Estudo da página de ficha de agente do site C.R.I.S. (crisordemparanormal.com, rota `/agente/<id>`), feito em 15/12/2026. Primeira parte sem login (só leitura); segunda parte logado na conta do próprio dono da ficha (seção 8), sem salvar edições, apagar ou criar nada. Objetivo: servir de base para construir uma ficha própria parecida, sem copiar logo, imagens nem código do site.

> Tudo abaixo descreve estrutura e comportamento observados na tela. Onde algo é dedução minha, está marcado como **(inferido)**.

---

## 1. Visão geral

- É uma **SPA em JavaScript**: o HTML inicial só traz o `<head>` (título "C.R.I.S. - Ordem Paranormal", descrição, `theme-color` roxo `#A347FF`, tag do Google AdSense). Todo o conteúdo é montado no navegador depois do carregamento.
- A URL da ficha usa um ID alfanumérico de 20 caracteres (ex.: `QZjwY4bCBnlZqzrNavNJ`), que é o formato padrão de ID automático do Firestore. **Confirmado:** o login é Firebase Auth com conta Google (o pop-up de login passa pelo handler `cris-ordem-paranormal.firebaseapp.com/__/auth/handler`). O banco em si (Firestore) continua **inferido**.
- Ficha aberta por quem não é dono = **modo somente leitura**: todos os inputs e seletores vêm `disabled`, mas abas, expansão de itens e log continuam funcionando.
- A ficha pertence a uma **campanha** (aparece "Campanha: <nome>") e tem um **log de rolagens compartilhado** da campanha.
- Existe um seletor de **versão de regras** ("Alterar versão da ficha", com selo "Sobrevivendo ao Horror"), ou seja, a mesma ficha pode ser exibida com regras do livro base ou do suplemento.

### Navegação do site (cabeçalho)
Logo + menu: **Agentes**, **Campanhas**, **Ameaças**, **Homebrew**, **Patente** (link externo para financiamento coletivo) e botão **LOGIN**. Abaixo do cabeçalho, uma linha fina em gradiente arco-íris.

---

## 2. Layout (desktop ~1440px)

Três colunas sobre fundo quase preto (#121212 aprox.), texto branco, fonte sem serifa (estilo Roboto).

| Coluna esquerda | Coluna do meio | Coluna direita |
|---|---|---|
| Cabeçalho do personagem (foto, Personagem, Origem) | Jogador, Classe | Botão de log + nome da campanha |
| Pentágono de atributos | Tabela de **Perícias** | Abas: Combate, Habilidades, Rituais, Inventário, Descrição |
| NEX, PE/turno, Deslocamento | | |
| Barras de Vida, Sanidade, Esforço | | |
| Defesa, Bloqueio, Esquiva | | |
| Proteção, Resistências, Proficiências | | |

**Mobile (~600px):** vira uma coluna só, com menu hambúrguer no topo e dois botões flutuantes no canto inferior direito (log/chat e um botão de grade para alternar seções **(inferido)**).

Campos de texto do cabeçalho são "linha sublinhada" (input sem borda, só border-bottom). Rótulos pequenos em caixa alta e cinza.

---

## 3. Seções e campos

### 3.1 Identificação
- Foto do agente (botão quadrado; no modo dono provavelmente abre upload).
- `Personagem`, `Jogador`, `Origem`, `Classe` (texto livre; a classe aceita trilha, ex. "Ocultista/Monstruoso (Sangue)").
- `Campanha` (vínculo, só exibição).

### 3.2 Atributos
Pentágono ilustrado com 5 círculos: **AGI** (topo), **FOR** (esquerda), **INT** (direita), **PRE** (baixo esq.), **VIG** (baixo dir.), e "ATRIBUTOS" no centro. Cada valor é um botão (no modo dono, clicar provavelmente edita ou rola o atributo **(inferido)**). Valores inteiros, normalmente 0 a 5 (a ficha estudada tinha FOR 9, então não há trava rígida).

### 3.3 Status
- **NEX**: dropdown de 5% em 5% até 95%, mais 99%.
- **PE / TURNO**: número (= NEX ÷ 5; 70% → 14).
- **Deslocamento**: dois números, metros e quadrados (9 m / 6 q; 1 q = 1,5 m).
- **Vida, Sanidade, Esforço**: barras horizontais coloridas (vermelho, roxo, laranja) com "atual / máximo" no centro e quatro botões: `«` `‹` à esquerda (diminuir muito / diminuir 1) e `›` `»` à direita (aumentar 1 / aumentar muito). A parte preenchida da barra é proporcional a atual/máximo. Atual e máximo são inputs numéricos.

### 3.4 Defesa
- Escudo com o total.
- Fórmula visível na tela: `DEFESA = 10 + AGI + [Equip.] + [Outros]` (Equip. e Outros são inputs).
- **Bloqueio** e **Esquiva**: números ao lado.
- Campos de texto livre: **Proteção**, **Resistências**, **Proficiências**.

### 3.5 Perícias (tabela)
Colunas: `[ícone d20 rolar]` | **Perícia** | **Dados** (atributo entre parênteses, com dropdown AGI/FOR/INT/PRE/VIG) | **Bônus** (calculado, entre parênteses) | **Treino** (dropdown 0/5/10/15) | **Outros** (input numérico).

28 perícias, cada uma com atributo padrão:

| Perícia | Attr | Perícia | Attr |
|---|---|---|---|
| Acrobacia+ | AGI | Intimidação | PRE |
| Adestramento* | PRE | Intuição | PRE |
| Artes* | PRE | Investigação | INT |
| Atletismo | FOR | Luta | FOR |
| Atualidades | INT | Medicina | INT |
| Ciências* | INT | Ocultismo* | INT |
| Crime*+ | AGI | Percepção | PRE |
| Diplomacia | PRE | Pilotagem* | AGI |
| Enganação | PRE | Pontaria | AGI |
| Fortitude | VIG | Profissão* | INT |
| Furtividade+ | AGI | Reflexos | AGI |
| Iniciativa | AGI | Religião* | PRE |
| | | Sobrevivência | INT |
| | | Tática* | INT |
| | | Tecnologia* | INT |
| | | Vontade | PRE |

Legenda no rodapé: `+ Penalidade de carga.` `* Somente treinada.`

**Cor da linha pelo grau de treino:** branco = 0 (destreinado), verde = 5 (treinado), laranja = 15 (expert). O valor 10 (veterano) tem cor própria, não observada nesta ficha.

### 3.6 Aba COMBATE
- Campo "Filtrar ataques".
- Campo "Rolar dados" com botão d20 (rolagem livre por expressão, ex. `2d6+3`).
- Lista de ataques em cards: nome, `Dano: 1d12`, `Crítico: x2`, botão rolar. Expandindo ("ver mais"): `Ataque Bônus`, `Tipo de Dano` (Corte, etc.), `Alcance`, `Perícia` (ex. Luta), `Atributo Dano` (ex. Força).

### 3.7 Aba HABILIDADES
- "Filtrar habilidades".
- Lista de cards recolhíveis: título (o jogador usa o próprio título para ordenar, ex. "NEX 40% - ..."), ícone opcional de **automação** (indica que a habilidade altera números da ficha automaticamente). Expandindo: tag/elemento (ex. "SANGUE") e parágrafos de descrição.
- Exemplo de automação confirmado: um poder que dá +2 PV por NEX já entra somado no PV máximo.

### 3.8 Aba RITUAIS
- "Filtrar rituais" e campo **DT DE RITUAIS** (número).
- Cards de ritual: nome. Se o ritual tem dano/cura, o card mostra direto as fórmulas por forma: **NORMAL**, **DISCENTE**, **VERDADEIRO**, cada uma com botão rolar (ex. 3d8+3 / 5d8+5 / 7d8+7).
- Expandindo: cabeçalho `ELEMENTO CÍRCULO` (ex. "MORTE 1"), `Execução`, `Alcance`, `Alvo`, `Duração` (e Resistência quando houver), ícone do elemento, descrição e parágrafos "Discente (+X PE): ..." / "Verdadeiro (+Y PE): ...".

### 3.9 Aba INVENTÁRIO
- "Filtrar itens".
- **Pontos de Prestígio** (número) e **Patente** (dropdown: Mundano, Recruta, Operador, Agente especial, Oficial de operações, Agente de elite).
- **Limite de itens** por categoria I, II, III, IV (4 inputs) e **No inventário** (contagem atual por categoria, calculada).
- **Limite de crédito** (dropdown: Baixo, Médio, Alto, Ilimitado).
- **Carga máx.**: atual / máximo (ex. 35 / 45).
- Lista de itens: nome (com "(x3)" para quantidade), `Categoria` (0, I a IV) e `Espaços`; armas mostram Dano e Crítico e têm botão **equipar** (equipar provavelmente cria/ativa o ataque na aba Combate **(inferido)**). Expandindo: grupo (ex. "Armas Simples - Corpo a Corpo - Leve"), Categoria, Tipo, Espaços e descrição.

### 3.10 Aba DESCRIÇÃO
Cinco textareas com placeholder:
- **Anotações** ("Anotações pessoais do agente...")
- **Aparência** ("Nome, gênero, idade, descrição física...")
- **Personalidade** ("Traços marcantes, opiniões, ideais...")
- **Histórico** ("Infância, relação com a família, contato com o Paranormal...")
- **Objetivo** ("Por que ele faz parte da Ordem? Porque luta contra o Outro Lado?")

### 3.11 Log de rolagens ("Resultados")
Painel lateral aberto pelo botão ao lado da campanha, com botão fechar. Mostra rolagens de **todos os personagens da campanha**, mais recentes no fim. Cada entrada:
- Nome do personagem que rolou + data/hora (dd/mm/aa hh:mm).
- **Perícia**: ícone d20, nome, dados entre colchetes e total. Ex.: `[11, 7d, 2d, 9d]+22 = 33`. Dados com sufixo **"d" = descartados**; o sem sufixo é o mantido.
- **Ataque**: nome da arma e dois números grandes, **ATAQUE** e **DANO**.

---

## 4. Regras e cálculos (conferidos com os números da ficha)

| Valor | Fórmula | Conferência na ficha |
|---|---|---|
| Bônus da perícia | `treino + outros` | Vontade 15 + 10 = 25; Ocultismo 15 + 4 = 19 |
| Dados da perícia | nº de d20 = valor do atributo escolhido; fica o maior. Atributo 0 = rola 2d20 e fica o menor (regra do livro) | log mostra pool de d20 com descartes |
| PE por turno | `NEX / 5` | 70% → 14 |
| Defesa | `10 + AGI + equip + outros` | 10 + 0 + 0 + 0 = 10 |
| Bloqueio | bônus de Fortitude | 15 |
| Esquiva | bônus de Reflexos, mínimo 0 **(inferido)** | Reflexos −5 → 0 |
| Carga máxima | `FOR × 5` (mín. 2 com FOR 0, regra do livro) | FOR 9 → 45 |
| Carga atual | soma dos `espaços` dos itens | 35 |
| Limite de itens | por patente (Oficial de operações = 3/3/2/1) | 3 / 3 / 2 / 1 |
| Deslocamento | metros e `metros / 1,5` em quadrados | 9 m / 6 q |
| Nível | `NEX / 5` (70% = nível 14) | |

**PV, SAN e PE por classe (livro base):**

| Classe | PV inicial | PV por NEX | PE inicial | PE por NEX | SAN inicial | SAN por NEX |
|---|---|---|---|---|---|---|
| Combatente | 20 + VIG | 4 + VIG | 2 + PRE | 2 + PRE | 12 | 3 |
| Especialista | 16 + VIG | 3 + VIG | 3 + PRE | 3 + PRE | 16 | 4 |
| Ocultista | 12 + VIG | 2 + VIG | 4 + PRE | 4 + PRE | 20 | 5 |

Conferência (Ocultista, VIG 3, NEX 70% = 14 níveis): PV = 15 + 13 × 5 = 80, + 28 do poder automatizado (+2 por NEX) = **108** ✔. SAN = 20 + 13 × 5 = **85** ✔.
O Esforço máximo da ficha (182) **não bate** com a fórmula base de PE, então o máximo é editável à mão e/ou recebe bônus de habilidades/versão "Sobrevivendo ao Horror".

- **DT de rituais** pela regra base = `10 + limite de PE + PRE`, mas o campo da ficha mostra um valor maior, então ele também aceita valor manual.
- **Ataque**: d20 pela perícia da arma (Luta/Pontaria) + bônus da perícia + "Ataque Bônus". **Dano**: dados da arma + atributo de dano (FOR em corpo a corpo). **Crítico**: margem (20 por padrão) e multiplicador (x2, x3) multiplica os dados de dano.
- **Rituais**: custo base por círculo (1º = 1 PE, 2º = 3, 3º = 6, 4º = 10) e formas Discente/Verdadeiro com custo extra.

---

## 5. Modelo de dados sugerido (meu, não é o do site)

```json
{
  "id": "auto",
  "ownerId": "uid",
  "campaignId": "opcional",
  "ruleVersion": "base | sobrevivendo",
  "info": { "name": "", "player": "", "origin": "", "class": "", "track": "", "photoUrl": "" },
  "attributes": { "AGI": 1, "FOR": 1, "INT": 1, "PRE": 1, "VIG": 1 },
  "nex": 5,
  "peLimitOverride": null,
  "movement": { "meters": 9 },
  "resources": {
    "pv":  { "current": 0, "max": 0, "maxOverride": null },
    "san": { "current": 0, "max": 0, "maxOverride": null },
    "pe":  { "current": 0, "max": 0, "maxOverride": null }
  },
  "defense": { "equip": 0, "other": 0 },
  "protection": "", "resistances": "", "proficiencies": "",
  "skills": {
    "acrobacia": { "attr": "AGI", "training": 0, "other": 0 }
  },
  "attacks": [
    { "name": "", "skill": "luta", "attackBonus": 0, "damage": "1d12", "damageAttr": "FOR",
      "damageType": "Corte", "critMargin": 20, "critMult": 2, "range": "-" }
  ],
  "abilities": [
    { "title": "", "element": "", "description": "", "automation": [{ "target": "pv.max", "perNex": 2 }] }
  ],
  "rituals": {
    "dt": null,
    "list": [
      { "name": "", "element": "Morte", "circle": 1, "execution": "padrão", "range": "toque",
        "target": "1 ser", "duration": "instantânea", "resistance": "",
        "description": "", "forms": { "normal": "3d8+3", "discente": "5d8+5", "verdadeiro": "7d8+7" },
        "extraCost": { "discente": 2, "verdadeiro": 9 } }
    ]
  },
  "inventory": {
    "prestige": 0, "rank": "Recruta", "creditLimit": "Baixo",
    "itemLimits": { "I": 2, "II": 0, "III": 0, "IV": 0 },
    "items": [
      { "name": "", "qty": 1, "category": 0, "spaces": 1, "group": "", "type": "",
        "description": "", "equipped": false, "weapon": null }
    ]
  },
  "description": { "notes": "", "appearance": "", "personality": "", "history": "", "goal": "" }
}
```

Valores derivados (bônus de perícia, defesa, carga, PE/turno, contagem por categoria, máximos de PV/SAN/PE) **não devem ser salvos**: calculados em tempo real a partir do estado, com "override" opcional quando o jogador quiser forçar um número.

Log de rolagens (coleção por campanha):
```json
{ "campaignId": "", "sheetId": "", "characterName": "", "createdAt": "timestamp",
  "kind": "skill | attack | ritual | free",
  "label": "Vontade", "dice": [ { "value": 11, "kept": true }, { "value": 7, "kept": false } ],
  "modifier": 22, "total": 33, "attack": null, "damage": null }
```

---

## 6. Comportamentos a reproduzir

1. Rota pública `/agente/:id` com modo leitura para não-donos e edição para o dono.
2. Salvamento automático a cada alteração (sem botão "salvar" visível) **(inferido)**.
3. Rolagem de perícia: pool de d20 = atributo, mantém o maior, soma bônus, grava no log da campanha (tempo real para todos da mesa).
4. Rolagem de ataque: gera ATAQUE e DANO juntos, tratando crítico.
5. Rolagem livre por expressão (`XdY+Z`).
6. Barras de recurso com ±1 e ±5/±10 (valor do passo grande não confirmado).
7. Filtros de texto em cada aba.
8. Cards recolhíveis ("ver mais") em ataques, habilidades, rituais e itens.
9. Cores por grau de treino nas perícias.
10. Automação de habilidades (modificadores aplicados a campos derivados).
11. Alternância de versão de regras.
12. Layout responsivo de 3 colunas para 1 coluna.

---

## 7. O que ainda não deu para ver

- **Código-fonte e requisições de rede**: o terminal deste ambiente não acessa esse domínio e a leitura simples só devolve o `<head>`. Não vi framework, bundles, endpoints nem estrutura do banco. Nada de código foi copiado; tudo aqui é descrição do que aparece na tela.
- **Criação de personagem ("Novo Agente") e de campanha**: não cliquei, porque o botão pode já gravar uma ficha nova na conta.
- **Upload de foto/imagem**, "Compartilhar", "Duplicar", "Portrait" e "Deletar" do card: não usados.
- **Página da campanha** por dentro (combate, Escudo do Mestre) e a tela de **Homebrew**.
- **Animação 3D de dados**: nas 2 rolagens só apareceu um aviso (toast); se existe animação, não apareceu nesta configuração.
- Cor do treino "10" e tamanho exato do passo dos botões `«` `»` nas barras.

---

## 8. Modo dono (estudo logado, 15/12/2026)

Feito na conta do dono, a pedido dele. Formulários foram abertos e **cancelados**; nenhuma edição foi salva. Únicas ações gravadas: 2 rolagens de teste na campanha do próprio dono (autorizadas por ele).

### 8.1 Login e conta
- Botão LOGIN abre pop-up do Google (Firebase Auth). Logado, o LOGIN vira a foto do usuário, com menu: **Ver Perfil**, **Notificações**, **Desconectar**.
- Desconectar leva para a home e o botão LOGIN volta.

### 8.2 Página /agentes (lista de fichas)
- Contador "Agentes: N/15": **limite de 15 fichas por conta**.
- Botão **Novo Agente** e campo **Buscar**.
- Grade de cards: foto, nome, classe, "Registrado em dd/mm/aa" e botão **Acessar Ficha**.
- Engrenagem em cada card com: Compartilhar, Duplicar, Portrait, Deletar (em vermelho).
- As abas do menu são rotas reais: `/agentes`, `/campanhas`, `/ameacas`, `/homebrews`.

### 8.3 Página /campanhas
- Contador "Campanhas: N/6" (**limite de 6**) e botão **Nova Campanha**.
- Cards com número de membros, nome, "Iniciada em: dd/mm/aa | Jogador" ou "| DM", botão **Acessar**. O ícone de lixeira só aparece nas campanhas em que o usuário é DM.

### 8.4 Página /ameacas
- Aviso: a página é só consulta; para usar em jogo, cria-se um combate na campanha e adiciona a ameaça.
- Filtro por fonte (livro base e suplementos, mais "Comunidade"), abas por elemento (Todos, Conhecimento, Energia, Morte, Sangue, Medo, Realidade), busca.
- Lista com imagem, nome, **VD** (valor de desafio), tipo e tamanho (ex. "criatura - grande") e botão **Ficha**.

### 8.5 Cabeçalho da ficha (dono)
- Três botões a mais: **Personalização**, **compartilhar** e **configurações** (engrenagem).
- **Personalização → "Skins de Dados"**: escolhe a aparência do dado usada nas rolagens. Grupos: cores (6 pedras), relíquias, elementos (Conhecimento, Energia, Morte, Sangue, Medo) e temas extras.
- **Configurações, aba Ficha**:
  - "Classe para cálculo de atributos" (Combatente/Especialista/Ocultista): a classe que alimenta as fórmulas de PV/PE/SAN é separada do texto livre "Classe".
  - **Ficha privada**: só o dono e o mestre da campanha veem (ainda aparece no Escudo do Mestre).
  - **Permitir que o mestre edite minha ficha**.
  - **Permitir que qualquer pessoa edite minha ficha** (com aviso para deixar ligado só por pouco tempo).
  - Cada opção é um par de botões DESLIGADO/LIGADO.
- **Configurações, aba Stream**: link para um "portrait" para OBS (recomendado 3400x1200), cor do texto e da borda do resultado dos dados, e 4 imagens do retrato por estado: machucado, morrendo, perturbado, enlouquecendo.
- **Selo de versão → "Regras opcionais - Sobrevivendo ao Horror"**, com dois interruptores:
  - **NEX & Experiência**: troca NEX por Nível + NEX separados.
  - **Jogando sem Sanidade**: troca as barras de Sanidade e Esforço por uma barra de **Determinação**.

### 8.6 Edição de atributos
- Ícone de lápis sobre o pentágono transforma os 5 valores em inputs numéricos e mostra um botão **concluir**.
- No modo dono, os demais campos (textos, selects de treino, barras) já ficam editáveis direto, sem botão salvar (salvamento automático, **inferido**).

### 8.7 Rolagens (testado)
- Clicar no ícone de d20 da perícia rola na hora. Aparece um **toast no canto inferior direito** com o ícone da skin de dado, o nome da perícia e o detalhe, ex. `[9d, 19, 8d]+19 = 38` (INT 3 → 3d20, fica o maior, "d" = descartado), com botão fechar.
- Rolar um ataque mostra o nome da arma e dois números, **ATAQUE** e **DANO**, sem detalhar os dados.
- A mesma entrada vai para o **log "Resultados"** da campanha: gaveta à direita, entradas mais antigas no topo e novas no fim, cada uma com nome do personagem, card com a borda e o ícone da skin de dado de quem rolou, e data/hora. O total pode aparecer em outra cor (verde) em resultados especiais **(inferido: crítico)**.
- Os rituais com dano têm botão de rolar por forma (Normal/Discente/Verdadeiro).

### 8.8 Formulários de criação (abertos e cancelados)
Todos são diálogos com Nome obrigatório, upload de imagem opcional, descrição em editor de texto rico (negrito, itálico, link; "utilize negrito para aplicar a cor roxo"; parece Tiptap/ProseMirror, **inferido**) e botões Cancelar/Adicionar (ou Editar).

- **Ataque** (Combate → "Novo Ataque" ou "Editar" no card; card expandido também tem "Remover"): Nome, Dano (texto, ex. 1d12), Crítico (20), Multiplicador (2), Ataque Bônus, Tipo de Dano (Balístico, Conhecimento, Corte, Eletricidade, Energia, Fogo, Frio, Impacto, Medo, Mental, Morte, Perfuração, Sangue, Químico), Alcance (-, Curto, Médio, Longo, Extremo, Ilimitado), Perícia (Luta, Pontaria, Ocultismo, Enganação, Artes, Tecnologia), Atributo Dano (Nenhum ou um dos 5), "Dano extra: Adicionar" (lista), imagem e anotações.
- **Habilidade** (Habilidades → "Nova Habilidade"): Nome, imagem e descrição.
- **Catálogo de habilidades** (botão "Adicionar" ao lado do filtro): diálogo com fontes (livro base e suplementos), abas "Habilidades" / "Minhas Habilidades" (homebrew do usuário), filtro por Combatente/Especialista/Ocultista/Origens/Poderes Paranormais e por trilha, busca e lista com "ver mais" e "adicionar". Rituais e itens têm o mesmo botão "Adicionar" (catálogo, **inferido** pelo mesmo padrão).
- **Ritual** (Rituais → "Novo Ritual"): Nome, Elemento (Conhecimento, Energia, Medo, Morte, Sangue, Varia), Círculo (1 a 4), Execução (Padrão, Movimento, Completa, Reação, Livre), Alcance (Pessoal, Toque, Curto, Médio, Longo, Extremo, Ilimitado), Área, Alvo, Duração, Efeito, Resistência (textos), Dados / Dados Discente / Dados Verdadeiro (expressões), imagem e descrição.
- **Item** (Inventário → linha "NOVO": Arma, Munição, Proteção, Geral, Item Amald.). Formulário de **Arma**: Nome, Proficiência (Simples, Táticas, Pesadas), Tipo (Corpo a Corpo, Arremesso, Disparo, Arma de Fogo), Empunhadura (Leve, Uma Mão, Duas Mãos), Dano, Dano secundário, Crítico, Multiplicador, Tipo de Dano, Alcance, Categoria (0 a IV), Espaços, **Melhorias** (lista com "Adicionar"), imagem e descrição. Os outros 4 tipos não foram abertos.

### 8.9 Detalhes de UI vistos
- Habilidades e itens ficam em ordem alfabética do título; jogadores usam prefixos (ex. "_" ou "NEX 40% - ") para forçar a ordem.
- Inventário no modo dono: os limites por categoria e a carga máxima são inputs editáveis; "No inventário" é calculado.
- Aba Descrição no modo dono: as 5 caixas são texto livre editável.
