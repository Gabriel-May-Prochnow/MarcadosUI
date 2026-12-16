# Copia os scripts do backup para o Pixel (~/marcados) e instala as dependências lá.
#   powershell -ExecutionPolicy Bypass -File ferramentas\pixel\enviar-para-pixel.ps1 [-Destino pixel-casa]
# Não copia chaves: a conta de serviço (chave.json) o próprio usuário copia; a chave pública do age vai junto
# se existir em %USERPROFILE%\.marcados\chave-age-publica.txt. A chave privada NUNCA vai.
param(
  [string]$Destino = 'pixel-casa',
  [string]$Ntfy = ''
)
$ErrorActionPreference = 'Stop'
$aqui = $PSScriptRoot
$raiz = Split-Path (Split-Path $aqui)

Push-Location $raiz
try { npm run pixel:build | Out-Host; if ($LASTEXITCODE) { throw 'Falhou o npm run pixel:build' } } finally { Pop-Location }

ssh $Destino 'command -v node >/dev/null && command -v crond >/dev/null || pkg install -y nodejs cronie'
if ($LASTEXITCODE) { throw "Não consegui instalar nodejs e cronie no Pixel ($Destino)." }
ssh $Destino 'mkdir -p ~/marcados/gerado ~/marcados/backups && chmod 700 ~/marcados ~/marcados/backups'
if ($LASTEXITCODE) { throw "Não consegui entrar no Pixel ($Destino)." }

$arquivos = @(
  @("$aqui\backup-firestore.mjs", 'marcados/'),
  @("$aqui\package.json", 'marcados/'),
  @("$aqui\gerado\compartilhado.mjs", 'marcados/gerado/'),
  @("$aqui\termux\rodar-backup.sh", 'marcados/'),
  @("$aqui\termux\crontab.txt", 'marcados/'),
  @("$aqui\termux\start-ssh", '.termux/boot/')
)
foreach ($a in $arquivos) {
  scp -q $a[0] "${Destino}:$($a[1])"
  if ($LASTEXITCODE) { throw "Falhou a cópia de $($a[0])" }
}

$publica = Join-Path $env:USERPROFILE '.marcados\chave-age-publica.txt'
if (Test-Path $publica) {
  scp -q $publica "${Destino}:marcados/age-publica.txt"
  Write-Host 'Chave pública do age enviada.'
} else {
  Write-Host "Atenção: não achei $publica (rode node ferramentas\pixel\gerar-chaves.mjs)."
}

# config.json do Pixel: só criado se não existir (não apaga o que já está lá).
$config = [ordered]@{ chave = 'chave.json'; chavePublica = 'age-publica.txt'; saida = 'backups'; diarios = 30; mensais = 12; ntfy = $Ntfy; ntfyQuando = 'sempre'; secretas = $false; convites = $false }
$tmp = New-TemporaryFile
($config | ConvertTo-Json) | Set-Content -Encoding ascii $tmp
scp -q $tmp "${Destino}:marcados/config.novo.json"
Remove-Item $tmp
ssh $Destino 'cd ~/marcados && { [ -f config.json ] && rm config.novo.json || mv config.novo.json config.json; } && chmod 700 rodar-backup.sh ~/.termux/boot/start-ssh && npm install --omit=dev --no-audit --no-fund --loglevel=error && (pgrep -x crond >/dev/null || crond) && if [ -f chave.json ]; then crontab crontab.txt && echo "Instalado, backup agendado."; else echo "Instalado. Falta chave.json: o backup diario sera agendado quando a chave estiver la (rode este script de novo)."; fi'
if ($LASTEXITCODE) { throw 'Falhou a instalação no Pixel.' }
