// Servidor da Evolution no painel do administrador: lista, trazer do Manager, avisos, devolver. Rodar depois do liga.sh.
import {createHmac} from 'node:crypto'
const B='http://localhost:3199',F='http://localhost:54399',est=()=>fetch(F+'/_estado').then(r=>r.json()),{TOK}=await est()
const R='/api/admin/evolution',api=async(b,k='adm',p=R,m)=>{const r=await fetch(B+p,{method:m||(b?'POST':'GET'),headers:{authorization:'Bearer '+TOK[k],'content-type':'application/json',cookie:PASSE},body:b?JSON.stringify(b):undefined});const t=await r.text();return{s:r.status,t,...(()=>{try{return JSON.parse(t)}catch{return{}}})()}}
let ok=0,ruim=0,PASSE='';const t=(n,c,x='')=>{c?ok++:(ruim++,console.log('FALHOU',n,JSON.stringify(x)?.slice(0,500)))}
t('sem conta nao entra',(await fetch(B+R)).status===401);t('cliente nao entra',(await api(null,'cli')).s===403)
let r=await api();t('admin sem segunda etapa nao entra',r.s===403,r.s)
{const u='00000000-0000-4000-8000-000000000001',x=Date.now()+36e5;PASSE=`zf_2fa=${x}.${createHmac('sha256','2fa:exemplo-servico').update(`${u}.${x}`).digest('base64url')}`}
r=await api();const acha=(r,n)=>r.instancias?.find(i=>i.nome===n)
t('lista',r.s===200&&r.servidor?.versao==='2.3.7'&&r.instancias.length>=3,r);t('a chave nao sai',!/segredo-da-instancia|abc-segredo|"exemplo"/.test(r.t))
t('sem dono',acha(r,'manual loja')?.dono===null&&acha(r,'manual loja').aviso==='nenhum',acha(r,'manual loja'));t('avisa outro sistema',acha(r,'manual_outra').avisoPara==='n8n.exemplo.test',acha(r,'manual_outra'))
r=await api({acao:'adotar',nome:'manual_caida'});t('caida nao vem',r.s===400,r);r=await api({acao:'adotar',nome:'nao tem'});t('inexistente',r.s===404,r)
r=await api({acao:'adotar',nome:'manual_outra'});t('pede confirmacao antes de trocar',r.s===409&&r.avisoPara==='n8n.exemplo.test',r);let e=await est();t('nada mudou',e.WH.manual_outra.url.includes('n8n')&&!e.T.wa_connections.some(c=>c.session?.instance==='manual_outra'))
r=await api({acao:'adotar',nome:'manual loja',rotulo:'Filial'});e=await est();let c=e.T.wa_connections.find(c=>c.session?.instance==='manual loja');t('trouxe',r.s===200&&c?.label==='Filial'&&c.status==='connected'&&c.session.adotada&&c.phone,[r,c]);t('avisos apontam para ca',/\/api\/whatsapp\/webhook\?c=[a-f0-9]{32}$/.test(e.WH['manual loja']?.url)&&e.WH['manual loja'].enabled,e.WH)
t('duas vezes nao',(await api({acao:'adotar',nome:'manual loja'})).s===409)
r=await api({acao:'reiniciar',nome:'manual loja'});t('reinicia',r.s===200&&(await est()).evoRotas.some(x=>x.includes('instance/restart/manual%20loja')),r)
r=await api({acao:'devolver',nome:'manual loja'});e=await est();c=e.T.wa_connections.find(x=>x.id===c.id);t('devolveu sem apagar',r.s===200&&c.status==='disconnected'&&!c.session.instance&&e.WH['manual loja'].enabled===false&&!e.evoRotas.some(x=>/(logout|delete)\/manual/.test(x)),[r,c,e.evoRotas.slice(-5)])
r=await api({acao:'adotar',nome:'manual_outra',trocar:true});e=await est();c=e.T.wa_connections.find(c=>c.session?.instance==='manual_outra');t('troca com confirmacao',r.s===200&&c,r)
r=await api(null,'adm','/api/whatsapp/connection?id='+c.id,'DELETE');e=await est();t('desligar adotada nao apaga do servidor',r.s===200&&!e.T.wa_connections.some(x=>x.id===c.id)&&!e.evoRotas.some(x=>/(logout|delete)\/manual/.test(x)),r)
const cli=e.T.wa_connections.find(c=>c.session?.instance&&!c.session.adotada);if(cli){r=await api({acao:'devolver',nome:cli.session.instance});t('numero daqui nao se devolve',r.s===400,r)}
console.log(ok,'certos,',ruim,'falhas');process.exit(ruim?1:0)
