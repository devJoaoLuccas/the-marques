#!/bin/sh
# Cria os segredos de produção no próprio servidor. Rode uma vez, como root.
# Um arquivo que já existe nunca é trocado: perder a chave mestra é perder os dados.
set -eu
umask 077
dir="${1:-/opt/the-marques/segredos}"
mkdir -p "$dir"

write() {
  if [ -e "$dir/$1" ]; then
    echo "mantido: $1"
  else
    printf '%s' "$2" >"$dir/$1"
    echo "criado:  $1"
  fi
}
base64url() { base64 | tr '+/' '-_' | tr -d '=\n'; }

write master_key "$(openssl rand -hex 32)"
write postgres_password "$(openssl rand -hex 24)"
write database_url "postgres://marques:$(cat "$dir/postgres_password")@postgres:5432/marques"

if [ ! -e "$dir/vapid_private_key" ]; then
  pem="$(mktemp)"
  openssl ecparam -name prime256v1 -genkey -noout -out "$pem"
  write vapid_private_key "$(openssl ec -in "$pem" -outform DER 2>/dev/null | dd bs=1 skip=7 count=32 2>/dev/null | base64url)"
  write vapid_public_key "$(openssl ec -in "$pem" -pubout -outform DER 2>/dev/null | tail -c 65 | base64url)"
  rm -f "$pem"
fi

# Estes começam vazios e são preenchidos à mão.
for name in master_key_previous smtp_url google_client_secret rclone_conf; do
  write "$name" ''
done

# Os contêineres da API rodam com o usuário 1000.
chown -R 1000:1000 "$dir"
chmod 700 "$dir"
chmod 400 "$dir"/*

echo
echo "VAPID_PUBLIC_KEY=$(cat "$dir/vapid_public_key")"
echo
echo "Agora:"
echo "1. Guarde duas cópias de $dir/master_key FORA deste servidor. Sem ela, nada pode ser lido."
echo "2. Preencha $dir/smtp_url, no formato smtps://usuario:senha@servidor:465."
