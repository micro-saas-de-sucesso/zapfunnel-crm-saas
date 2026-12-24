import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { lerImagem } from "@/lib/imagem"

export const dynamic = "force-dynamic"
export const maxDuration = 30

// POST /api/profile/avatar — recebe multipart com o arquivo "file" e grava no bucket avatars.
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const img = await lerImagem(req)
  if ("erro" in img) return NextResponse.json({ error: img.erro }, { status: 400 })
  const path = `${user.id}/${Date.now()}.${img.ext}`
  const db = createAdminClient()
  const { error: upErr } = await db.storage.from("avatars").upload(path, img.bytes, { contentType: img.mime, upsert: true })
  if (upErr) return NextResponse.json({ error: "Não foi possível guardar a imagem." }, { status: 400 })

  const { data: pub } = db.storage.from("avatars").getPublicUrl(path)
  const avatar_url = pub.publicUrl

  await db.from("profiles").upsert({ id: user.id, email: user.email, avatar_url }, { onConflict: "id" })

  return NextResponse.json({ avatar_url })
}
