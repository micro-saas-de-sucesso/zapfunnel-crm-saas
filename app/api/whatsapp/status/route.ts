import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { sessaoAtiva } from "@/lib/motor"
import { evoStatus } from "@/lib/evolution"
import { rateLimit } from "@/lib/rate-limit"
import { tipoReal } from "@/lib/imagem"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Publica no status do WhatsApp: texto, foto ou vídeo, por 24 horas, para os contatos do aparelho. */
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  if (!(await rateLimit(`status:${user.id}`, 10, 3600000)).ok) return NextResponse.json({ error: "Muitas publicações seguidas. Tente daqui a pouco." }, { status: 429 })
  const f: any = Object.fromEntries((await req.formData().catch(() => new FormData())).entries()), texto = String(f.texto || "").trim().slice(0, 700)
  const s = await sessaoAtiva(createAdminClient(), user.id)
  if (!s) return NextResponse.json({ error: "Nenhum WhatsApp conectado." }, { status: 409 })
  try {
    if (f.arquivo instanceof Blob && f.arquivo.size) {
      if (f.arquivo.size > 4 * 1024 * 1024) return NextResponse.json({ error: "O arquivo passa de 4 MB." }, { status: 400 })
      const b = Buffer.from(await f.arquivo.arrayBuffer()), real = tipoReal(b) || "", type = /^image\/(jpeg|png|webp)$/.test(real) ? "image" as const : real === "video/mp4" ? "video" as const : null
      if (!type) return NextResponse.json({ error: "Use uma foto ou um vídeo MP4." }, { status: 400 })
      await evoStatus(s.creds, s.instance, { type, content: `data:${real};base64,${b.toString("base64")}`, caption: texto })
    } else {
      if (!texto) return NextResponse.json({ error: "Escreva o texto do status." }, { status: 400 })
      await evoStatus(s.creds, s.instance, { type: "text", content: texto, backgroundColor: /^#[0-9a-f]{6}$/i.test(String(f.cor)) ? String(f.cor) : "#1f6f55" })
    }
    return NextResponse.json({ ok: true })
  } catch (e: any) { return NextResponse.json({ error: String(e?.message || "O WhatsApp não publicou.").slice(0, 200) }, { status: 409 }) }
}
