import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { clientIp, rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

// registro de visitante global (chamado pela landing). País/cidade via headers da Vercel.
export async function POST(req: Request) {
  try {
    if (!(await rateLimit(`visita:${clientIp(req)}`, 30, 60000)).ok) return NextResponse.json({ ok: true })
    const b = await req.json().catch(() => ({}))
    const h = req.headers
    const ua = h.get("user-agent") || ""
    const device = /mobile/i.test(ua) ? "Mobile" : /tablet|ipad/i.test(ua) ? "Tablet" : "Desktop"
    const browser = /edg/i.test(ua) ? "Edge" : /chrome/i.test(ua) ? "Chrome" : /safari/i.test(ua) ? "Safari" : /firefox/i.test(ua) ? "Firefox" : "Outro"
    const os = /windows/i.test(ua) ? "Windows" : /android/i.test(ua) ? "Android" : /iphone|ipad|ios/i.test(ua) ? "iOS" : /mac/i.test(ua) ? "macOS" : /linux/i.test(ua) ? "Linux" : "Outro"
    await createAdminClient().from("visitors").insert({
      country: h.get("x-vercel-ip-country-region") ? undefined : h.get("x-vercel-ip-country") || null,
      country_code: h.get("x-vercel-ip-country") || null,
      city: h.get("x-vercel-ip-city") ? decodeURIComponent(h.get("x-vercel-ip-city")!) : null,
      region: h.get("x-vercel-ip-country-region") || null,
      lat: h.get("x-vercel-ip-latitude") ? Number(h.get("x-vercel-ip-latitude")) : null,
      lng: h.get("x-vercel-ip-longitude") ? Number(h.get("x-vercel-ip-longitude")) : null,
      device, browser, os, source: String(b.source || "direct").slice(0, 80), path: String(b.path || "/").slice(0, 200),
    })
  } catch { /* noop */ }
  return NextResponse.json({ ok: true })
}
