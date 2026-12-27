#!/bin/sh
# Um backup por dia, na hora escolhida. O primeiro sai ao iniciar.
trap 'exit 0' TERM INT
while :; do
  if backup.sh; then
    hour="$(date +%-H)"
    target="$(printf '%s' "$BACKUP_HOUR" | sed 's/^0*\(.\)/\1/')"
    pause=$((((target - hour + 23) % 24 + 1) * 3600 - $(date +%-M) * 60 - $(date +%-S)))
  else
    echo "O backup falhou. Nova tentativa em 15 minutos." >&2
    pause=900
  fi
  sleep "$pause" &
  wait $!
done
