// Tema claro, escuro ou o do aparelho. A escolha fica no navegador de cada pessoa.
export type Tema = "escuro" | "claro" | "sistema"
export const CHAVE_TEMA = "zf-tema"
const FUNDO = { dark: "#0c0e14", light: "#f3f7f5" }

/** O site público é sempre claro: o tema escolhido vale no painel. */
export const ROTAS_DO_SITE = ["/", "/recursos", "/precos", "/primeiros-passos", "/contato", "/termos", "/privacidade", "/cookies"]
const noSite = () => ROTAS_DO_SITE.includes(location.pathname)

/** Roda antes da primeira pintura, para a tela não piscar no tema errado. */
export const ANTES_DE_PINTAR = `(function(){try{var t=localStorage.getItem("${CHAVE_TEMA}")||"escuro",e=t==="escuro"||(t==="sistema"&&matchMedia("(prefers-color-scheme: dark)").matches);if(${JSON.stringify(ROTAS_DO_SITE)}.indexOf(location.pathname)>=0)e=false;document.documentElement.classList.toggle("dark",e);document.documentElement.style.colorScheme=e?"dark":"light"}catch(e){}})()`

const ouvintes = new Set<() => void>()
export const lerTema = (): Tema => { try { const t = localStorage.getItem(CHAVE_TEMA); return t === "claro" || t === "sistema" ? t : "escuro" } catch { return "escuro" } }
export const estaEscuro = () => { if (noSite()) return false; const t = lerTema(); return t === "escuro" || (t === "sistema" && matchMedia("(prefers-color-scheme: dark)").matches) }

export function aplicarTema() {
  const e = estaEscuro(), h = document.documentElement
  h.classList.add("sem-transicao"); h.classList.toggle("dark", e); h.style.colorScheme = e ? "dark" : "light"
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", e ? FUNDO.dark : FUNDO.light))
  setTimeout(() => h.classList.remove("sem-transicao"), 60)
  ouvintes.forEach((f) => f())
}
export function mudarTema(t: Tema) { try { localStorage.setItem(CHAVE_TEMA, t) } catch { /* sem armazenamento: vale só nesta tela */ } aplicarTema() }

let ligado = false
export function ouvirTema(f: () => void) {
  ouvintes.add(f)
  if (!ligado) {
    ligado = true
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (lerTema() === "sistema") aplicarTema() })
    // outra aba mudou o tema
    addEventListener("storage", (e) => { if (e.key === CHAVE_TEMA) aplicarTema() })
  }
  return () => { ouvintes.delete(f) }
}
