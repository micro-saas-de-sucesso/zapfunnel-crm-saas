// Fotos das telas usadas no site, com uma loja inventada. Rode logo depois de `liga.sh`: node vitrine.mjs PASTA
import {createRequire} from "node:module"; import fs from "node:fs"; const {chromium}=createRequire("/")(process.env.HOME+"/.cache/pw-claude/node_modules/playwright")
const D=(process.argv[2]||(process.env.ZFT||process.env.HOME+'/.cache/zf-teste')+'/vitrine')+'/';fs.mkdirSync(D,{recursive:true});const B='http://localhost:3199',F='http://localhost:54399'
const {TOK}=await fetch(F+'/_estado').then(r=>r.json()),U=JSON.parse(Buffer.from(TOK.cli.split('.')[1],'base64url')).sub
const por=async(t,l)=>{const r=await fetch(`${F}/rest/v1/${t}`,{method:'POST',headers:{authorization:'Bearer x','content-type':'application/json',prefer:'return=representation'},body:JSON.stringify(l.map(x=>({user_id:U,...x})))});if(!r.ok)throw new Error(t+' '+await r.text());return r.json()}
const ha=min=>new Date(Date.now()-min*6e4).toISOString(),dia=1440
const [con]=await por('wa_connections',[{label:'Loja',channel:'qr',phone:'+55 48 90000-1111',status:'connected',qr_token:'x',connected_at:ha(20*dia),session:{instance:'zf-vitrine',sync:{estado:'pronto',feitas:12,total:12,mensagens:900,conversas:12,versao:3,arquivou:true,fim:ha(3)}}}])
// nome, etiquetas, etapa, valor, há quantos minutos, não lidas, última conversa (e = entrou, s = saiu)
const G=[
 ['Marina Prado',['cozinha','indicação'],'proposta',18400,2,0,[['e','Oi! Vi a cozinha que vocês fizeram para a Lia e adorei.'],['s','Que bom, Marina! Me conta: qual a medida da parede?'],['e','3,20 m, com a pia no meio e a geladeira no canto.'],['s','Perfeito. Com bancada de quartzo ou granito?'],['e','Quartzo branco. E queria os armários até o teto.'],['s','Fiz a conta com portas até o teto e gavetas com amortecedor: R$ 18.400, em até 10 vezes.'],['e','Cabe no que eu pensei. Dá para instalar antes do fim de janeiro?'],['s','Dá sim. Fechando esta semana, instalamos no dia 26 de janeiro.'],['e','Ótimo! Pode me mandar o contrato?']]],
 ['Otávio Ramos',['escritório'],'qualificado',9600,14,2,[['s','Bom dia, Otávio! Conseguiu ver o desenho?'],['e','Vi sim, gostei da mesa em L'],['e','Dá para trocar o puxador?']]],
 ['Lia Teles',['cliente','cozinha'],'ganho',21300,46,0,[['e','Ficou linda! Todo mundo elogiou'],['s','Ficamos felizes, Lia! Qualquer ajuste é só chamar.']]],
 ['Bruno Sá',['quarto'],'em_conversa',7200,71,1,[['s','Oi, Bruno! Obrigado pelo contato. Como posso ajudar?'],['e','Quero um guarda-roupa com porta de correr']]],
 ['Helena Couto',['banheiro'],'proposta',5400,128,0,[['s','Mandei a proposta do gabinete com a cuba.'],['e','Recebi, vou ver com meu marido e te falo']]],
 ['Condomínio Ilha Sul',['empresa'],'proposta',32800,190,0,[['e','A assembleia aprovou o orçamento do salão'],['s','Que notícia boa! Vou preparar o contrato.']]],
 ['Davi Moraes',['quarto','novo'],'novo',0,240,1,[['e','Boa tarde, vocês fazem cama com baú?']]],
 ['Rita Fontes',['cliente'],'ganho',12750,1300,0,[['s','Instalação concluída, Rita!'],['e','Obrigada pelo cuidado, a equipe foi ótima']]],
 ['Paulo Neri',['escritório','empresa'],'qualificado',15900,1420,0,[['e','São seis estações de trabalho'],['s','Consigo visitar na quinta às 10h, pode ser?']]],
 ['Aline Duarte',['cozinha','novo'],'novo',0,1500,0,[['e','Queria um orçamento de cozinha pequena'],['s','Claro, Aline! Me manda uma foto do espaço?']]],
 ['Caio Brandt',['sala'],'em_conversa',6300,2890,0,[['e','O painel é para uma TV de 65'],['s','Anotado. Prefere com nicho iluminado?']]],
 ['Sofia Lemos',['quarto'],'qualificado',8900,3010,0,[['e','Pode ser em MDF amadeirado'],['s','Vou incluir no desenho.']]],
 ['Igor Pacheco',['sala'],'perdido',4100,8000,0,[['e','Vou deixar para o ano que vem'],['s','Sem problema, Igor. Quando quiser é só chamar.']]],
 ['Escola Pequeno Passo',['empresa','cliente'],'ganho',27600,11000,0,[['e','As crianças amaram os armários baixos']]]]
