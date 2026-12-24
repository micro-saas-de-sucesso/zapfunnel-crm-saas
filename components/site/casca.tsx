"use client"

import "@fontsource-variable/outfit"
import "./site.css"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowUp, ChevronDown, Menu, X } from "lucide-react"
import { abrirChat } from "@/app/ChatwootLoader"
import { Logo } from "@/components/brand/logo"
import { useAuth } from "@/contexts/auth-context"
import { MENU } from "@/lib/site"
import { cn } from "@/lib/utils"

/** Topo, rodapé e os movimentos de entrada, iguais em todas as páginas do site. */
export function Casca({ children }: { children: React.ReactNode }) {
  const caminho = usePathname(), { user } = useAuth(), [desceu, setDesceu] = useState(false), [longe, setLonge] = useState(false), [aberto, setAberto] = useState(false), raiz = useRef<HTMLDivElement>(null), barra = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let q = 0
    const ver = () => { const d = document.documentElement, y = d.scrollTop, m = d.scrollHeight - d.clientHeight; setDesceu(y > 20); setLonge(y > 700); if (barra.current) barra.current.style.transform = `scaleX(${m > 0 ? y / m : 0})` }
    const rola = () => { cancelAnimationFrame(q); q = requestAnimationFrame(ver) }
    ver(); window.addEventListener("scroll", rola, { passive: true })
    return () => { cancelAnimationFrame(q); window.removeEventListener("scroll", rola) }
  }, [])
  // o texto já vem visível do servidor; só o que está abaixo da dobra espera a hora de entrar
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const o = new IntersectionObserver((l) => l.forEach((e) => { if (!e.isIntersecting) return; const t = e.target as HTMLElement; o.unobserve(t); t.dataset.entra = ""; delete t.dataset.fora }), { rootMargin: "0px 0px -8% 0px" })
    raiz.current?.querySelectorAll<HTMLElement>("[data-surge]").forEach((e) => { if (e.getBoundingClientRect().top > innerHeight) { e.dataset.fora = ""; o.observe(e) } })
    return () => o.disconnect()
  }, [])
  useEffect(() => {
    if (!aberto) return
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false) }
    document.body.style.overflow = "hidden"; window.addEventListener("keydown", esc)
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", esc) }
  }, [aberto])
  const entrar = user ? { href: "/dashboard", nome: "Abrir o painel" } : { href: "/login", nome: "Entrar" }
  return (
    <div className="site" ref={raiz}>
      <div ref={barra} className="s-progresso" aria-hidden />
      <header className={cn("s-topo", desceu && "desceu")}>
        <div className="s-caixa">
          <Link href="/" className="s-marca" aria-label="ZapFunnel, início"><Logo size="lg" /></Link>
          <nav className="s-nav" aria-label="Principal">
            {MENU.map((m) => (
              <div key={m.nome}>
                <Link href={m.href} className="elo" aria-current={caminho === m.href ? "page" : undefined}>{m.nome}{m.itens && <ChevronDown className="size-4" aria-hidden />}</Link>
                {m.itens && <div className="s-sub">{m.itens.map(([n, h]) => <Link key={h} href={h}>{n}</Link>)}</div>}
              </div>
            ))}
            <Link href={entrar.href} className="s-btn"><span>{entrar.nome}</span></Link>
          </nav>
          <button type="button" className="s-hamb" aria-label="Abrir menu" aria-expanded={aberto} onClick={() => setAberto(true)}><Menu className="size-7" /></button>
        </div>
      </header>
      {aberto && (
        <div className="s-gaveta" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="flex items-center justify-between"><Logo /><button type="button" autoFocus aria-label="Fechar menu" onClick={() => setAberto(false)} className="grid size-12 place-items-center"><X className="size-7" /></button></div>
          <nav onClick={() => setAberto(false)} className="mb-6 mt-3">{MENU.map((m) => <div key={m.nome}><Link href={m.href}>{m.nome}</Link>{m.itens?.map(([n, h]) => <Link key={h} href={h} className="filho">{n}</Link>)}</div>)}</nav>
          <Link href={entrar.href} className="s-btn"><span>{entrar.nome}</span></Link>
        </div>
      )}
      <main>{children}</main>
      <footer className="s-pe">
        <div className="s-caixa">
          <div className="colunas">
            <div><span className="s-marca"><Logo size="lg" /></span><p className="mt-5 max-w-[460px]">Conversas, contatos, funil, campanhas e relatórios do WhatsApp numa tela só, para quem vende pelo celular.</p></div>
            <nav aria-label="Páginas"><h2>Páginas</h2><ul><li><Link href="/">Início</Link></li>{MENU.map((m) => <li key={m.nome}><Link href={m.href}>{m.nome}</Link></li>)}</ul></nav>
            <nav aria-label="Documentos"><h2>Documentos</h2><ul><li><Link href="/termos">Termos de uso</Link></li><li><Link href="/privacidade">Privacidade</Link></li><li><Link href="/cookies">Cookies</Link></li><li><Link href="/recursos#seguranca">Segurança e dados</Link></li></ul></nav>
            <div><h2>Atendimento</h2><ul><li><button type="button" onClick={() => abrirChat()}>Conversar pelo chat</button></li><li><Link href="/contato">Escrever para a equipe</Link></li><li><Link href={entrar.href}>{entrar.nome}</Link></li></ul></div>
          </div>
          <div className="fim"><p>O ZapFunnel não é da Meta nem tem ligação com ela. WhatsApp e Instagram são marcas da Meta.</p><p>© {new Date().getFullYear()} ZapFunnel</p></div>
        </div>
      </footer>
      <button type="button" className={cn("s-sobe", longe && "sim")} aria-label="Voltar ao topo" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><ArrowUp className="size-6" /></button>
    </div>
  )
}
