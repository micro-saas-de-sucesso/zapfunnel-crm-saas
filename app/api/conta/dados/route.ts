import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { semSegredos } from "@/lib/integrations"
import { rateLimit } from "@/lib/rate-limit"
import { separar } from "@/lib/wa-contatos"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const PARTES: [string, string, string][] = [
  ["contatos", "contacts", "id,name,phone,tags,notes,created_at"], ["leads", "leads", "id,contact_id,name,phone,stage,value,note,created_at,updated_at"],
  ["conversas", "conversations", "id,contact_id,status,created_at,last_message_at"], ["mensagens", "messages", "id,conversation_id,direction,body,status,created_at"],
]
/** Todos os dados da pessoa em um arquivo, lido aos poucos para não pesar. */
export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  if (!(await rateLimit(`dados:${user.id}`, 3, 3600000)).ok) return NextResponse.json({ error: "Você já baixou há pouco. Tente em uma hora." }, { status: 429 })
  const db = createAdminClient(), { data: p } = await db.from("profiles").select("email,full_name,phone,company,created_at,settings").eq("id", user.id).maybeSingle()
  async function* partes() {
    yield `{"gerado_em":${JSON.stringify(new Date().toISOString())},"perfil":${JSON.stringify({ ...p, settings: semSegredos(p?.settings || {}) })}`
    for (const [nome, tabela, colunas] of PARTES) {
      yield `,"${nome}":[`
      for (let de = 0, primeiro = true; ; de += 1000) {
        const { data, error } = await db.from(tabela).select(colunas).eq("user_id", user!.id).order("id").range(de, de + 999)
        if (error) throw new Error("leitura")
        for (const x of (data || []) as any[]) { if (tabela === "messages") x.body = separar(x.body).texto; yield (primeiro ? "" : ",") + JSON.stringify(x); primeiro = false }
        if ((data?.length || 0) < 1000) break
      }
      yield "]"
    }
    yield "}"
  }
  const it = partes(), enc = new TextEncoder()
  const corpo = new ReadableStream({ async pull(c) { let t = ""; for (let i = 0; i < 400; i++) { const { value, done } = await it.next(); if (done) { if (t) c.enqueue(enc.encode(t)); return c.close() } t += value } c.enqueue(enc.encode(t)) } })
  return new Response(corpo, { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="meus-dados-zapfunnel.json"`, "Cache-Control": "no-store" } })
}
