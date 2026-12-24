// Chaves que as automações usam em outros sistemas. Ficam cifradas; a tela só vê o nome.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "crypto"

const chave = () => createHash("sha256").update(`credenciais:${process.env.SUPABASE_SERVICE_ROLE_KEY || ""}`).digest()
export type Credencial = { id: string; nome: string; tipo: "bearer" | "cabecalho" | "basico"; dados: string; created_at: string }

export function cifrar(o: Record<string, string>): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", chave(), iv), x = Buffer.concat([c.update(JSON.stringify(o), "utf8"), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), x]).toString("base64")
}
export function decifrar(s: string): Record<string, string> {
  const b = Buffer.from(s, "base64"), d = createDecipheriv("aes-256-gcm", chave(), b.subarray(0, 12))
  d.setAuthTag(b.subarray(12, 28))
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"))
}
export function cabecalhoDa(c: Credencial): Record<string, string> {
  let d: Record<string, string>
  try { d = decifrar(c.dados) } catch { throw new Error(`A credencial ${c.nome} precisa ser cadastrada de novo.`) }
  if (c.tipo === "bearer") return { Authorization: `Bearer ${d.valor}` }
  if (c.tipo === "basico") return { Authorization: `Basic ${Buffer.from(`${d.usuario}:${d.valor}`).toString("base64")}` }
  return { [d.usuario]: d.valor }
}

// ── Endereço do gatilho webhook ──────────────────────────────────────────────
const assina = (auto: string, no: string) => createHmac("sha256", `gatilho:${process.env.SUPABASE_SERVICE_ROLE_KEY || ""}`).update(`${auto}.${no}`).digest("hex").slice(0, 32)
export const codigoDoGatilho = (auto: string, no: string) => `${auto}.${no}.${assina(auto, no)}`
export function lerCodigo(codigo: string): { auto: string; no: string } | null {
  const [auto, no, s] = String(codigo).split(".")
  if (!/^[0-9a-f-]{36}$/.test(auto || "") || !/^[\w-]{1,40}$/.test(no || "")) return null
  const a = Buffer.from(assina(auto, no)), b = Buffer.from(String(s || ""))
  return a.length === b.length && timingSafeEqual(a, b) ? { auto, no } : null
}
