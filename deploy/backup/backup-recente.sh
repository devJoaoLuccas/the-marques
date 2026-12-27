#!/bin/sh
# O contêiner fica "unhealthy" no Portainer quando passa de 26 horas sem uma cópia nova.
last="$(cat /backup/.ultimo 2>/dev/null || echo 0)"
[ $(($(date +%s) - last)) -lt 93600 ]
