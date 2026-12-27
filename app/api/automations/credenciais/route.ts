import { NextResponse } from "next/server"
import { getUserFromRequest } from "@/lib/saas"
import { getProfileSettings, newId, saveProfileSettings } from "@/lib/integrations"
import { cifrar, type Credencial } from "@/lib/automacao/cofre"

export const dynamic = "force-dynamic"

const lista = async (id: string) => ((await getProfileSettings(id)).settings.credenciais || []) as Credencial[]
const semValor = ({ id, nome, tipo, created_at }: Credencial) => ({ id, nome, tipo, created_at })

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  return user ? NextResponse.json({ credenciais: (await lista(user.id)).map(semValor) }) : NextResponse.json({ error: "unauthorized" }, { status: 401 })
}
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const b = await req.json().catch(() => ({})), nome = String(b.nome || "").trim().slice(0, 60), valor = String(b.valor || "").trim().slice(0, 4000), usuario = String(b.usuario || "").trim().slice(0, 200)
  if (!nome || !valor || !["bearer", "cabecalho", "basico"].includes(b.tipo) || (b.tipo !== "bearer" && !usuario)) return NextResponse.json({ error: "Preencha todos os campos." }, { status: 400 })
  if (/[\r\n]/.test(valor + usuario) || (b.tipo === "cabecalho" && !/^[\w-]+$/.test(usuario))) return NextResponse.json({ error: "O nome do cabeçalho ou o valor tem caracteres que não podem ser usados." }, { status: 400 })
  const l = await lista(user.id)
  if (l.length >= 30) return NextResponse.json({ error: "O limite é de 30 credenciais." }, { status: 400 })
  const nova: Credencial = { id: newId(), nome, tipo: b.tipo, dados: cifrar({ usuario, valor }), created_at: new Date().toISOString() }
  await saveProfileSettings(user.id, { credenciais: [...l, nova] })
  return NextResponse.json({ credencial: semValor(nova) })
}
export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const id = new URL(req.url).searchParams.get("id")
  await saveProfileSettings(user.id, { credenciais: (await lista(user.id)).filter((c) => c.id !== id) })
  return NextResponse.json({ ok: true })
}
