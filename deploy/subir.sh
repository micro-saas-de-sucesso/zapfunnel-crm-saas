#!/bin/sh
# Na VPS: /opt/zapfunnel/subir.sh [etiqueta]. Se a imagem nova não responder, volta a anterior.
set -e; N=zapfunnel; I=$N:${1:-1}
docker rm -f $N >/dev/null 2>&1 || true
docker run -d --name $N --restart unless-stopped --init --network easypanel --env-file /opt/$N/.env --memory 512m --cpus 1 --pids-limit 200 --cap-drop ALL --security-opt no-new-privileges --read-only --tmpfs /tmp:size=128m,mode=1777 --tmpfs /app/.next/cache:size=64m,mode=1777 --log-opt max-size=5m --log-opt max-file=2 $I >/dev/null
for i in $(seq 30); do docker exec $N node -e 'fetch("http://127.0.0.1:3000/",{redirect:"manual"}).then(r=>process.exit(r.status<500?0:1),()=>process.exit(1))' 2>/dev/null && { echo "no ar"; exit 0; }; sleep 1; done
docker logs --tail 30 $N; [ "$1" = anterior ] || { docker image inspect $N:anterior >/dev/null 2>&1 && exec "$0" anterior; }; exit 1
