# Backup das fichas no Pixel 7a

O Firebase no plano gratuito não faz backup. O Pixel 7a, ligado 24/7, faz um por dia: **lê** o banco (sem poder mudar nada), tranca tudo com o `age` e guarda o arquivo. O PC puxa esses arquivos e confere se abrem.

| Onde | O que fica lá |
|---|---|
| Pixel `~/marcados/` | scripts, `chave.json` (conta de serviço **só de leitura**), `age-publica.txt` (só tranca), `backups/*.tar.gz.age` (trancados), `ultimo-backup.json` e `log.txt` (só números) |
| PC `%USERPROFILE%\.marcados\` | `chave-age.txt` (chave **privada**: abre os backups) e `chave-age-publica.txt` |
| PC `backup-cris\firestore\` | cópia dos backups (mesma retenção de 3 meses), `relatorio-AAAA-MM-DD.md`, `puxar.log` (fora do git) |
| Pendrive ou papel | segunda cópia da chave privada |

O Pixel está sem PIN: por isso ele **nunca** tem credencial de escrita, o site, imagens soltas nem nada aberto. Quem pegar o aparelho só leva arquivos trancados e uma chave que lê o banco (revogue, veja abaixo).

**Sem a chave privada, nenhum backup abre.**

## Arquivos

- `backup-firestore.mjs`: o backup. Lê `agentes` (com `imagens/`), `campanhas` (com `membros` e `rolagens`; `secretas` e o código do convite só com `"secretas": true` / `"convites": true` no `config.json`), `usuarios`, `mestres`, `permitidos` e, se tiver o papel, a lista de contas de login. Grava `marcados-AAAA-MM-DD.tar.gz.age`, apaga os de meses antigos (guarda os últimos 3 meses do calendário: quando começa um 4º mês, sai o mais antigo), atualiza `ultimo-backup.json` e manda "ok"/"falhou" pelo ntfy.
- `restaurar-backup.mjs` (só no PC): abre um backup e grava as fichas prontas para importar; `--verificar`, `--relatorio`, `--emulador`.
- `puxar-backups.ps1` (tarefa do Windows): puxa, confere e avisa. `registrar-tarefa-windows.ps1` cria a tarefa.
- `enviar-para-pixel.ps1`: instala ou atualiza os scripts no Pixel. `enviar-chave.ps1`: leva as chaves (o usuário roda).
- `gerar-chaves.mjs`: gera o par de chaves do age sem instalar nada.
- `fonte/`: código em TypeScript empacotado em `gerado/compartilhado.mjs` por `npm run pixel:build`. Reaproveita o código do site (`nuvemMapeamento.ts`, exportação, esquema), sem duplicar.
- `termux/`: `start-ssh` (boot), `rodar-backup.sh`, `crontab.txt` (4h, hora local do Android) e `instalar.sh`.

**Copiar arquivos para o Pixel:** o `scp` do Windows não funciona com o Dropbear (sem SFTP). Os scripts mandam os arquivos pela entrada do ssh (`cat > arquivo`).

Dentro de cada backup: `fichas/<nome>-<id>.json` (uma ficha por arquivo, no formato de exportação do site, com as imagens), `firestore/` (documentos como estavam no banco), `resumo.json` (contagens e problemas) e `LEIA-ME.txt`.

## Instalação (uma vez)

1. **Chaves do age**, no PC: `node ferramentas\pixel\gerar-chaves.mjs` (ou `age-keygen -o %USERPROFILE%\.marcados\chave-age.txt`). Copie `chave-age.txt` para um pendrive ou imprima.
2. **Conta de serviço só de leitura**, no [console do Google Cloud](https://console.cloud.google.com/iam-admin/serviceaccounts?project=marcadosui):
   - "Criar conta de serviço", nome `backup-pixel`;
   - papel **Cloud Datastore Viewer** (`roles/datastore.viewer`);
   - opcional: **Firebase Authentication Viewer** (`roles/firebaseauth.viewer`), para o relatório saber quem nunca entrou;
   - na conta criada: Chaves → Adicionar chave → JSON. O arquivo baixa sozinho.
3. **Scripts no Pixel**, no PC: `powershell -ExecutionPolicy Bypass -File ferramentas\pixel\enviar-para-pixel.ps1 -Ntfy https://ntfy.sh/<tópico>`. Isso instala `nodejs` e `cronie` se faltarem, copia os scripts, instala o `firebase-admin` e faz o `start-ssh` ligar o `crond`.
4. **Chaves no Pixel**, pelo próprio usuário, no PowerShell (troque pelo caminho do arquivo baixado):
   ```powershell
   powershell -ExecutionPolicy Bypass -File ferramentas\pixel\enviar-chave.ps1 "$env:USERPROFILE\Downloads\marcadosui-xxxx.json"
   ```
   O script confere se é a chave certa, manda a chave e a pública do age para `~/marcados/` (permissão 600) e liga o backup das 4h. Depois, apague a cópia da pasta Downloads.
5. **Teste:** `ssh pixel-casa "~/marcados/rodar-backup.sh; tail -n 3 ~/marcados/log.txt"`.
6. **Tarefa do PC:** `powershell -ExecutionPolicy Bypass -File ferramentas\pixel\registrar-tarefa-windows.ps1`.

## Restaurar

```powershell
node ferramentas\pixel\restaurar-backup.mjs                      # o mais novo de backup-cris\firestore
node ferramentas\pixel\restaurar-backup.mjs backup-cris\firestore\marcados-2026-12-20.tar.gz.age
```

O resultado fica em `backup-cris\restaurado\AAAA-MM-DD\`. No site, "Abrir arquivo" e escolha um arquivo de `fichas\`, ou `todas-as-fichas.json`. Também dá para abrir com o próprio age: `age -d -i %USERPROFILE%\.marcados\chave-age.txt arquivo.age > backup.tar.gz`.

Para conferir sem gravar nada aberto: `--verificar`. Para repovoar os emuladores (`npm run emuladores` em outro terminal, com `$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'`): `--emulador`. Ele nunca grava no projeto real.

## Se o Pixel sumir (revogar a chave)

1. Abra o [console do Google Cloud → Contas de serviço](https://console.cloud.google.com/iam-admin/serviceaccounts?project=marcadosui).
2. Clique em `backup-pixel` → aba **Chaves** → lixeira na chave → Excluir. A partir daí, a chave do Pixel não lê mais nada.
3. Se quiser, desative ou exclua a conta `backup-pixel` inteira.
4. No aplicativo do NordVPN, tire o Pixel do Meshnet. No PC, apague a linha da chave do Pixel em `~/.ssh/known_hosts`. A chave SSH do PC estava autorizada no Pixel: gere uma nova (`ssh-keygen -t ed25519`) se achar que alguém pode usar o aparelho para descobrir algo.
5. Os backups no Pixel estão trancados: sem a chave privada, que fica só no PC, não abrem. O ntfy só recebia "ok/falhou"; troque o tópico no app se quiser.

Para um Pixel novo: crie outra chave JSON (passo 2) e repita a instalação.

## Testes

- `npm test`: tar, cifra, retenção, verificações e montagem do pacote (`fonte/backup.test.ts`).
- `npm run test:backup`: ida e volta nos emuladores (semear → backup → abrir → importar → comparar → restaurar nos emuladores → backup de novo → comparar).

## Custo

Um backup lê cerca de 1–2 mil documentos (cota grátis: 50 mil leituras por dia). Cada arquivo tem poucos MB; com a retenção de 3 meses, ficam até uns 92 arquivos, no Pixel e no PC.
