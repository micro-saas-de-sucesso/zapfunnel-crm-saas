import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { faltaNoPlano, getUserFromRequest } from "@/lib/saas"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const db = createAdminClient()
  const { data } = await db.from("flows").select("*").eq("user_id", user.id).order("created_at", { ascending: false })
  return NextResponse.json({ flows: data || [] })
}

export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const falta = await faltaNoPlano(user, "automations")
  if (falta) return falta
  const body = await req.json().catch(() => ({}))
  const db = createAdminClient()
  const { data, error } = await db
    .from("flows")
    .insert({
      user_id: user.id,
      name: body.name || "Novo fluxo",
      description: body.description || null,
      trigger_type: body.trigger_type || "keyword",
      trigger_config: body.trigger_config || {},
      nodes: body.nodes || [],
      edges: body.edges || [],
      entry_node: body.entry_node || null,
      status: body.status || "draft",
    })
    .select()
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ flow: data })
}

export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const falta = await faltaNoPlano(user, "automations")
  if (falta) return falta
  const { id, ...patch } = await req.json().catch(() => ({}))
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 })
  const db = createAdminClient()
  const allowed: any = {}
  for (const k of ["name", "description", "trigger_type", "trigger_config", "nodes", "edges", "entry_node", "status"]) {
    if (k in patch) allowed[k] = patch[k]
  }

  if (allowed.status === "active") {
    const { data: atual } = await db.from("flows").select("nodes,edges,trigger_config").eq("id", id).eq("user_id", user.id).maybeSingle()
    const nos = allowed.nodes || atual?.nodes || [], ligacoes = allowed.edges || atual?.edges || []
    const inicio = nos.find((n: any) => n.type === "trigger")
    if (!inicio || !ligacoes.some((e: any) => e.from === inicio.key)) return NextResponse.json({ error: "Ligue o gatilho a pelo menos um passo antes de ativar." }, { status: 400 })
    allowed.trigger_config = { ...(atual?.trigger_config || {}), motor: 1 }
  }

  const { data, error } = await db.from("flows").update(allowed).eq("id", id).eq("user_id", user.id).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ flow: data })
}

export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { searchParams } = new URL(req.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "id obrigatório" }, { status: 400 })
  const db = createAdminClient()
  await db.from("flows").delete().eq("id", id).eq("user_id", user.id)
  return NextResponse.json({ ok: true })
}
