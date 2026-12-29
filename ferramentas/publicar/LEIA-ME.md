# Publicar o site pelo GitHub

O fluxo **Publicar o site** (`.github/workflows/publicar.yml`) testa, monta e publica a `main` no Firebase Hosting, sem o notebook. Ele **nunca roda sozinho**: só quando alguém com acesso ao repositório manda.

## Publicar

1. Abra https://github.com/Gabriel-May-Prochnow/MarcadosUI/actions/workflows/publicar.yml e toque em **Run workflow**.
2. Deixe `publicar` (ou escolha `ensaio`, que testa tudo e não muda o site) e confirme.
3. Verde = no ar, com cada arquivo conferido.

Só publica o site. Se o `firestore.rules` mudou e ainda não está no ar, o fluxo para e avisa: as regras continuam sendo publicadas pelo notebook, antes do site.

## Ligar (uma vez só)

O dono do projeto abre https://shell.cloud.google.com/?project=marcadosui&show=terminal, entra com a conta Google do Firebase e cola:

```bash
curl -fsSL https://raw.githubusercontent.com/Gabriel-May-Prochnow/MarcadosUI/main/ferramentas/publicar/ligar-github.sh | bash
```

## Segurança

- Não há chave guardada, nem no código nem no GitHub: o Google confia no fluxo por alguns minutos de cada vez (Workload Identity Federation).
- O Google só aceita o arquivo `publicar.yml`, da `main` deste repositório, mandado à mão. Cópias (forks) e pull requests não entram.
- A conta `publicar-site` publica o site e lê as regras. Não lê nem grava fichas, campanhas ou contas.

## Proteger a cota grátis (App Check, opcional)

O código já está pronto e **desligado**: só passa a valer com a chave em `src/lib/firebaseConfiguracao.ts` (`chaveAppCheck`). Com ele, o Firestore recusa pedidos que não vêm do site. A ordem importa: exigir antes de o site novo estar no ar para todo o grupo tranca todo mundo para fora.

1. No Google Cloud (https://console.cloud.google.com/security/recaptcha?project=marcadosui), crie uma chave do tipo **Web** para `marcadosui.web.app` e `marcadosui.firebaseapp.com`, sem a caixa de marcar ("checkbox challenge").
2. No console do Firebase, em **Security > App Check > Apps**, registre o site com essa chave (reCAPTCHA Enterprise).
3. Ponha a chave, que é pública, em `chaveAppCheck`, e publique o site.
4. Depois de alguns dias, veja no App Check quantos pedidos ao Firestore chegam com a prova. Só então ligue a exigência ("Enforce") do Cloud Firestore.

Para voltar atrás, desligue a exigência no mesmo lugar. Antes de exigir, teste entrar na mesa pelo celular e rode um backup do Pixel.

## Desligar

```bash
gcloud iam service-accounts delete publicar-site@marcadosui.iam.gserviceaccount.com --project marcadosui
gcloud iam workload-identity-pools delete github --location=global --project marcadosui
```
