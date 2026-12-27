# Publicação

## O que é preciso ter

- Um servidor com Docker e Portainer, com as portas 80 e 443 livres.
- Um domínio apontando para o servidor. Avisos e instalação do app exigem HTTPS, que o Caddy configura sozinho.
- Um serviço de e-mail com SMTP, e os registros SPF e DKIM dele no domínio.
- Um lugar fora do servidor para o backup, aceito pelo [rclone](https://rclone.org/overview/).
- Para entrar com Google: um cliente OAuth do tipo "Aplicativo da Web", com o endereço de retorno `https://SEU_DOMINIO/api/v1/auth/google/callback`.

## Primeira vez

1. **Publique as imagens.** `git tag v0.1.0 && git push origin v0.1.0`. O GitHub monta e envia as três. Se elas ficarem privadas, cadastre o registro `ghcr.io` no Portainer com um token de leitura.
2. **Crie os segredos no servidor.** Copie `deploy/preparar-servidor.sh` para lá e rode como root. Ele sorteia as chaves e nunca troca um arquivo que já existe.
3. **Guarde duas cópias de `master_key` fora do servidor.** Sem ela, nem o backup pode ser lido.
4. **Crie a chave do backup no seu computador**, com `age-keygen -o backup.key`. A linha `age1...` vai para o Portainer. O arquivo fica com você.
5. **Preencha os arquivos** em `/opt/the-marques/segredos`: `smtp_url`, `rclone_conf` e, se usar, `google_client_secret`.
6. **Crie a stack no Portainer** a partir de `deploy/compose.prod.yml`, com estas variáveis:

| Variável               | Exemplo                                |
| ---------------------- | -------------------------------------- |
| `VERSAO`               | `v0.1.0`                               |
| `APP_DOMAIN`           | `app.exemplo.com`                      |
| `MAIL_FROM`            | `The Marques <avisos@exemplo.com>`     |
| `VAPID_PUBLIC_KEY`     | mostrada no passo 2                    |
| `VAPID_SUBJECT`        | `mailto:contato@exemplo.com`           |
| `BACKUP_AGE_RECIPIENT` | `age1...`, do passo 4                  |
| `BACKUP_REMOTE`        | `destino:pasta`, como no `rclone_conf` |
| `GOOGLE_CLIENT_ID`     | vazio esconde o botão                  |

7. **Confira** `https://SEU_DOMINIO/health`. Os três valores certos são `ok`, `true` e `true`.

## Atualizar e voltar

Troque `VERSAO` na stack e publique de novo. A migração roda antes de a API nova subir. Para voltar, use a versão anterior: cada migração mantém o banco compatível com ela.

## Backup

Sai uma cópia por dia, às 3h, já cifrada. O servidor só tem a chave pública, então nem ele consegue abrir as cópias. O contêiner `backup` fica como `unhealthy` quando passa de 26 horas sem uma cópia nova.

Teste a restauração uma vez por mês, em um banco novo:

```bash
docker exec the-marques-postgres-1 createdb -U marques restaurado
docker cp backup.key the-marques-backup-1:/tmp/backup.key
docker exec -it the-marques-backup-1 sh
ls /backup
restaurar.sh /backup/ARQUIVO /tmp/backup.key "$(sed 's#/marques$#/restaurado#' /run/secrets/database_url)"
rm /tmp/backup.key
```

Para usar o banco restaurado, troque o nome no fim de `database_url` e reinicie `api`, `worker` e `backup`.

## Trocar a chave mestra

Faça isso se houver suspeita de que ela vazou. O app continua no ar.

1. Copie o conteúdo de `master_key` para `master_key_previous` e grave uma chave nova (`openssl rand -hex 32`) em `master_key`.
2. Reinicie `api` e `worker`. As duas chaves passam a valer.
3. Rode `docker exec the-marques-api-1 node dist/cli/rotate-master-key.js`.
4. Esvazie `master_key_previous` e reinicie de novo.
5. Guarde duas cópias da chave nova. Mantenha a antiga enquanto existir backup feito com ela.
