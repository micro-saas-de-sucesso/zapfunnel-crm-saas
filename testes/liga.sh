S=${ZFT:-~/.cache/zf-teste}
for p in 54399 3199; do lsof -ti tcp:$p -sTCP:LISTEN | xargs kill 2>/dev/null; done; sleep .5
nohup node $S/app/testes/falso.mjs > $S/falso.log 2>&1 </dev/null &
cd $S/app; nohup npx next start -p 3199 > $S/next.log 2>&1 </dev/null &
for i in $(seq 40); do curl -s -o /dev/null localhost:3199/login && break; sleep .3; done
