# Leva para o Pixel a chave da conta de serviço (só leitura) e a chave pública do age, e liga o backup diário.
# Quem roda é o usuário (o Claude não lê nem copia a chave):
#   powershell -ExecutionPolicy Bypass -File ferramentas\pixel\enviar-chave.ps1 "C:\Users\...\Downloads\marcadosui-xxxx.json"
# O arquivo só passa pelo ssh, direto para ~/marcados/chave.json (chmod 600). Nada é mostrado na tela.
param(
  [Parameter(Mandatory = $true)][string]$Arquivo,
  [string]$Destino = 'pixel-casa'
)
$ErrorActionPreference = 'Stop'

function Enviar-Arquivo([string]$local, [string]$remoto) {
  $p = Start-Process ssh -ArgumentList "-o BatchMode=yes $Destino `"umask 077; cat > '$remoto'`"" -RedirectStandardInput $local -NoNewWindow -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "Falhou a cópia para o Pixel ($remoto)." }
}

$Arquivo = (Resolve-Path $Arquivo).Path
$conteudo = Get-Content -Raw $Arquivo | ConvertFrom-Json
if ($conteudo.type -ne 'service_account' -or $conteudo.project_id -ne 'marcadosui') {
  throw 'Este arquivo não parece a chave da conta de serviço do projeto marcadosui.'
}
Enviar-Arquivo $Arquivo 'marcados/chave.json'
Write-Host 'Chave da conta de serviço enviada.'

$publica = Join-Path $env:USERPROFILE '.marcados\chave-age-publica.txt'
if (-not (Test-Path $publica)) { throw "Falta a chave pública do age ($publica). Rode antes: node ferramentas\pixel\gerar-chaves.mjs" }
Enviar-Arquivo $publica 'marcados/age-publica.txt'
Write-Host 'Chave pública do age enviada.'

ssh $Destino 'sh ~/marcados/instalar.sh'
Write-Host ''
Write-Host "Pronto. Agora apague a cópia da chave em: $Arquivo"
Write-Host 'Para testar já: ssh pixel-casa "~/marcados/rodar-backup.sh; tail -n 3 ~/marcados/log.txt"'
