# Tarefa do PC (ao entrar no Windows e uma vez por semana):
#   1. puxa do Pixel os backups novos para backup-cris\firestore\ (fora do git);
#   2. confere se o mais novo abre com a chave privada, sem gravar nada aberto;
#   3. uma vez por semana, grava o relatório de problemas (relatorio-AAAA-MM-DD.md, na mesma pasta);
#   4. avisa numa janela se o último backup tiver mais de 2 dias ou tiver falhado.
#   powershell -ExecutionPolicy Bypass -File ferramentas\pixel\puxar-backups.ps1 [-Relatorio] [-SemJanela]
param(
  [switch]$Relatorio,
  [switch]$SemJanela,
  [string[]]$Hosts = @('pixel-casa', 'pixel')
)
$ErrorActionPreference = 'Continue'
$aqui = $PSScriptRoot
$raiz = Split-Path (Split-Path $aqui)
$pasta = Join-Path $raiz 'backup-cris\firestore'
New-Item -ItemType Directory -Force $pasta | Out-Null
$log = Join-Path $pasta 'puxar.log'
$avisos = @()

function Escrever-Log([string]$texto) {
  $linha = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $texto"
  Add-Content -Encoding utf8 $log $linha
  Write-Host $linha
}

# O código compartilhado é gerado (fora do git): gera se faltar.
if (-not (Test-Path "$aqui\gerado\compartilhado.mjs")) {
  Push-Location $raiz; npm run pixel:build *> $null; Pop-Location
}

# 1. Puxar (tenta o Wi-Fi de casa e depois o Meshnet)
$conectado = $null
foreach ($h in $Hosts) {
  $lista = ssh -o ConnectTimeout=8 -o BatchMode=yes $h 'ls ~/marcados/backups' 2>$null
  if ($LASTEXITCODE -eq 0) { $conectado = $h; break }
}
if ($conectado) {
  $novos = 0
  foreach ($nome in $lista) {
    if ($nome -match '^marcados-\d{4}-\d{2}-\d{2}\.tar\.gz\.age$' -and -not (Test-Path (Join-Path $pasta $nome))) {
      scp -q "${conectado}:marcados/backups/$nome" $pasta
      if ($LASTEXITCODE -eq 0) { $novos++ } else { Escrever-Log "Falhou a cópia de $nome" }
    }
  }
  scp -q "${conectado}:marcados/backups/ultimo-backup.json" $pasta
  Escrever-Log "Pixel ($conectado): $novos backup(s) novo(s)."
} else {
  Escrever-Log 'Pixel fora do alcance (nem pixel-casa nem pixel).'
}

# 2. Situação do último backup
$status = Join-Path $pasta 'ultimo-backup.json'
if (Test-Path $status) {
  $s = Get-Content -Raw $status | ConvertFrom-Json
  if (-not $s.ok) { $avisos += "O último backup no Pixel FALHOU ($($s.data)): $($s.erro)" }
}
$arquivos = Get-ChildItem $pasta -Filter 'marcados-*.tar.gz.age' | Sort-Object Name
if (-not $arquivos) {
  $avisos += 'Nenhum backup no PC ainda.'
} else {
  $ultimo = $arquivos[-1]
  $data = [datetime]::ParseExact($ultimo.Name.Substring(9, 10), 'yyyy-MM-dd', $null)
  $dias = ((Get-Date).Date - $data).Days
  if ($dias -gt 2) { $avisos += "O backup mais novo é de $($data.ToString('dd/MM/yyyy')), $dias dias atrás." }

  # 3. Conferir se abre (e o relatório semanal)
  $ultimoRelatorio = Get-ChildItem $pasta -Filter 'relatorio-*.md' | Sort-Object Name | Select-Object -Last 1
  $fazerRelatorio = $Relatorio -or -not $ultimoRelatorio -or ((Get-Date) - $ultimoRelatorio.LastWriteTime).Days -ge 7
  $argumentos = @("$aqui\restaurar-backup.mjs", $ultimo.FullName, '--pasta', $pasta, '--verificar')
  if ($fazerRelatorio) { $argumentos += '--relatorio' }
  $saida = & node @argumentos 2>&1
  if ($LASTEXITCODE -eq 0) {
    Escrever-Log "Conferido: $($saida -join ' ')"
  } else {
    $avisos += "O backup $($ultimo.Name) NÃO abriu: $($saida -join ' ')"
  }
}

# 4. Avisos
foreach ($a in $avisos) { Escrever-Log "AVISO: $a" }
if ($avisos -and -not $SemJanela) {
  (New-Object -ComObject WScript.Shell).Popup(($avisos -join "`n`n"), 0, 'Backup das fichas', 48) | Out-Null
}
if ($avisos) { exit 1 }
