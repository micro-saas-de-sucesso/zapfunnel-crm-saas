import { createHmac, timingSafeEqual } from "crypto"
import { siteUrl } from "@/lib/saas"

// Cada instância tem um código próprio no endereço do webhook. Sem ele, qualquer
// pessoa que adivinhasse o nome da instância poderia inventar mensagens recebidas.
const codigo = (instancia: string) => createHmac("sha256", `wa-webhook:${process.env.SUPABASE_SERVICE_ROLE_KEY || ""}`).update(instancia).digest("hex").slice(0, 32)

export const urlDoWebhook = (instancia: string) => `${siteUrl()}/api/whatsapp/webhook?c=${codigo(instancia)}`

export function codigoConfere(instancia: string, recebido: string | null): boolean {
  const a = Buffer.from(codigo(instancia)), b = Buffer.from(String(recebido || ""))
  return a.length === b.length && timingSafeEqual(a, b)
}
