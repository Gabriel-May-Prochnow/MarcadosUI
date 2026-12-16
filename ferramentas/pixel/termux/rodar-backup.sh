#!/data/data/com.termux/files/usr/bin/sh
# Chamado pelo crond todo dia (ver crontab.txt). O log só tem números, nenhum dado das fichas.
export PATH=/data/data/com.termux/files/usr/bin:$PATH
cd "$HOME/marcados" || exit 1
echo "--- $(date '+%Y-%m-%d %H:%M:%S')" >> log.txt
node backup-firestore.mjs >> log.txt 2>&1
tail -n 300 log.txt > log.tmp && mv log.tmp log.txt
