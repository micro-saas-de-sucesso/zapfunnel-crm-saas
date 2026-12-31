#!/bin/bash
# Põe (ou tira) o complemento no Evolution da VPS. O WhatsApp fica cerca de 1 minuto sem conexão.
#   ./aplicar.sh          monta uma camada fina e troca o serviço
#   ./aplicar.sh voltar   volta à imagem original
# Para antes de subir (escala 0, depois 1): duas cópias ligadas no mesmo número derrubam a conexão.
set -euo pipefail
S=(ssh -i ~/.ssh/nexodesk-vps -o BatchMode=yes root@77.216.203.35)
IMG=evolution-zapfunnel:2.3.7-2; [ "${1:-}" = voltar ] && IMG=evoapicloud/evolution-api:v2.3.7
if [ "${1:-}" != voltar ]; then
  COPYFILE_DISABLE=1 tar c -C "$(dirname "$0")" Dockerfile complemento.mjs | "${S[@]}" 'rm -rf /opt/evolution-zapfunnel && mkdir -p /opt/evolution-zapfunnel && tar x -C /opt/evolution-zapfunnel && docker build -q -t evolution-zapfunnel:2.3.7-2 /opt/evolution-zapfunnel'
fi
"${S[@]}" "docker service scale saas_evolution-api=0 && docker service update --no-resolve-image --image $IMG saas_evolution-api --detach && docker service scale saas_evolution-api=1 && docker service ls | grep 'saas_evolution-api '"
