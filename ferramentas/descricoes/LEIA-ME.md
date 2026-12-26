# Descrições do catálogo

As descrições (o que cada ritual, poder e item faz) vêm dos livros do grupo. Por isso o texto
**nunca entra no código nem no repositório** (que é público) nem no arquivo do site: fica na conta,
em `descricoes/{livro}`, e só quem está em `permitidos` lê. Sem login, o catálogo mostra só os
dados de regra e a página.

## 1. Texto do livro

Gere o TXT do seu PDF com o programa **PDF para TXT** (`D:\Projetos Claude\PdfParaTxt`, fora
deste repositório): pela janela (`programa\PDF para TXT.exe`) ou por
`pdftxt.exe "D:\caminho\Livro.pdf"`. Ele lê coluna por coluna e escreve as marcas
`=== Página N ===` (páginas do PDF) e um parágrafo por linha, que é o que a extração espera.
Guarde o TXT fora do projeto.

## 2. Extrair

```powershell
npm run descricoes:extrair -- "D:\caminho\Livro.txt" base
```

O segundo argumento é a chave do livro (`base`, `sah`, `as01`...: `LIVROS` em
`src/lib/catalogo/tipos.ts`). O script descobre sozinho quantas páginas do PDF vêm antes da
página 1 (ou use `--deslocamento N`), procura cada entrada do catálogo perto da página dela e grava
`descricoes-livros/<livro>.json` (pasta fora do git). No fim lista o que não achou.

## 3. Enviar para a conta

```powershell
npm run descricoes:enviar -- base              # só mostra o plano
npm run descricoes:enviar -- base --confirmar  # grava
```

Usa o login do `npx firebase login` deste PC. Sem `--sobrescrever`, só preenche as entradas que
ainda não têm descrição na conta (não desfaz correções feitas pelo grupo). `--emulador` testa nos
emuladores (`npm run emuladores`).

### Perícias

As descrições das 28 perícias ficam em `descricoes/pericias`, com ids `pericia-<chave>` (`PERICIAS` em
`src/lib/regras.ts`). O arquivo `pericias.json` não é feito pelo extrator: copie-o para
`descricoes-livros/` e rode `npm run descricoes:enviar -- pericias`.

## No site

Na janela do catálogo, cada entrada com descrição mostra o começo do texto e "Ler mais". Ao
adicionar, a descrição já vem na ficha. Quem está logado pode corrigir ou escrever a descrição em
"Editar descrição" (ao abrir a entrada): fica salva para todo o grupo.
