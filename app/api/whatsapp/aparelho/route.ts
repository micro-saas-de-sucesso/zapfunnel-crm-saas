import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { sessaoDe } from "@/lib/motor"
import { espelharEstado, meuPerfil } from "@/lib/aparelho"
import { evoAjustes, evoComportamento, evoMeuNome, evoMeuRecado, evoMinhaFoto, evoPerfil, evoPrivacidade, type Comportamento, type Privacidade } from "@/lib/evolution"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 45

const QUEM = ["all", "contacts", "contact_blacklist", "none"], VALE: Record<keyof Privacidade, string[]> = { readreceipts: ["all", "none"], profile: QUEM, status: QUEM, last: QUEM, groupadd: QUEM, online: ["all", "match_last_seen"] }
async function minha(req: Request, id: string) {
  const user = await getUserFromRequest(req)
  if (!user) return { erro: NextResponse.json({ error: "unauthorized" }, { status: 401 }) }
  const db = createAdminClient(), { data: conn } = await db.from("wa_connections").select("id,phone,status,session").eq("id", id).eq("user_id", user.id).maybeSingle(), s = sessaoDe(conn)
  if (!conn || !s || conn.status !== "connected") return { erro: NextResponse.json({ error: "Número não encontrado ou desconectado." }, { status: 404 }) }
  return { user, db, conn, s }
}

/** Perfil, privacidade e comportamento do número conectado. */
export async function GET(req: Request) {
  const m = await minha(req, new URL(req.url).searchParams.get("id") || "")
  if (m.erro) return m.erro
  const { db, conn, s } = m
  const [eu, ajustes, perfil] = await Promise.all([meuPerfil(db, conn, true), evoAjustes(s.creds, s.instance), conn.phone ? evoPerfil(s.creds, s.instance, conn.phone) : null])
  return NextResponse.json({ nome: eu.nome, foto: eu.foto || perfil?.foto || "", recado: perfil?.recado || "", comercial: !!perfil?.comercial, email: perfil?.email || "", site: perfil?.site || "", descricao: perfil?.descricao || "", ...ajustes })
}

export async function PATCH(req: Request) {
  const b = await req.json().catch(() => ({})), m = await minha(req, String(b.id || ""))
  if (m.erro) return m.erro
  const { user, db, conn, s } = m
  if (!(await rateLimit(`aparelho:${user.id}`, 20, 600000)).ok) return NextResponse.json({ error: "Muitas mudanças seguidas. Espere alguns minutos: o WhatsApp pode estranhar." }, { status: 429 })
  let ok = false
  if (b.acao === "nome") { const v = String(b.valor || "").trim().slice(0, 25); if (!v) return NextResponse.json({ error: "Escreva um nome." }, { status: 400 }); ok = await evoMeuNome(s.creds, s.instance, v) }
  else if (b.acao === "recado") { const v = String(b.valor || "").trim().slice(0, 139); if (!v) return NextResponse.json({ error: "Escreva o recado." }, { status: 400 }); ok = await evoMeuRecado(s.creds, s.instance, v) }
  else if (b.acao === "foto") {
    const v = String(b.valor || ""), dados = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(v)
    if (v && (!dados || v.length > 3_000_000)) return NextResponse.json({ error: "Use uma imagem JPG, PNG ou WebP de até 2 MB." }, { status: 400 })
    ok = await evoMinhaFoto(s.creds, s.instance, dados?.[2])
  }
  else if (b.acao === "privacidade") {
    const p = b.valor as Privacidade
    if (!p || Object.entries(VALE).some(([k, v]) => !v.includes(p[k as keyof Privacidade]))) return NextResponse.json({ error: "Escolha inválida." }, { status: 400 })
    ok = await evoPrivacidade(s.creds, s.instance, Object.fromEntries(Object.keys(VALE).map((k) => [k, p[k as keyof Privacidade]])) as Privacidade)
  }
  else if (b.acao === "comportamento") {
    const { comportamento: atual } = await evoAjustes(s.creds, s.instance)
    if (!atual) return NextResponse.json({ error: "O servidor do WhatsApp não respondeu." }, { status: 502 })
    const v = b.valor || {}, liga = (k: keyof Comportamento) => (typeof v[k] === "boolean" ? v[k] : atual[k]) as boolean
    ok = await evoComportamento(s.creds, s.instance, { ...atual, rejectCall: liga("rejectCall"), alwaysOnline: liga("alwaysOnline"), readMessages: liga("readMessages"), msgCall: typeof v.msgCall === "string" ? v.msgCall.trim().slice(0, 500) : atual.msgCall })
  }
  else if (b.acao === "conferir") { const leu = await espelharEstado(db, user.id, s); return NextResponse.json({ ok: true, leu }) }
  else return NextResponse.json({ error: "Ação inválida." }, { status: 400 })
  if (!ok) return NextResponse.json({ error: "O WhatsApp não aceitou a mudança." }, { status: 409 })
  if (["nome", "foto"].includes(b.acao)) await meuPerfil(db, conn, true)
  return NextResponse.json({ ok: true })
}