const R=[[10,'Bom dia!'],[4,'Pode ser na quinta?'],[7,'Consegui medir aqui'],[3,'Perfeito, combinado'],[9,'Vocês atendem em São José?'],[6,'Qual o prazo?']]
const cont=await por('contacts',G.map(([n,tg],i)=>({name:n,wa_id:'55489990000'+String(10+i),phone:'+55 48 99900-00'+String(10+i),tags:tg,created_at:ha([3,3,40,2,5,12,1,30,9,2,6,4,28,33][i]*dia-200)})))
const conv=await por('conversations',G.map((g,i)=>({contact_id:cont[i].id,connection_id:con.id,last_message:g[6].at(-1)[1],last_message_at:ha(g[4]),unread:g[5],status:'open',created_at:ha(g[4]+4000)})))
await por('leads',G.map((g,i)=>({contact_id:cont[i].id,conversation_id:conv[i].id,name:g[0],phone:cont[i].phone,stage:g[2],value:g[3]*100,position:i,created_at:ha([3,3,26,2,5,12,.3,20,9,1,6,4,28,24][i]*dia),updated_at:ha(g[4])})))
const M=[];let z=0;const poe=(i,d,b,min)=>M.push({conversation_id:conv[i].id,direction:d==='e'?'in':'out',body:b,wa_message_id:'V'+(++z),status:d==='e'?'received':'read',created_at:ha(min)})
G.forEach((g,i)=>g[6].forEach(([d,b],k)=>poe(i,d,b,g[4]+(g[6].length-1-k)*(i?6:2.4))))
// dois meses de movimento, mais forte nos dias úteis e no horário comercial
let s=7;const ac=()=>(s=(s*16807)%2147483647)/2147483647
for(let d=1;d<=60;d++){const x=new Date(Date.now()-d*864e5),util=![0,6].includes(x.getDay()),q=Math.round((util?22:7)*(1.35-d*.011)*(.75+ac()*.5));for(let k=0;k<q;k++){const h=new Date(x);h.setHours([9,10,10,11,11,14,14,15,15,16,16,17,18,20][Math.floor(ac()*14)],Math.floor(ac()*58),0,0);const i=Math.floor(ac()*14),min=(Date.now()-h)/6e4;if(min<g0(i))continue;poe(i,'e',R[k%6][1],min);if(ac()<.86)poe(i,'s','Certo! Já te respondo com os detalhes.',min-(4+ac()*14))}}
function g0(i){return G[i][4]+90}
for(let k=0;k<M.length;k+=400)await por('messages',M.slice(k,k+400))
await por('broadcasts',[{name:'Condição de janeiro',message:'Oi, {nome}! Em janeiro a instalação sai sem custo para projetos de cozinha.',status:'sent',audience:{tags:['cozinha']},total:42,sent_count:42,failed_count:0,created_at:ha(5*dia)},{name:'Clientes de 2025',message:'Oi, {nome}! Já faz um ano da sua instalação. Quer uma revisão das dobradiças?',status:'scheduled',scheduled_at:new Date(Date.now()+3*864e5).toISOString(),audience:{tags:['cliente']},total:67,sent_count:0,failed_count:0,created_at:ha(dia)}]).catch(e=>console.log(e.message))
const b=await chromium.launch({channel:'chrome'})
const sess=JSON.stringify({access_token:TOK.cli,token_type:'bearer',expires_in:4e6,expires_at:4e9,refresh_token:'r',user:{id:U,email:'camila@exemplo.test',user_metadata:{full_name:'Camila Exemplo'},app_metadata:{},aud:'authenticated',created_at:'2026-01-01T00:00:00Z'}})
const nova=async(w,h)=>{const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,reducedMotion:'reduce',locale:'pt-BR',timezoneId:'America/Sao_Paulo',isMobile:w<500,hasTouch:w<500});await c.addInitScript(x=>{localStorage.setItem('zf-tema','claro');localStorage.setItem('zf-cookies','rejected');for(const n of['sb-localhost-auth-token','zapfunnel-auth'])localStorage.setItem(n,x)},sess);const g=await c.newPage();g.setDefaultTimeout(8000);return g}
const foto=async(g,n)=>{await g.waitForTimeout(900);await g.addStyleTag({content:'.react-flow__attribution,[data-sonner-toaster]{display:none!important}'});await g.screenshot({path:D+n+'.png'});console.log(n)}
const passo=async(n,f)=>{try{await f()}catch(e){console.log('FALHOU',n,e.message.slice(0,200))}}
const g=await nova(1366,860)
await passo('painel',async()=>{await g.goto(B+'/dashboard');await foto(g,'painel')})
await passo('conversas',async()=>{await g.goto(B+'/inbox');await g.click('main >> text=Marina Prado');await foto(g,'conversas')})
await passo('ficha',async()=>{await g.locator('main header button, main button').filter({hasText:'Marina Prado'}).last().click();await foto(g,'ficha')})
await passo('funil',async()=>{const f=await nova(1560,860);await f.goto(B+'/funil');await foto(f,'funil')})
await passo('automacoes',async()=>{await g.goto(B+'/automacoes');await g.waitForTimeout(700);const m=g.locator('text=Ver modelos prontos');if(await m.count())await m.click();await g.click('button:has-text("Retomada com limite")');await g.waitForSelector('.react-flow__node');await foto(g,'automacao')})
for(const r of['contatos','broadcast','integracoes','conectar','flows'])await passo(r,async()=>{await g.goto(B+'/'+r);await foto(g,r)})
await passo('relatorios',async()=>{const f=await nova(1366,1180);await f.goto(B+'/relatorios');await foto(f,'relatorios')})
await passo('conversa',async()=>{const f=await nova(1024,716);await f.goto(B+'/inbox');await f.click('main >> text=Marina Prado');await f.addStyleTag({content:'.papel .sticky{visibility:hidden}'});await f.waitForTimeout(1200);const r=await f.locator('.papel').first().boundingBox();await f.screenshot({path:D+'conversa.png',clip:{x:r.x,y:r.y,width:r.width,height:r.height}});console.log('conversa',r)})
await passo('desenho',async()=>{const f=await nova(1366,860);await f.goto(B+'/automacoes');await f.waitForTimeout(900);await f.locator('text=Retomada com limite').first().click();await f.waitForSelector('.react-flow__node');await f.waitForTimeout(900);await f.addStyleTag({content:'.react-flow__attribution,.react-flow__minimap{display:none!important}'});const r=await f.locator('.react-flow').boundingBox();const c={x:r.x+300,y:r.y+60,width:735,height:542};await f.screenshot({path:D+'desenho.png',clip:c});console.log('desenho',r)})
const m=await nova(390,850)
await passo('celular',async()=>{await m.goto(B+'/inbox');await foto(m,'celular-lista');await m.click('main >> text=Marina Prado');await foto(m,'celular-conversa');await m.goto(B+'/funil');await foto(m,'celular-funil')})
await b.close()
