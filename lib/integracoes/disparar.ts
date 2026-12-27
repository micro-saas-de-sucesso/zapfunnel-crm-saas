// As ligações de cada conta ficam em profiles.settings.integracoes, com as chaves cifradas.
import { createHmac, timingSafeEqual } from "crypto"
import { cifrar, decifrar } from "@/lib/automacao/cofre"
import { reais, telefone } from "@/lib/formato"
import { siteUrl } from "@/lib/saas"
import { semNome } from "@/lib/wa-contatos"
import { ACOES, type Aviso, type Dados } from "./servicos"
import { EVENTOS, type Ligada } from "./catalogo"

type Db = any
export type Guardada = Omit<Ligada, "endereco" | "codigo"> & { dados: string; renovado?: string }
export const NOMES: Record<string, string> = { novo: "Novo", em_conversa: "Em conversa", qualificado: "Qualificado", proposta: "Proposta", ganho: "Ganho", perdido: "Perdido" }

export const abrir = (g: Guardada): Dados => { try { return decifrar(g.dados) } catch { throw new Error("A chave guardada não abre mais. Conecte de novo.") } }
export const fechar = cifrar

/** Endereço por onde o canal entrega as mensagens. O código tem assinatura: não dá para adivinhar o de outra conta. */
const assina = (canal: string, dono: string) => createHmac("sha256", `canal:${process.env.SUPABASE_SERVICE_ROLE_KEY || ""}`).update(`${canal}.${dono}`).digest("hex").slice(0, 40)
export const enderecoDoCanal = (canal: string, dono: string) => `${siteUrl()}/api/canal/${canal}/${dono}.${assina(canal, dono)}`
export const verificador = (canal: string, dono: string) => assina(`${canal}:verificador`, dono)
export function donoDoCanal(canal: string, codigo: string): string | null {
  const [dono, s] = String(codigo).split("."), a = Buffer.from(assina(canal, dono || "")), b = Buffer.from(String(s || ""))
  return /^[0-9a-f-]{36}$/.test(dono || "") && a.length === b.length && timingSafeEqual(a, b) ? dono : null
}

export async function lerLigadas(db: Db, userId: string): Promise<Guardada[]> {
  const { data } = await db.from("profiles").select("settings").eq("id", userId).maybeSingle()
  return data?.settings?.integracoes || []
}
/** Relê antes de gravar: a pessoa pode ter mudado outra coisa nesse meio tempo. */
export async function gravarLigadas(db: Db, userId: string, muda: (l: Guardada[]) => Guardada[]) {
  const { data } = await db.from("profiles").select("settings").eq("id", userId).maybeSingle(), settings = data?.settings || {}
  await db.from("profiles").update({ settings: { ...settings, integracoes: muda(settings.integracoes || []) } }).eq("id", userId)
}

/** Monta o recado com o nome, o telefone e o link da conversa. */
export async function avisoDe(db: Db, userId: string, evento: string, dados: Record<string, any>): Promise<Aviso> {
  let c: any = null
  if (dados.contact_id) c = (await db.from("contacts").select("id,name,phone").eq("id", dados.contact_id).eq("user_id", userId).maybeSingle()).data
  else if (dados.id) { const { data } = await db.from("leads").select("name,phone,stage,value,contact_id").eq("id", dados.id).eq("user_id", userId).maybeSingle(); if (data) { c = { id: data.contact_id, name: data.name, phone: data.phone }; dados = { stage: data.stage, value: data.value, ...dados } } }
  const nome = !semNome(c?.name) ? c.name : telefone(c?.phone || dados.phone) || dados.name || "Contato", valor = Number(dados.value) > 0 ? reais(Number(dados.value)) : ""
  return {
    evento, titulo: `${EVENTOS[evento] || "ZapFunnel"}: ${nome}`, texto: String(dados.body || dados.reason || "").slice(0, 1000), nome, telefone: telefone(c?.phone || dados.phone), etapa: evento === "message.received" ? "" : NOMES[dados.stage] || "", valor,
    link: c?.id ? `${siteUrl()}/inbox?contato=${c.id}` : siteUrl(), quando: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
  }
}

export async function dispararIntegracoes(db: Db, userId: string, ligadas: Guardada[], evento: string, dados: Record<string, unknown>) {
  const quais = ligadas.filter((l) => l.ativa && l.eventos.includes(evento) && ACOES[l.servico])
  if (!quais.length) return
  const a = await avisoDe(db, userId, evento, dados), feito = new Map<string, Ligada["ultimo"]>()
  await Promise.all(quais.map(async (l) => {
    try { await ACOES[l.servico].mandar(abrir(l), l.destino?.id || "", a); feito.set(l.id, { em: new Date().toISOString(), ok: true }) }
    catch (e: any) { feito.set(l.id, { em: new Date().toISOString(), ok: false, erro: String(e?.message || "Falhou").slice(0, 180) }) }
  }))
  await gravarLigadas(db, userId, (l) => l.map((x) => (feito.has(x.id) ? { ...x, ultimo: feito.get(x.id) } : x)))
}
