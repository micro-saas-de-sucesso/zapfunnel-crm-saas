// Contatos repetidos e o que foi apagado no celular. Rodar depois do motor.mjs.
import {randomUUID as id} from 'node:crypto'
const B='http://localhost:3199',F='http://localhost:54399',est=()=>fetch(F+'/_estado').then(r=>r.json()),eu='00000000-0000-4000-8000-000000000002',{TOK}=await est()
const cli=(p,m='GET',b)=>fetch(B+'/api'+p,{method:m,headers:{authorization:'Bearer '+TOK.cli,'content-type':'application/json'},body:b?JSON.stringify(b):undefined}).then(async r=>({s:r.status,...(await r.json().catch(()=>({})))}))
const poe=(t,v)=>fetch(`${F}/rest/v1/${t}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(v)}),falso=(p,b)=>fetch(F+p,{method:'POST',body:JSON.stringify(b)})
let ok=0,ruim=0;const t=(n,c,x='')=>{c?ok++:(ruim++,console.log('FALHOU',n,JSON.stringify(x)?.slice(0,400)))}
const h=min=>new Date(Date.now()-min*6e4).toISOString(),con=(await est()).T.wa_connections.find(c=>c.user_id===eu&&c.status==='connected'&&c.session?.instance)
const pes=(wa_id,name,phone,x={})=>({id:id(),user_id:eu,wa_id,name,phone,created_at:h(9999),...x}),conv=(contact_id,min,x={})=>({id:id(),user_id:eu,contact_id,last_message:'ultima',last_message_at:h(min),unread:0,status:'open',...x}),msg=(conversation_id,wa,min,body='texto '+wa)=>({id:id(),user_id:eu,conversation_id,direction:'in',body,wa_message_id:wa,status:'delivered',created_at:h(min)})
const foto=n=>`https://pps.whatsapp.net/v/t61/${n}_n.jpg?oe=7FFFFFFF`
// 1: o WhatsApp diz de quem é o código; os dois têm conversa, com uma mensagem igual
const a=pes('5548922220001','Ana Repetida','5548922220001',{tags:['vip']}),a2=pes('71000000009001@lid','Ana R',null,{notes:'liga cedo'}),ca=conv(a.id,50),ca2=conv(a2.id,5,{unread:2})
// 2: código antigo gravado como telefone. 3: mesma foto. 4: homônimos continuam dois. 5: bloqueado sem nome some
const b=pes('71000000009002','Beto','71000000009002'),b2=pes('71000000009002@lid','Beto',null),cb=conv(b.id,30)
const c=pes('5548922220003','Caique','5548922220003',{avatar_url:foto('1_2_3')}),c2=pes('71000000009003@lid','Caique C',null,{avatar_url:foto('1_2_3')})
const d=pes('5548922220004','Maria','5548922220004'),d2=pes('5548922220005','Maria','5548922220005')
const o=pes('71000000009009@lid','Contato 0009',null),o2=pes('71000000009008@lid','Contato 0008',null),co2=conv(o2.id,20)
// 6: apagadas no celular
const e1=pes('5548922220006','Elis','5548922220006'),ce=conv(e1.id,60,{unread:3}),f=pes('5548922220007','Fabio','5548922220007'),cf=conv(f.id,2)
await poe('contacts',[a,a2,b,b2,c,c2,d,d2,o,o2,e1,f]);await poe('conversations',[ca,ca2,cb,co2,ce,cf]);await poe('leads',[{id:id(),user_id:eu,contact_id:a.id,name:'Ana',stage:'proposta',value:500},{id:id(),user_id:eu,contact_id:a2.id,name:'Ana',stage:'novo',value:0},{id:id(),user_id:eu,contact_id:c2.id,name:'Caique',stage:'ganho',value:9}])
await poe('messages',[msg(ca.id,'U1',51),msg(ca.id,'U2',50),msg(ca2.id,'U2',50),msg(ca2.id,'U3',5),msg(ce.id,'E1',60),msg(cf.id,'F1',90),msg(cf.id,'F2',2),msg(cf.id,'F3',1,'para mim')])
await falso('/_zap',{zap:{arquivadas:[],bloqueados:['70000000000099@lid'],lids:{'71000000009001@lid':'5548922220001'},apagadas:{'5548922220006@s.whatsapp.net':Date.now()-30*6e4,'5548922220007@s.whatsapp.net':Date.now()-30*6e4},limpas:{},mensagensApagadas:['F3']}})
await cli('/conversations','PATCH',{id:ca.id,acao:'fixar'})
let r=await cli('/whatsapp/aparelho','PATCH',{id:con.id,acao:'conferir'}),x=await est(),C=x.T.contacts,V=x.T.conversations,M=x.T.messages;t('conferiu',r.leu===true,r)
const A=C.filter(y=>/Ana R/.test(y.name));t('uma Ana so',A.length===1,A);t('com codigo e telefone',A[0].wa_id==='71000000009001@lid'&&A[0].phone==='5548922220001',A[0]);t('etiqueta e nota ficam',A[0].tags.includes('vip')&&A[0].notes==='liga cedo',A[0])
const va=V.filter(y=>y.contact_id===A[0].id);t('uma conversa so',va.length===1,va);t('tres mensagens, sem repetir',M.filter(m=>m.conversation_id===va[0].id).map(m=>m.wa_message_id).sort().join()==='U1,U2,U3',M.filter(m=>m.conversation_id===va[0].id));t('fica a data mais nova e as nao lidas',va[0].last_message_at===ca2.last_message_at&&va[0].unread===2,va[0])
t('nada solto',!M.some(m=>!V.some(y=>y.id===m.conversation_id))&&!V.some(y=>!C.some(z=>z.id===y.contact_id)));const la=x.T.leads.filter(l=>l.contact_id===A[0].id);t('um cartao no funil, o que tinha valor',la.length===1&&la[0].value===500,la)
t('codigo antigo unido',C.filter(y=>y.name==='Beto').length===1&&C.find(y=>y.name==='Beto').wa_id==='71000000009002@lid'&&!C.find(y=>y.name==='Beto').phone,C.filter(y=>y.name==='Beto'))
const K=C.filter(y=>/^Caique/.test(y.name));t('mesma foto unida, com o lead ganho',K.length===1&&x.T.leads.some(l=>l.contact_id===K[0].id&&l.stage==='ganho'),K)
t('homonimos continuam dois',C.filter(y=>y.name==='Maria').length===2);t('sem nome e sem nada sai',!C.some(y=>y.id===o.id));t('sem nome com conversa fica',C.some(y=>y.id===o2.id));t('bloqueado nao vira contato',!C.some(y=>y.wa_id==='70000000000099@lid'))
r=await cli('/conversations');const nomes=r.conversations.map(y=>y.contact?.name);t('apagada no celular some',!nomes.includes('Elis'),nomes);t('com mensagem depois continua',nomes.includes('Fabio'));t('a fixada continua fixada',r.conversations.find(y=>y.contact?.name===A[0].name)?.fixa===true)
t('nao vai para as arquivadas',!(await cli('/conversations?arquivadas=1')).conversations.some(y=>y.contact?.name==='Elis'));t('nem para o sino',!(await cli('/conversations?resumo=1')).itens.some(y=>y.contact?.name==='Elis'))
r=await cli('/conversations?id='+cf.id);t('so o que veio depois de apagar',r.messages.map(m=>m.wa_message_id).join()==='F2',r.messages);t('a lista acompanha',(await est()).T.conversations.find(y=>y.id===cf.id).last_message==='texto F2')
// a pessoa escreve de novo: a conversa volta, sem as mensagens antigas
await poe('messages',[msg(ce.id,'E2',0)]);await fetch(`${F}/rest/v1/conversations?id=eq.${ce.id}`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({last_message:'voltei',last_message_at:h(0),unread:1})})
r=await cli('/conversations');t('volta quando escreve',r.conversations.some(y=>y.contact?.name==='Elis'));r=await cli('/conversations?id='+ce.id);t('sem o que foi apagado',r.messages.map(m=>m.wa_message_id).join()==='E2',r.messages)
const antes=(await est()).T;await cli('/whatsapp/aparelho','PATCH',{id:con.id,acao:'conferir'});const depois=(await est()).T;t('repetir nao muda nada',['contacts','conversations','messages','leads'].every(k=>antes[k].length===depois[k].length))
await falso('/_zap',{zap:null});const er=(await est()).erros;t('sem erro no banco',!er.length,er);console.log(ok+' certos, '+ruim+' errados');process.exit(ruim?1:0)
