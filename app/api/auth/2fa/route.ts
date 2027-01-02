import { NextResponse } from "next/server"
import { getUserFromRequest, isAdminEmail, logAudit } from "@/lib/saas"
import { cookieDaProva, temProva } from "@/lib/prova"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

const GATEWAY = process.env.NEXT_PUBLIC_TFA_GATEWAY || "https://dois-fatores.77-216-203-35.sslip.io"
const pedir = async (rota: string, corpo: unknown) => {
  try { return await (await fetch(`${GATEWAY}/api/${rota}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(10000) })).json() } catch { return null }
}

/** Diz se esta pessoa é admin e se já passou pela segunda etapa. */
export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const admin = isAdminEmail(user.email)
  return NextResponse.json({ admin, confirmado: admin && temProva(req, user.id) })
}

// Sem código: manda um novo pelo Telegram. Com código: confere e grava a prova.
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  if (!isAdminEmail(user.email)) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  const { desafio, codigo } = await req.json().catch(() => ({}))
  if (!(await rateLimit(`2fa:${codigo ? "ver" : "env"}:${user.id}`, codigo ? 8 : 5, 10 * 60000)).ok) return NextResponse.json({ error: "Muitas tentativas. Espere 10 minutos." }, { status: 429 })
  if (!codigo) {
    const r = await pedir("request-otp", { app: process.env.NEXT_PUBLIC_APP_NAME || "ZapFunnel", email: user.email })
    return r?.ok && r.challenge ? NextResponse.json({ desafio: r.challenge }) : NextResponse.json({ error: "O serviço que manda o código não respondeu." }, { status: 502 })
  }
  const r = await pedir("verify-otp", { challenge: String(desafio || ""), code: String(codigo) })
  if (!r?.ok || !r.proof) { await logAudit({ actor: user.email, actor_id: user.id, action: "2fa_recusado", level: "warning" }); return NextResponse.json({ error: r ? "Código errado ou vencido." : "O serviço que confere o código não respondeu." }, { status: 401 }) }
  // o desafio precisa ser deste e-mail, não de outra pessoa que também usa o serviço
  let dono = ""
  try { dono = JSON.parse(Buffer.from(String(r.proof).split(".")[0], "base64url").toString()).email } catch { /* vazio */ }
  if (String(dono).toLowerCase() !== String(user.email).toLowerCase()) return NextResponse.json({ error: "Código errado ou vencido." }, { status: 401 })
  return NextResponse.json({ ok: true }, { headers: { "Set-Cookie": cookieDaProva(req, user.id) } })
}

/** Ao sair da conta, a prova sai junto. */
export async function DELETE(req: Request) {
  return NextResponse.json({ ok: true }, { headers: { "Set-Cookie": cookieDaProva(req, null) } })
}
