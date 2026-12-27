import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { requireAdmin, logAudit } from "@/lib/saas"
import { lerImagem } from "@/lib/imagem"

export const dynamic = "force-dynamic"
export const maxDuration = 30

const BUCKET = "brand"
const FILE = "logo.png" // caminho fixo — o Logo aponta para a URL pública deste arquivo

function publicUrl() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  return `${base}/storage/v1/object/public/${BUCKET}/${FILE}`
}

// GET — devolve a URL pública do logo atual (se houver upload custom).
export async function GET() {
  return NextResponse.json({ url: publicUrl() })
}

// POST — admin faz upload de um novo logo (multipart "file"). Sobrescreve o caminho fixo.
export async function POST(req: Request) {
  const a = await requireAdmin(req)
  if (!a.ok) return NextResponse.json({ error: "forbidden" }, { status: a.status })

  const img = await lerImagem(req, "file", 2)
  if ("erro" in img) return NextResponse.json({ error: img.erro }, { status: 400 })
  const db = createAdminClient()
  const { error } = await db.storage.from(BUCKET).upload(FILE, img.bytes, { contentType: img.mime, upsert: true })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  await logAudit({ actor: a.user!.email, actor_id: a.user!.id, action: "logo_alterado", detail: {} }).catch(() => {})
  return NextResponse.json({ url: `${publicUrl()}?v=${Date.now()}` })
}

// DELETE — remove o logo custom (volta ao logo padrão do app).
export async function DELETE(req: Request) {
  const a = await requireAdmin(req)
  if (!a.ok) return NextResponse.json({ error: "forbidden" }, { status: a.status })
  const db = createAdminClient()
  await db.storage.from(BUCKET).remove([FILE])
  return NextResponse.json({ ok: true })
}
