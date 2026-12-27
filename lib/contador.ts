// Número de conversas esperando, em vermelho no ícone da aba, no título e no ícone do aplicativo instalado.
let n = 0, vigia: MutationObserver | null = null, desenho = "", imagem: HTMLImageElement | null = null
const texto = () => (n > 99 ? "99+" : String(n))

function aplicar() {
  const semNumero = document.title.replace(/^\(\d+\+?\) /, ""), titulo = n ? `(${texto()}) ${semNumero}` : semNumero
  if (document.title !== titulo) document.title = titulo
  const href = n && desenho ? desenho : "/icon.svg"
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]').forEach((l) => { if (l.getAttribute("href") !== href) l.setAttribute("href", href) })
}
async function desenhar() {
  if (!n) { desenho = ""; return }
  if (!imagem) { const i = new Image(); i.src = "/icon-192.png"; await i.decode().catch(() => {}); imagem = i }
  const c = document.createElement("canvas"), x = c.getContext("2d")
  if (!x) return
  c.width = c.height = 64
  try { x.drawImage(imagem, 0, 0, 64, 64) } catch { /* sem o ícone fica só o número */ }
  const t = texto(), larga = t.length === 1 ? 38 : t.length === 2 ? 48 : 60
  x.fillStyle = "#e11d2a"; x.beginPath(); x.roundRect(64 - larga, 0, larga, 38, 19); x.fill()
  x.fillStyle = "#fff"; x.font = `bold ${t.length > 2 ? 26 : 31}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 64 - larga / 2, 20.5)
  desenho = c.toDataURL("image/png")
}
export async function contar(novo: number) {
  if (typeof document === "undefined") return
  const mudou = novo !== n
  n = novo
  if (mudou) { await desenhar(); const nav = navigator as any; (n ? nav.setAppBadge?.(n) : nav.clearAppBadge?.())?.catch?.(() => {}) }
  aplicar()
  // trocar de tela refaz o título: o número volta em seguida
  if (!vigia && n) { vigia = new MutationObserver(aplicar); vigia.observe(document.head, { childList: true, subtree: true, characterData: true }) }
}
