#!/bin/sh
# Uma cópia do banco, cifrada antes de tocar o disco. O servidor só tem a chave pública:
# nem quem invadir a máquina consegue abrir as cópias.
set -eu
folder=/backup
name="marques-$(date -u +%Y%m%dT%H%M%SZ).dump.age"
part="$folder/.$name.part"
trap 'rm -f "$part"' EXIT

DATABASE_URL="$(cat /run/secrets/database_url)"
fifo="$(mktemp -u)"
mkfifo "$fifo"
pg_dump --format=custom --no-owner --dbname="$DATABASE_URL" >"$fifo" &
dump=$!
age --recipient "$BACKUP_AGE_RECIPIENT" --output "$part" <"$fifo"
# Sem conferir o pg_dump, uma cópia pela metade pareceria boa.
wait "$dump"
rm -f "$fifo"
mv "$part" "$folder/$name"

if [ -n "${BACKUP_REMOTE:-}" ]; then
  # O rclone regrava o próprio arquivo ao renovar o acesso, então usa uma cópia.
  config="$(mktemp)"
  cat /run/secrets/rclone_conf >"$config"
  rclone --config "$config" copy "$folder/$name" "$BACKUP_REMOTE"
  rclone --config "$config" delete "$BACKUP_REMOTE" \
    --include 'marques-*.dump.age' --min-age "${BACKUP_KEEP_DAYS}d"
  rm -f "$config"
fi

find "$folder" -name 'marques-*.dump.age' -mtime "+${BACKUP_KEEP_DAYS}" -delete
date +%s >"$folder/.ultimo"
echo "Backup concluído: $name"
[ -n "${BACKUP_REMOTE:-}" ] || echo "ATENÇÃO: sem BACKUP_REMOTE, a cópia fica só neste servidor."
