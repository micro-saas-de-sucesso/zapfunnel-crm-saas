import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { isAdminEmail, requireAdmin, logAudit } from "@/lib/saas"
import { sessaoDe } from "@/lib/motor"
import { deleteInstance } from "@/lib/evolution"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const contaAdmin = async (db: any, id: string) => isAdminEmail((await db.from("profiles").select("email").eq("id", id).maybeSingle()).data?.email)

export async function GET(req: Request) {
  const a = await requireAdmin(req)
  if (!a.ok) return NextResponse.json({ error: "forbidden" }, { status: a.status })
  const db = createAdminClient()
  const [{ data: profiles }, { data: subs }] = await Promise.all([
    db.from("profiles").select("id,email,full_name,plan_slug,trial_ends_at,blocked,created_at,avatar_url").order("created_at", { ascending: false }).limit(1000),
    db.from("app_subscriptions").select("*"),
  ])
  const byUser = new Map((subs || []).map((s) => [s.user_id, s]))
  const users = (profiles || []).map((p) => ({ ...p, subscription: byUser.get(p.id) || null }))
  return NextResponse.json({ users })
}

// criar usuário
export async function POST(req: Request) {
  const a = await requireAdmin(req)
  if (!a.ok) return NextResponse.json({ error: "forbidden" }, { status: a.status })
  const { email, password, full_name } = await req.json().catch(() => ({}))
  if (!email || String(password || "").length < 8) return NextResponse.json({ error: "Informe o e-mail e uma senha de 8 letras ou mais." }, { status: 400 })
  const db = createAdminClient()
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  await logAudit({ actor: a.user!.email, actor_id: a.user!.id, action: "usuario_criado", target: email })
  return NextResponse.json({ user: data.user })
}

// alterar plano / bloquear
export async function PATCH(req: Request) {
  const a = await requireAdmin(req)
  if (!a.ok) return NextResponse.json({ error: "forbidden" }, { status: a.status })
  const { id, plan_slug, blocked } = await req.json().catch(() => ({}))
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 })
  const db = createAdminClient()
  if (plan_slug !== undefined) {
    const { data: plano } = await db.from("app_plans").select("slug").eq("slug", String(plan_slug)).maybeSingle()
    if (!plano) return NextResponse.json({ error: "Este plano não existe." }, { status: 400 })
    await db.from("profiles").update({ plan_slug }).eq("id", id)
    await db.from("app_subscriptions").upsert({ user_id: id, plan_slug, status: plan_slug === "inicial" ? "inactive" : "active", updated_at: new Date().toISOString() }, { onConflict: "user_id" })
  }
  if (blocked !== undefined) {
    if (await contaAdmin(db, id)) return NextResponse.json({ error: "Uma conta de administrador não pode ser bloqueada." }, { status: 400 })
    const { error } = await db.from("profiles").update({ blocked: !!blocked }).eq("id", id)
    if (error) return NextResponse.json({ error: "Não foi possível mudar o bloqueio." }, { status: 400 })
    // sem isto a pessoa bloqueada continuaria renovando o acesso
    await db.auth.admin.updateUserById(id, { ban_duration: blocked ? "876000h" : "none" })
  }
  await logAudit({ actor: a.user!.email, actor_id: a.user!.id, action: "usuario_atualizado", target: id, detail: { plan_slug, blocked } })
  return NextResponse.json({ ok: true })
}

// remover usuário e todos os dados (e-mail liberado p/ novo cadastro)
export async function DELETE(req: Request) {
  const a = await requireAdmin(req)
  if (!a.ok) return NextResponse.json({ error: "forbidden" }, { status: a.status })
  const id = new URL(req.url).searchParams.get("id")
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 })
  const db = createAdminClient()
  if (id === a.user!.id || (await contaAdmin(db, id))) return NextResponse.json({ error: "Uma conta de administrador não pode ser apagada." }, { status: 400 })
  const { data: assinatura } = await db.from("app_subscriptions").select("status,stripe_subscription_id").eq("user_id", id).maybeSingle()
  if (assinatura?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(assinatura.status)) return NextResponse.json({ error: "Esta conta tem assinatura ativa na Stripe. Cancele a assinatura antes de apagar." }, { status: 409 })
  // encerra os números ligados: sem dona, eles ficariam rodando no servidor
  const { data: numeros } = await db.from("wa_connections").select("session").eq("user_id", id)
  for (const n of numeros || []) { const s = sessaoDe(n); if (s) await deleteInstance(s.creds, s.instance) }
  // apaga dados do usuário (FKs on delete cascade cuidam do resto ao remover do auth)
  await db.from("app_subscriptions").delete().eq("user_id", id)
  await db.from("profiles").delete().eq("id", id)
  const { error } = await db.auth.admin.deleteUser(id)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  await logAudit({ actor: a.user!.email, actor_id: a.user!.id, action: "usuario_removido", target: id, level: "warning" })
  return NextResponse.json({ ok: true })
}
