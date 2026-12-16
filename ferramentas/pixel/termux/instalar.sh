#!/data/data/com.termux/files/usr/bin/sh
# Última parte da instalação no Pixel, chamada pelo enviar-para-pixel.ps1 depois de copiar os arquivos.
set -e
cd "$HOME/marcados"
if [ -f config.novo.json ]; then
  if [ -f config.json ]; then rm config.novo.json; else mv config.novo.json config.json; fi
fi
chmod 600 config.json
chmod 700 rodar-backup.sh instalar.sh "$HOME/.termux/boot/start-ssh"
npm install --omit=dev --no-audit --no-fund --loglevel=error
pgrep -x crond >/dev/null || crond
if [ -f chave.json ] && [ -f age-publica.txt ]; then
  chmod 600 chave.json
  crontab crontab.txt
  echo "Instalado, backup diário agendado."
else
  echo "Instalado. Faltam chave.json e/ou age-publica.txt: o backup diário será agendado quando estiverem lá (rode a instalação de novo)."
fi
