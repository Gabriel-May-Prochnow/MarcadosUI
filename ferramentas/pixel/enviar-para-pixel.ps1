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

# O Dropbear do Pixel não tem SFTP e o scp de lá falha: os arquivos vão pela entrada do ssh ("cat > arquivo").
# Start-Process com redirecionamento de arquivo não mexe nos bytes (o ">" do PowerShell 5.1 mexe).
function Enviar-Arquivo([string]$local, [string]$remoto) {
  $p = Start-Process ssh -ArgumentList "-o BatchMode=yes $Destino `"cat > '$remoto'`"" -RedirectStandardInput $local -NoNewWindow -Wait -PassThru
  return $p.ExitCode -eq 0
}

Push-Location $raiz
try { npm run pixel:build | Out-Host; if ($LASTEXITCODE) { throw 'Falhou o npm run pixel:build' } } finally { Pop-Location }

ssh $Destino 'command -v node >/dev/null && command -v crond >/dev/null || pkg install -y nodejs cronie'
if ($LASTEXITCODE) { throw "Não consegui instalar nodejs e cronie no Pixel ($Destino)." }
ssh $Destino 'mkdir -p ~/marcados/gerado ~/marcados/backups && chmod 700 ~/marcados ~/marcados/backups'
if ($LASTEXITCODE) { throw "Não consegui entrar no Pixel ($Destino)." }

$arquivos = @(
  @("$aqui\backup-firestore.mjs", 'marcados/backup-firestore.mjs'),
  @("$aqui\package.json", 'marcados/package.json'),
  @("$aqui\gerado\compartilhado.mjs", 'marcados/gerado/compartilhado.mjs'),
  @("$aqui\termux\rodar-backup.sh", 'marcados/rodar-backup.sh'),
  @("$aqui\termux\crontab.txt", 'marcados/crontab.txt'),
  @("$aqui\termux\instalar.sh", 'marcados/instalar.sh'),
  @("$aqui\termux\start-ssh", '.termux/boot/start-ssh')
)
foreach ($a in $arquivos) {
  if (-not (Enviar-Arquivo $a[0] $a[1])) { throw "Falhou a cópia de $($a[0])" }
}

$publica = Join-Path $env:USERPROFILE '.marcados\chave-age-publica.txt'
if (Test-Path $publica) {
  if (-not (Enviar-Arquivo $publica 'marcados/age-publica.txt')) { throw 'Falhou a cópia da chave pública.' }
  Write-Host 'Chave pública do age enviada.'
} else {
  Write-Host "Atenção: não achei $publica (rode node ferramentas\pixel\gerar-chaves.mjs)."
}

# config.json do Pixel: só criado se não existir (não apaga o que já está lá).
$config = [ordered]@{ chave = 'chave.json'; chavePublica = 'age-publica.txt'; saida = 'backups'; meses = 3; ntfy = $Ntfy; ntfyQuando = 'sempre'; secretas = $false; convites = $false }
$tmp = New-TemporaryFile
($config | ConvertTo-Json) | Set-Content -Encoding ascii $tmp
if (-not (Enviar-Arquivo $tmp 'marcados/config.novo.json')) { throw 'Falhou a cópia do config.json.' }
Remove-Item $tmp
ssh $Destino 'sh ~/marcados/instalar.sh'
if ($LASTEXITCODE) { throw 'Falhou a instalação no Pixel.' }
