#!/bin/bash
# No Mac, fora do HD: compila, envia o resultado e monta a imagem na VPS.
# As variáveis ficam em /opt/zapfunnel/.env; para compilar, são lidas de lá, só na memória.
set -euo pipefail; cd "$(dirname "$0")/.."; N=zapfunnel; V="ssh -i $HOME/.ssh/nexodesk-vps -o BatchMode=yes root@77.216.203.35"
for f in .env .env.local .env.production .env.production.local; do [ ! -e "$f" ] || { echo "tire o $f desta cópia antes de publicar"; exit 1; }; done
[ -d node_modules ] || npm ci --no-audit --no-fund
$V "cat /opt/$N/.env" </dev/null | python3 -c '
import os,sys
e=dict(os.environ)
for l in sys.stdin.read().split("\n"):
    k,s,v=l.partition("=")
    if s and not k.startswith("#"): e[k]=v
e["NEXT_TELEMETRY_DISABLED"]="1"
os.execvpe("npm",["npm","run","build"],e)'
T=$(mktemp -d "${TMPDIR:-/tmp}/$N.XXXX"); trap 'rm -rf "$T"' EXIT; cp -R .next/standalone "$T/app"; find "$T/app" -maxdepth 1 -name '.env*' -delete; cp -R .next/static "$T/app/.next/"; [ ! -d public ] || cp -R public "$T/app/"
# Partes nativas: troca as do Mac pelas do Linux.
if ls "$T/app/node_modules" | grep -qE '^(sharp|@img|@napi-rs)$'; then
  P=""; for x in sharp @napi-rs/canvas; do [ ! -d "$T/app/node_modules/$x" ] || P="$P $x@$(node -p "require('./node_modules/$x/package.json').version")"; done
  [ -z "$P" ] || { mkdir "$T/nat"; (cd "$T/nat"; echo '{}' > package.json; npm i --no-audit --no-fund --silent --os=linux --cpu=x64 --libc=musl $P); rm -rf "$T"/app/node_modules/@img/*darwin* "$T"/app/node_modules/@napi-rs/*darwin*; for g in @img @napi-rs; do [ ! -d "$T/nat/node_modules/$g" ] || { mkdir -p "$T/app/node_modules/$g"; cp -R "$T/nat/node_modules/$g/." "$T/app/node_modules/$g/"; }; done; rm -rf "$T/nat"; }
fi
cp deploy/Dockerfile deploy/subir.sh "$T/"
COPYFILE_DISABLE=1 tar czf - --no-xattrs -C "$T" . | $V "set -e; N=$N; D=\$(mktemp -d); tar xzf - -C \$D; cp \$D/subir.sh /opt/\$N/; chmod +x /opt/\$N/subir.sh; docker image inspect \$N:1 >/dev/null 2>&1 && docker tag \$N:1 \$N:anterior; docker build -q -t \$N:1 \$D >/dev/null; rm -rf \$D; /opt/\$N/subir.sh"
