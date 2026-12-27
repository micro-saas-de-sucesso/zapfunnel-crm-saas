// Acrescenta duas coisas ao Evolution API 2.3.7:
//  1. chat/fetchPrivacySettings também devolve `zapfunnel`: o que está arquivado e bloqueado no celular;
//  2. chat/findMessages também devolve o `status` gravado (enviada, entregue, lida).
// Só lê: não arquiva, não bloqueia e não envia nada. Uso: node complemento.mjs <main.js> [<main.mjs>]
import fs from "node:fs"

// Lê o bloco das arquivadas à parte, sem tocar no estado guardado pelo Evolution. Registro cifrado com chave que
// este aparelho não tem é pulado (e a chave que volta do Redis como texto é convertida): a leitura original desistia do bloco inteiro por causa de um só.
const LER = `(async c=>{const A=globalThis.__zf||(globalThis.__zf=new Map()),k=this.instanceId,g=A.get(k);if(g&&Date.now()-g.em<6e4)return g.v;
try{const B=await import("baileys"),arq=new Set,n={registros:0,pulados:0},chave=async id=>{const y=(await c.authState.keys.get("app-state-sync-key",[id]))[id];return y&&typeof y.keyData==="string"?{...y,keyData:Buffer.from(y.keyData,"base64")}:y};
const bloq=(await c.fetchBlocklist()).filter(Boolean);
const ler=async l=>{for(const m of l||[]){n.registros++;try{await B.decodeSyncdMutations([m],{version:0,hash:Buffer.alloc(128),indexValueMap:{}},chave,({syncAction:a,index:x})=>{const z=a&&a.value&&a.value.archiveChatAction;if(x[0]!=="archive"||!z)return;m.operation!==1&&z.archived?arq.add(x[1]):arq.delete(x[1])},!1)}catch(e){n.pulados++;n.motivo=String(e&&e.message).slice(0,40)}}};
let v=0,mais=!0;for(let i=0;mais&&i<20;i++){const r=await c.query({tag:"iq",attrs:{to:"s.whatsapp.net",xmlns:"w:sync:app:state",type:"set"},content:[{tag:"sync",attrs:{},content:[{tag:"collection",attrs:{name:"regular_low",version:String(v),return_snapshot:String(!v)}}]}]});
const d=(await B.extractSyncdPatches(r,{})).regular_low;if(!d)break;if(d.snapshot){await ler(d.snapshot.records);v=Number(d.snapshot.version.version)}
for(const p of d.patches){if(p.externalMutations)p.mutations.push(...(await B.downloadExternalPatch(p.externalMutations,{})).mutations);await ler(p.mutations);v=Number(p.version.version)}mais=d.hasMorePatches&&(d.patches.length||d.snapshot)}
const s={arquivadas:[...arq],bloqueados:bloq,leitura:n};A.set(k,{em:Date.now(),v:s});return s}catch(e){this.logger.warn("zapfunnel: "+(e&&e.message))}})(this.client)`.replace(/\n/g, "")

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
