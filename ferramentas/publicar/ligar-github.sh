#!/usr/bin/env bash
# Roda uma vez, no Cloud Shell do dono do projeto: deixa o fluxo "Publicar o site" do GitHub entrar
# no Google sem chave. Pode rodar de novo sem estragar nada. Ver ferramentas/publicar/LEIA-ME.md.
set -euo pipefail

PROJETO=marcadosui
REPOSITORIO=1499232383 # número do Gabriel-May-Prochnow/MarcadosUI no GitHub (não muda com o nome)
CONTA=publicar-site@$PROJETO.iam.gserviceaccount.com
# Só o fluxo publicar.yml, da main deste repositório, mandado à mão.
CONDICAO="assertion.repository_id=='$REPOSITORIO' && assertion.ref=='refs/heads/main' && assertion.event_name=='workflow_dispatch' && assertion.workflow_ref.endsWith('/.github/workflows/publicar.yml@refs/heads/main')"

g() { gcloud --quiet --project="$PROJETO" "$@" </dev/null; }

# O Google demora um pouco para enxergar o que acabou de ser criado.
insistir() {
  local vez
  for vez in 1 2 3 4 5 6; do
    if "$@" >/dev/null 2>/tmp/ligar-github.erro; then return; fi
    sleep 10
  done
  cat /tmp/ligar-github.erro >&2
  return 1
}

principal() {
  echo "1 de 4: ligando os serviços do Google..."
  g services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com cloudresourcemanager.googleapis.com firebaserules.googleapis.com
  local numero
  numero=$(g projects describe "$PROJETO" --format='value(projectNumber)')

  echo "2 de 4: criando a conta que só publica o site..."
  g iam service-accounts describe "$CONTA" >/dev/null 2>&1 ||
    g iam service-accounts create publicar-site --display-name='Publicar o site (GitHub)'
  local papel
  # Publicar o site; o que o programa do Firebase consulta; e ler (só ler) as regras do Firestore.
  for papel in firebasehosting.admin serviceusage.serviceUsageConsumer serviceusage.apiKeysViewer firebaserules.viewer; do
    insistir g projects add-iam-policy-binding "$PROJETO" --member="serviceAccount:$CONTA" --role="roles/$papel" --condition=None
  done

  echo "3 de 4: ligando ao GitHub..."
  g iam workload-identity-pools describe github --location=global >/dev/null 2>&1 ||
    g iam workload-identity-pools create github --location=global --display-name=GitHub
  local acao=create-oidc
  if g iam workload-identity-pools providers describe publicar-site --location=global --workload-identity-pool=github >/dev/null 2>&1; then
    acao=update-oidc
  fi
  insistir g iam workload-identity-pools providers "$acao" publicar-site --location=global --workload-identity-pool=github \
    --issuer-uri=https://token.actions.githubusercontent.com \
    --attribute-mapping='google.subject=assertion.sub,attribute.repository_id=assertion.repository_id' \
    --attribute-condition="$CONDICAO"

  echo "4 de 4: liberando a conta para esse fluxo..."
  insistir g iam service-accounts add-iam-policy-binding "$CONTA" --role=roles/iam.workloadIdentityUser \
    --member="principalSet://iam.googleapis.com/projects/$numero/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPOSITORIO"

  echo
  echo "PRONTO. Pode fechar esta página e avisar o Claude."
}

principal
