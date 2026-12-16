# Cria (ou atualiza) a tarefa agendada do Windows que roda puxar-backups.ps1
# ao entrar no Windows e todo domingo às 12h. Rodar uma vez, no PowerShell normal (sem administrador):
#   powershell -ExecutionPolicy Bypass -File ferramentas\pixel\registrar-tarefa-windows.ps1
# Para remover: Unregister-ScheduledTask -TaskName 'Backup das fichas (Pixel)' -Confirm:$false
$ErrorActionPreference = 'Stop'
$script = Join-Path $PSScriptRoot 'puxar-backups.ps1'
$acao = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`"" `
  -WorkingDirectory (Split-Path (Split-Path $PSScriptRoot))
$aoEntrar = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$aoEntrar.Delay = 'PT2M' # espera a rede subir
$semanal = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At '12:00'
$opcoes = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 15)
Register-ScheduledTask -TaskName 'Backup das fichas (Pixel)' -Action $acao -Trigger @($aoEntrar, $semanal) -Settings $opcoes `
  -Description 'Puxa os backups cifrados das fichas do Pixel e confere se abrem (ferramentas\pixel\puxar-backups.ps1).' -Force | Out-Null
Write-Host "Tarefa 'Backup das fichas (Pixel)' registrada: ao entrar no Windows e aos domingos às 12h."
