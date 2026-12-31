// Acrescenta duas coisas ao Evolution API 2.3.7:
//  1. chat/fetchPrivacySettings também devolve `zapfunnel`: o que está arquivado, bloqueado e apagado no celular, e de
//     qual telefone é cada código "@lid";
//  2. chat/findMessages também devolve o `status` gravado (enviada, entregue, lida).
// Só lê: não arquiva, não bloqueia e não envia nada. Uso: node complemento.mjs <main.js> [<main.mjs>]
import fs from "node:fs"

// Lê os blocos à parte, sem tocar no estado guardado pelo Evolution. Registro cifrado com chave que este aparelho
// não tem é pulado (e a chave que volta do Redis como texto é convertida): a leitura original desistia do bloco inteiro
// por causa de um só. `regular_low` guarda as arquivadas; `regular_high`, as conversas apagadas ou limpas e as mensagens
// apagadas só para a própria pessoa. `lids` diz de qual telefone é cada código "@lid" que o servidor já conhece.
const LER = `(async(c,db)=>{const A=globalThis.__zf||(globalThis.__zf=new Map()),k=this.instanceId,g=A.get(k);if(g&&Date.now()-g.em<6e4)return g.v;
try{const B=await import("baileys"),arq=new Set,ap={},li={},ms=new Set,n={registros:0,pulados:0,apagadas:0},chave=async id=>{const y=(await c.authState.keys.get("app-state-sync-key",[id]))[id];return y&&typeof y.keyData==="string"?{...y,keyData:Buffer.from(y.keyData,"base64")}:y};
const bloq=(await c.fetchBlocklist()).filter(Boolean);
const ver=(m,a,x)=>{const v=a&&a.value||{},t=x[0],sai=m.operation===1;if(t==="archive"&&v.archiveChatAction)!sai&&v.archiveChatAction.archived?arq.add(x[1]):arq.delete(x[1]);
else if(!sai&&(t==="deleteChat"||t==="clearChat")){const z=v.deleteChatAction||v.clearChatAction||{},r=Number(z.messageRange&&z.messageRange.lastMessageTimestamp||0)*1e3,em=Number(v.timestamp||0)||r,d=t==="deleteChat"?ap:li;n.apagadas++;if(em>(d[x[1]]||0))d[x[1]]=em}
else if(!sai&&t==="deleteMessageForMe")ms.add(x[2])};
const ler=async l=>{for(const m of l||[]){n.registros++;try{await B.decodeSyncdMutations([m],{version:0,hash:Buffer.alloc(128),indexValueMap:{}},chave,({syncAction:a,index:x})=>ver(m,a,x),!1)}catch(e){n.pulados++;n.motivo=String(e&&e.message).slice(0,40)}}};
for(const bloco of["regular_low","regular_high"]){try{let v=0,mais=!0;for(let i=0;mais&&i<20;i++){const r=await c.query({tag:"iq",attrs:{to:"s.whatsapp.net",xmlns:"w:sync:app:state",type:"set"},content:[{tag:"sync",attrs:{},content:[{tag:"collection",attrs:{name:bloco,version:String(v),return_snapshot:String(!v)}}]}]});
const d=(await B.extractSyncdPatches(r,{}))[bloco];if(!d)break;if(d.snapshot){await ler(d.snapshot.records);v=Number(d.snapshot.version.version)}
for(const p of d.patches){if(p.externalMutations)p.mutations.push(...(await B.downloadExternalPatch(p.externalMutations,{})).mutations);await ler(p.mutations);v=Number(p.version.version)}mais=d.hasMorePatches&&(d.patches.length||d.snapshot)}}catch(e){if(bloco==="regular_low")throw e;n.erro=String(e&&e.message).slice(0,60)}}
const lids={};try{const w={instanceId:k,remoteJid:{endsWith:"@lid"}},q={where:w,select:{remoteJid:!0}},t=[...new Set([...(await db.contact.findMany(q)),...(await db.chat.findMany(q))].map(x=>x.remoteJid.split("@")[0].split(":")[0]))];
for(let i=0;i<t.length;i+=200){const o=t.slice(i,i+200).map(x=>x+"_reverse"),r=await c.authState.keys.get("lid-mapping",o);for(const y of o)if(r[y])lids[y.replace("_reverse","@lid")]=String(r[y])}}catch(e){n.erroLid=String(e&&e.message).slice(0,60)}
const s={arquivadas:[...arq],bloqueados:bloq,apagadas:ap,limpas:li,mensagensApagadas:[...ms].slice(-4000),lids,leitura:n};A.set(k,{em:Date.now(),v:s});return s}catch(e){this.logger.warn("zapfunnel: "+(e&&e.message))}})(this.client,this.prismaRepository)`.replace(/\n/g, "")

const TROCAS = [
  ["async fetchPrivacySettings(){let e=await this.client.fetchPrivacySettings();return{", `async fetchPrivacySettings(){let e=await this.client.fetchPrivacySettings();return{zapfunnel:await ${LER},`],
  ["source:!0,contextInfo:!0,MessageUpdate:{select:{status:!0}}}})).map(", "source:!0,contextInfo:!0,status:!0,MessageUpdate:{select:{status:!0}}}})).map("],
]
for (const arq of process.argv.slice(2)) {
  let s = fs.readFileSync(arq, "utf8")
  for (const [antes, depois] of TROCAS) {
    if (s.split(antes).length !== 2) { console.error(`${arq}: trecho não encontrado uma única vez; versão diferente da 2.3.7?`); process.exit(1) }
    s = s.replace(antes, () => depois)
  }
  fs.writeFileSync(arq, s); console.log("ok", arq)
}
