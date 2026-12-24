// Prova da segunda etapa do admin. Quem confere o código é o servidor, e a prova fica num
// cookie que o navegador não consegue ler nem inventar. Sem ela, a API do admin não responde.
import { createHmac, timingSafeEqual } from "crypto"

const COOKIE = "zf_2fa", HORAS = 12
const assinar = (v: string) => createHmac("sha256", `2fa:${process.env.SUPABASE_SERVICE_ROLE_KEY || ""}`).update(v).digest("base64url")

export function cookieDaProva(req: Request, userId: string | null): string {
  const exp = Date.now() + HORAS * 3600000, v = userId ? `${exp}.${assinar(`${userId}.${exp}`)}` : ""
  return `${COOKIE}=${v}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${userId ? HORAS * 3600 : 0}${new URL(req.url).protocol === "https:" ? "; Secure" : ""}`
}

export function temProva(req: Request, userId: string): boolean {
  const v = (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) || ""
  const [exp, sig = ""] = v.split(".")
  const a = Buffer.from(sig), b = Buffer.from(assinar(`${userId}.${exp}`))
  return Number(exp) > Date.now() && a.length === b.length && timingSafeEqual(a, b)
}
