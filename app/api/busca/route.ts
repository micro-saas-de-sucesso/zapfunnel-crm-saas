import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest, isAdminEmail } from "@/lib/saas"
import { temProva } from "@/lib/prova"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  // só letras, números e espaço: o resto tem significado no filtro do banco
  const q = (new URL(req.url).searchParams.get("q") || "").replace(/[^\p{L}\p{N} ]/gu, "").trim().slice(0, 60)
  if (q.length < 2) return NextResponse.json({ leads: [], contatos: [] })
  const db = createAdminClient()
  const numero = q.replace(/\D/g, "")
  const filtro = `name.ilike.%${q}%,phone.ilike.%${numero.length > 2 ? numero : q}%`
  const [{ data: leads }, { data: contatos }] = await Promise.all([
    db.from("leads").select("id,name,phone,stage,value,contact_id,contact:contacts(id,name,phone,avatar_url)").eq("user_id", user.id).or(filtro).limit(6),
    db.from("contacts").select("id,name,phone,avatar_url,wa_id").eq("user_id", user.id).or(filtro).limit(8),
  ])
  // o admin também encontra contas de clientes
  const contas = isAdminEmail(user.email) && temProva(req, user.id) ? (await db.from("profiles").select("id,email,full_name").or(`full_name.ilike.%${q}%,email.ilike.%${q}%`).limit(5)).data || [] : []
  const comLead = new Set((leads || []).map((l: any) => l.contact_id))
  return NextResponse.json({ leads: leads || [], contatos: (contatos || []).filter((c: any) => !comLead.has(c.id)).slice(0, 6), contas })
}
