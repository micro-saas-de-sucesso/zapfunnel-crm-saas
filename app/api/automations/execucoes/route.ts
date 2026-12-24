import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"

export const dynamic = "force-dynamic"

/** Histórico: a lista vem sem os dados; com ?id= vem a execução inteira. */
export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const p = new URL(req.url).searchParams, db = createAdminClient(), id = p.get("id"), auto = p.get("automacao"), status = p.get("status"), antes = p.get("antes")
  if (id) {
    const { data } = await db.from("automation_logs").select("*").eq("id", id).eq("user_id", user.id).maybeSingle()
    return data ? NextResponse.json({ execucao: data }) : NextResponse.json({ error: "Execução não encontrada." }, { status: 404 })
  }
  let q = db.from("automation_logs").select("id,automation_id,contact_id,trigger_event,status,error_message,created_at,ms:steps_executed->ms,ate:steps_executed->espera->ate").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50)
  if (auto) q = q.eq("automation_id", auto)
  if (status && ["success", "partial", "failed"].includes(status)) q = q.eq("status", status)
  if (antes && !isNaN(Date.parse(antes))) q = q.lt("created_at", new Date(antes).toISOString())
  const { data, error } = await q
  if (error) return NextResponse.json({ error: "Não foi possível carregar o histórico." }, { status: 500 })
  const ids = [...new Set((data || []).map((l: any) => l.contact_id).filter(Boolean))], { data: contatos } = ids.length ? await db.from("contacts").select("id,name").in("id", ids).eq("user_id", user.id) : { data: [] }
  const nomes = new Map((contatos || []).map((c: any) => [c.id, c.name]))
  return NextResponse.json({ execucoes: (data || []).map((l: any) => ({ ...l, contato: nomes.get(l.contact_id) || null })) })
}

/** Cancela o que está esperando ou apaga do histórico. */
export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const p = new URL(req.url).searchParams, db = createAdminClient(), id = p.get("id") || ""
  if (p.get("cancelar")) await db.from("automation_logs").update({ status: "failed", error_message: "Cancelada por você." }).eq("id", id).eq("user_id", user.id).eq("status", "partial")
  else await db.from("automation_logs").delete().eq("id", id).eq("user_id", user.id)
  return NextResponse.json({ ok: true })
}
