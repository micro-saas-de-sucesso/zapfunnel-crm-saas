import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { rateLimit } from "@/lib/rate-limit"
export { GET } from "../conta/dados/route"

export const dynamic = "force-dynamic"
export const maxDuration = 60
const clientIp = (r: Request) => (r.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "sem-ip"

const ASSUNTO: Record<string, string> = {
  exclusao: "PEDIDO DE EXCLUSÃO DA CONTA (responder em 15 dias)",
  reembolso: "PEDIDO DE REEMBOLSO (7 dias de arrependimento)",
  duvida: "PEDIDO SOBRE DADOS PESSOAIS (responder em 15 dias)",
};

export async function POST(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  if (!(await rateLimit(`pedido:${user.id}`, 5, 86400000)).ok || !(await rateLimit(`pedido:${clientIp(req)}`, 20, 86400000)).ok)
    return NextResponse.json({ error: "Você já enviou vários pedidos hoje. Já vamos responder." }, { status: 429 });
  const corpo = await req.json().catch(() => ({}));
  const assunto = Object.hasOwn(ASSUNTO, String(corpo?.acao)) ? ASSUNTO[String(corpo.acao)] : null;
  if (!assunto) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  const db = createAdminClient();
  const { error } = await db.from("feedback").insert({
    email: user.email ?? null, type: "outro", page: "/meus-dados",
    message: `${assunto}\nConta: ${user.id}\n${String(corpo?.texto ?? "").trim().slice(0, 1500)}`.trim(),
  });
  if (error) { console.error("meus-dados", error.message); return NextResponse.json({ error: "Não foi possível registrar. Escreva para contato@estevamsouza.com.br." }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
