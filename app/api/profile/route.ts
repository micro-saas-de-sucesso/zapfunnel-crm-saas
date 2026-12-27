import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { semSegredos } from "@/lib/integrations"
export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient()
  const { data } = await db.from("profiles").select("id,email,full_name,phone,company,avatar_url,plan_slug,settings").eq("id", user.id).maybeSingle()
  return NextResponse.json({ profile: data ? { ...data, settings: semSegredos(data.settings || {}) } : { id: user.id, email: user.email } })
}

export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient()
  const body = await req.json().catch(() => ({}))
  const patch: any = {}
  for (const k of ["full_name", "phone", "company", "avatar_url"]) if (body[k] !== undefined) patch[k] = String(body[k] ?? "").slice(0, 500)
  if (patch.avatar_url && !/^https:\/\//.test(patch.avatar_url)) delete patch.avatar_url
  if (body.settings && typeof body.settings === "object") {
    // chaves de API e webhooks moram em settings e têm rota própria: daqui só passam as preferências
    const { data: atual } = await db.from("profiles").select("settings").eq("id", user.id).maybeSingle()
    const livres = ["bio", "role", "website", "timezone", "notify_new_lead", "notify_new_message", "notify_sound", "manter_arquivadas", "meta_vendas", "linkedin", "instagram"]
    const valor = (v: unknown) => (typeof v === "string" ? v.slice(0, 600) : typeof v === "number" ? Math.max(0, Math.min(1e12, Math.round(v) || 0)) : v === true)
    patch.settings = { ...(atual?.settings || {}), ...Object.fromEntries(Object.entries(body.settings).filter(([k]) => livres.includes(k)).map(([k, v]) => [k, valor(v)])) }
  }
  // upsert (garante linha do usuário)
  const { data, error } = await db.from("profiles").upsert({ id: user.id, email: user.email, ...patch }, { onConflict: "id" }).select("id,email,full_name,phone,company,avatar_url,settings").single()
  if (error) { console.error("perfil", error.message); return NextResponse.json({ error: "Não foi possível salvar." }, { status: 400 }) }
  return NextResponse.json({ profile: { ...data, settings: semSegredos(data.settings || {}) } })
}
