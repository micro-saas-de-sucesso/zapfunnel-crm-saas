import { lookup } from "dns/promises"
import { isIP } from "net"

// Endereços que o cliente digita (webhooks) são chamados pelo servidor:
// só HTTPS e nunca para a rede interna.
function interno(ip: string): boolean {
  const v = ip.toLowerCase().replace(/^::ffff:/, "")
  if (isIP(v) === 4) {
    const [a, b] = v.split(".").map(Number)
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19))
  }
  return v === "::" || v === "::1" || /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(v)
}

export async function enderecoPublico(endereco: string): Promise<boolean> {
  try {
    const u = new URL(endereco)
    if (u.protocol !== "https:" || u.username || u.password) return false
    const host = u.hostname.replace(/^\[|\]$/g, "")
    if (isIP(host)) return !interno(host)
    const ips = await lookup(host, { all: true })
    return ips.length > 0 && ips.every((i) => !interno(i.address))
  } catch { return false }
}

export async function postarJson(endereco: string, corpo: string, cabecalhos: Record<string, string> = {}): Promise<number> {
  if (!(await enderecoPublico(endereco))) return 0
  try {
    const r = await fetch(endereco, {
      method: "POST", redirect: "manual", body: corpo,
      headers: { "Content-Type": "application/json", "User-Agent": "ZapFunnel", ...cabecalhos },
      signal: AbortSignal.timeout(8000),
    })
    return r.status
  } catch { return 0 }
}

/** Requisição a outro sistema, com o endereço conferido e a resposta limitada a 1 MB. */
export async function pedir(endereco: string, op: { metodo: string; cabecalhos: Record<string, string>; corpo?: string }): Promise<{ status: number; corpo: any; cabecalhos: Record<string, string> }> {
  if (!(await enderecoPublico(endereco))) throw new Error("O endereço precisa ser público e começar com https.")
  let r: Response
  try {
    r = await fetch(endereco, { method: op.metodo, redirect: "manual", headers: { "User-Agent": "ZapFunnel", ...(op.corpo ? { "Content-Type": "application/json" } : {}), ...op.cabecalhos }, body: ["GET", "HEAD"].includes(op.metodo) ? undefined : op.corpo, signal: AbortSignal.timeout(20000) })
  } catch (e: any) { throw new Error(e?.name === "TimeoutError" ? "O endereço demorou mais de 20 segundos." : "Não foi possível chamar o endereço.") }
  const partes: Uint8Array[] = []
  let n = 0
  for (const leitor = r.body?.getReader(); leitor;) { const { done, value } = await leitor.read(); if (done) break; n += value.length; if (n > 1048576) { await leitor.cancel(); throw new Error("A resposta passa de 1 MB.") } partes.push(value) }
  const t = Buffer.concat(partes).toString("utf8")
  let corpo: any = t
  try { corpo = JSON.parse(t) } catch { /* não é JSON: fica o texto */ }
  return { status: r.status, corpo, cabecalhos: Object.fromEntries(["content-type", "location", "retry-after"].flatMap((k) => (r.headers.get(k) ? [[k, r.headers.get(k)!]] : []))) }
}
