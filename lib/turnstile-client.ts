export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
type Turnstile = { render: (el: Element, o: Record<string, unknown>) => string; reset: () => void };
const ts = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

/** Desenha a verificação na tela atual. Se o script já veio de outra tela, ele não faz isso sozinho. */
export function loadTurnstile(): void {
  if (typeof document === "undefined" || !TURNSTILE_SITE_KEY) return;
  const w = ts();
  if (w) {
    document.querySelectorAll(".cf-turnstile:empty").forEach((el) => w.render(el, { sitekey: TURNSTILE_SITE_KEY, theme: "dark", language: "pt-br", size: "flexible" }));
    return;
  }
  if (document.getElementById("cf-turnstile-script")) return;
  const s = document.createElement("script"); s.id = "cf-turnstile-script";
  s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js"; s.async = true; s.defer = true;
  document.head.appendChild(s);
}
export async function ensureHuman(): Promise<{ ok: boolean; reason?: string }> {
  if (!TURNSTILE_SITE_KEY) return { ok: true };
  const token = document.querySelector<HTMLInputElement>('[name="cf-turnstile-response"]')?.value;
  if (!token) return { ok: false, reason: "Confirme que você não é um robô." };
  const ok = await fetch("/api/auth/turnstile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) }).then((r) => r.ok).catch(() => false);
  try { ts()?.reset(); } catch { /* noop */ }
  return ok ? { ok: true } : { ok: false, reason: "Verificação anti-robô falhou. Recarregue a página e tente novamente." };
}
