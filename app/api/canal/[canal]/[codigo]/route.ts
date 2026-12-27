import { createHmac, timingSafeEqual } from "crypto"
import { after, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { aoReceber } from "@/lib/motor"
import { gravar } from "@/lib/receber"
import { doInstagram, doTelegram, pessoaDoInstagram, type Veio } from "@/lib/canais"
import { abrir, donoDoCanal, lerLigadas, verificador } from "@/lib/integracoes/disparar"
import { juntar, semMarca } from "@/lib/wa-contatos"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 60
type Rota = { params: Promise<{ canal: string; codigo: string }> }
const igual = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }

/** O Instagram confere o endereço uma vez, quando ele é cadastrado. */
export async function GET(req: Request, { params }: Rota) {
  const { canal, codigo } = await params, dono = donoDoCanal(canal, codigo), q = new URL(req.url).searchParams
  if (!dono || canal !== "instagram" || !igual(q.get("hub.verify_token") || "", verificador(canal, dono))) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  return new Response(String(q.get("hub.challenge") || "").replace(/[^\w-]/g, "").slice(0, 200), { headers: { "Content-Type": "text/plain" } })
}

export async function POST(req: Request, { params }: Rota) {
  const { canal, codigo } = await params, dono = ["telegram", "instagram"].includes(canal) ? donoDoCanal(canal, codigo) : null
  if (!dono) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  if (!(await rateLimit(`canal:${dono}`, 600, 60000)).ok) return NextResponse.json({ error: "Muitas mensagens." }, { status: 429 })
  const db = createAdminClient(), bruto = await req.text(), l = (await lerLigadas(db, dono)).find((x) => x.servico === canal && x.ativa)
  if (!l || bruto.length > 524288) return NextResponse.json({ ok: true })
  // cada canal prova que é ele: o Telegram com um código no cabeçalho, o Instagram com a assinatura do corpo
  const vale = canal === "telegram" ? igual(req.headers.get("x-telegram-bot-api-secret-token") || "", verificador(canal, dono))
    : igual(req.headers.get("x-hub-signature-256") || "", `sha256=${createHmac("sha256", abrir(l).segredo || "").update(bruto).digest("hex")}`)
  if (!vale) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  let corpo: any
  try { corpo = JSON.parse(bruto) } catch { return NextResponse.json({ ok: true }) }

  let veio: Veio[] = []
  if (canal === "telegram") { const v = doTelegram(corpo); if (v) veio = [v] }
  else { const r = doInstagram(corpo); veio = r.veio; if (r.lidas.length) await db.from("messages").update({ status: "read" }).eq("user_id", dono).in("wa_message_id", r.lidas).in("status", ["sent", "delivered"]) }
  for (const v of veio) {
    if (v.editada) { await db.from("messages").update({ body: juntar(v.texto, v.extra), edited_at: new Date().toISOString() }).eq("user_id", dono).eq("wa_message_id", v.id).eq("direction", "in"); continue }
    // resposta dada pelo próprio Instagram: espera a que saiu daqui terminar de ser gravada
    if (v.saida) { after(async () => { await new Promise((ok) => setTimeout(ok, 5000)); await receber(db, dono, canal, v) }); continue }
    const r = await receber(db, dono, canal, v)
    if (r && Date.now() - +v.em < 10 * 60000) after(() => aoReceber(db, r.alvo, semMarca(v.texto), r.novo).catch((e) => console.error("motor", e?.message)))
  }
  return NextResponse.json({ ok: true })
}
async function receber(db: any, dono: string, canal: string, v: Veio) {
  let nome = v.nome, foto = ""
  if (canal === "instagram") {
    const { data } = await db.from("contacts").select("id").eq("user_id", dono).eq("wa_id", v.wa).maybeSingle()
    if (!data) { const p = await pessoaDoInstagram(db, dono, v.wa.split("@")[0]); nome = p.nome; foto = p.foto || "" }
  }
  return gravar(db, dono, null, { key: { id: v.id }, pessoa: { wa: v.wa, phone: null }, foto, nome, texto: v.texto, extra: v.extra, em: v.em, saida: !!v.saida })
}
