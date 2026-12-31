// Tema claro, escuro ou o do aparelho. A escolha fica no navegador de cada pessoa.
export type Tema = "escuro" | "claro" | "sistema"
export const CHAVE_TEMA = "zf-tema"
const FUNDO = { dark: "#0c0e14", light: "#f3f7f5" }, MOLDURA = "#0a0a0a"
/** Telas com a moldura do painel. As outras (site, entrada, documentos) usam as cores do site. */
export const TELAS_DO_PAINEL = "^/(dashboard|inbox|funil|contatos|broadcast|flows|automacoes|relatorios|conectar|integracoes|gerenciar-plano|perfil|configuracoes|admin)(/|$)"
const noPainel = () => new RegExp(TELAS_DO_PAINEL).test(location.pathname)

/** O site público é sempre claro: o tema escolhido vale no painel. */
export const ROTAS_DO_SITE = ["/", "/recursos", "/precos", "/primeiros-passos", "/contato", "/termos", "/privacidade", "/cookies"]
const noSite = () => ROTAS_DO_SITE.includes(location.pathname)

/** Roda antes da primeira pintura, para a tela não piscar no tema errado. */
export const ANTES_DE_PINTAR = `(function(){try{var t=localStorage.getItem("${CHAVE_TEMA}")||"claro",e=t==="escuro"||(t==="sistema"&&matchMedia("(prefers-color-scheme: dark)").matches);if(${JSON.stringify(ROTAS_DO_SITE)}.indexOf(location.pathname)>=0)e=false;document.documentElement.classList.toggle("dark",e);document.documentElement.classList.toggle("painel",new RegExp(${JSON.stringify(TELAS_DO_PAINEL)}).test(location.pathname));document.documentElement.style.colorScheme=e?"dark":"light"}catch(e){}})()`

const ouvintes = new Set<() => void>()
export const lerTema = (): Tema => { try { const t = localStorage.getItem(CHAVE_TEMA); return t === "escuro" || t === "sistema" ? t : "claro" } catch { return "claro" } }
export const estaEscuro = () => { if (noSite()) return false; const t = lerTema(); return t === "escuro" || (t === "sistema" && matchMedia("(prefers-color-scheme: dark)").matches) }

export function aplicarTema() {
  const e = estaEscuro(), h = document.documentElement
  h.classList.add("sem-transicao"); h.classList.toggle("dark", e); h.classList.toggle("painel", noPainel()); h.style.colorScheme = e ? "dark" : "light"
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", noPainel() ? MOLDURA : e ? FUNDO.dark : FUNDO.light))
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
