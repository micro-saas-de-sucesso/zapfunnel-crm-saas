import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest, isAdminEmail } from "@/lib/saas"

export const dynamic = "force-dynamic"

// O cadastro é fechado, mas o Google cria a conta sozinho no primeiro login.
// Conta criada agora há pouco, só pelo Google e sem nenhum dado, é desfeita.
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  if (process.env.NEXT_PUBLIC_SIGNUP_ENABLED === "true" || isAdminEmail(user.email)) return NextResponse.json({ ok: true })
  const recente = Date.now() - new Date(user.created_at).getTime() < 10 * 60000
  const soGoogle = (user.identities || []).length === 1 && user.identities![0].provider === "google"
  if (!recente || !soGoogle || user.invited_at) return NextResponse.json({ ok: true })
  const db = createAdminClient()
  const { data: conn } = await db.from("wa_connections").select("id").eq("user_id", user.id).limit(1)
  if (conn?.length) return NextResponse.json({ ok: true })
  await db.auth.admin.deleteUser(user.id)
  return NextResponse.json({ ok: false, desfeita: true })
}
