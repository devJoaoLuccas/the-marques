#!/bin/sh
# Uso: restaurar.sh ARQUIVO CHAVE_PRIVADA_AGE URL_DO_BANCO_NOVO
# Só restaura em um banco vazio, para nunca passar por cima dos dados atuais.
set -eu
[ $# -eq 3 ] || {
  sed -n '2,3p' "$0"
  exit 2
}
tables="$(psql "$3" -XAtc "SELECT count(*) FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog', 'information_schema')")"
[ "$tables" = 0 ] || {
  echo "O banco de destino já tem tabelas. Nada foi alterado." >&2
  exit 1
}
dump="$(mktemp)"
trap 'rm -f "$dump"' EXIT
age --decrypt --identity "$2" --output "$dump" "$1"
pg_restore --dbname="$3" --no-owner --exit-on-error --single-transaction "$dump"
echo "Restauração concluída. Contas: $(psql "$3" -XAtc 'SELECT count(*) FROM "user"')"
