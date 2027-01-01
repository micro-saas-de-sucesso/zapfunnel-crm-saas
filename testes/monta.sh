set -e
T=${ZFT:-~/.cache/zf-teste}/app; O=${ZFO:-~/.cache/zf-build}; mkdir -p $T
rsync -a --delete --exclude .git --exclude .next --exclude node_modules --exclude '._*' --exclude '.env*' $O/ $T/
rm -rf $T/node_modules; cp -cR $O/node_modules $T/node_modules
cd $T
perl -pi -e 's#connect-src .self.#$& http://localhost:54399#; s#"upgrade-insecure-requests",?##' next.config.mjs
perl -pi -e 's#https://integrate.api.nvidia.com/v1/chat/completions#http://localhost:54399/ia#' lib/ia.ts
cat > .env.local <<X
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54399
NEXT_PUBLIC_SUPABASE_ANON_KEY=exemplo
SUPABASE_SERVICE_ROLE_KEY=exemplo-servico
ADMIN_EMAILS=dono@exemplo.test
NEXT_PUBLIC_ADMIN_EMAILS=dono@exemplo.test
NEXT_PUBLIC_TFA_GATEWAY=http://localhost:54399/tfa
EVOLUTION_API_URL=http://localhost:54399/evo
EVOLUTION_API_KEY=exemplo
CHATWOOT_URL=http://localhost:54399/chatw
CHATWOOT_INBOX_IDENTIFIER=exemplo
NVIDIA_API_KEY=exemplo
CRON_SECRET=exemplo-relogio
ZF_TESTE_DESVIO=http://localhost:54399/ext
X
npx next build </dev/null 2>&1 | tail -${1:-25}
grep -n "upgrade\|54399" next.config.mjs | head -5
