"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Briefcase, CalendarHeart, ChartColumn, Check, ContactRound, GraduationCap, KanbanSquare, KeyRound, Loader2, Megaphone, MessagesSquare, Plug, Sofa, UtensilsCrossed, Waypoints, Zap } from "lucide-react"
import { abrirChat, mandarPedido } from "@/app/ChatwootLoader"
import type { PlanoSite } from "@/lib/planos-site"
import { DUVIDAS, RECURSOS, TELAS, USOS } from "@/lib/site"
import { Foto, Ok } from "./pecas"

const ICONE = { conversa: MessagesSquare, funil: KanbanSquare, contatos: ContactRound, campanha: Megaphone, fluxo: Waypoints, automacao: Zap, relatorio: ChartColumn, plug: Plug }
const ICONE_USO = { sofa: Sofa, saude: CalendarHeart, escola: GraduationCap, chave: KeyRound, prato: UtensilsCrossed, maleta: Briefcase }
const CORES = ["#00cc61", "#6de8f2", "#6df2a2", "#c3aeff"]

/** Trilho que anda com o dedo, com a roda ou pelos quadrinhos de baixo. */
function Trilho({ rotulo, children }: { rotulo: string; children: React.ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null), [pg, setPg] = useState(0), [n, setN] = useState(1)
  useEffect(() => {
    const e = ref.current; if (!e) return
    const medir = () => { const passo = (e.firstElementChild as HTMLElement).offsetWidth + 24, cabem = Math.max(1, Math.round((e.clientWidth + 24) / passo)); setN(Math.max(1, children.length - cabem + 1)); setPg(Math.round(e.scrollLeft / passo)) }
    medir(); const o = new ResizeObserver(medir); o.observe(e); e.addEventListener("scroll", medir, { passive: true })
    return () => { o.disconnect(); e.removeEventListener("scroll", medir) }
  }, [children.length])
  const ir = (i: number) => { const e = ref.current!; e.scrollTo({ left: i * ((e.firstElementChild as HTMLElement).offsetWidth + 24), behavior: "smooth" }) }
  return <><div ref={ref} className="s-trilho" role="group" aria-label={rotulo} tabIndex={0}>{children}</div>
    <div className="s-pontos">{Array.from({ length: n }, (_, i) => <button key={i} type="button" aria-label={`Ir para o cartão ${i + 1}`} aria-current={pg === i || undefined} onClick={() => ir(i)}><span /></button>)}</div></>
}

export const Recursos = () => <Trilho rotulo="Recursos">{RECURSOS.map((r, i) => { const I = ICONE[r.icone]; return <article key={r.nome} className="s-cartao"><span className="ico" style={{ background: CORES[i % 4] }}><I /></span><h3>{r.nome}</h3><p>{r.texto}</p><Link href={r.href} aria-label={`Ver mais sobre ${r.nome}`}>Ver mais <ArrowUpRight className="size-5" /></Link></article> })}</Trilho>

export const Usos = () => <Trilho rotulo="Situações de uso">{USOS.map((u) => { const I = ICONE_USO[u.icone]; return <article key={u.quem} className="s-uso"><I className="fundo" aria-hidden strokeWidth={2.4} /><header><span><I className="size-7" /></span><div><h3>{u.quem}</h3><p>{u.onde}</p></div></header><p>{u.texto}</p><ul>{u.usa.map((x) => <li key={x}><Check className="size-4" strokeWidth={3} />{x}</li>)}</ul></article> })}</Trilho>

export function Telas() {
  const [i, setI] = useState(0), t = TELAS[i], abas = useRef<HTMLDivElement>(null)
  const tecla = (e: React.KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; const j = (i + d + TELAS.length) % TELAS.length; setI(j); (abas.current?.children[j] as HTMLElement)?.focus() }
  return <><div ref={abas} role="tablist" aria-label="Telas do sistema" className="s-abas" onKeyDown={tecla}>{TELAS.map((x, j) => <button key={x.foto} type="button" role="tab" id={`aba-${x.foto}`} aria-controls="s-tela" aria-selected={i === j} tabIndex={i === j ? 0 : -1} onClick={() => setI(j)}>{x.nome}</button>)}</div>
    <div role="tabpanel" id="s-tela" aria-labelledby={`aba-${t.foto}`}><div className="s-janela"><Foto key={t.foto} nome={t.foto} h={t.alto} alt={`Tela ${t.nome} do ZapFunnel. ${t.texto}`} /></div><p className="mt-6 text-center">{t.texto} <span className="s-nota">Loja e números de exemplo.</span></p></div></>
}

const brl = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })
export function Precos({ planos }: { planos: PlanoSite[] }) {
  const [ano, setAno] = useState(false), p = planos.find((x) => x.mes > 0), menos = p ? Math.round((1 - p.ano / (p.mes * 12)) * 100) : 0
  return <>
    <div className="s-chave"><span data-on={!ano || undefined}>Mensal</span><button type="button" role="switch" aria-checked={ano} aria-label="Mostrar o preço do plano anual" onClick={() => setAno(!ano)} /><span data-on={ano || undefined}>Anual</span>
      {menos > 0 && <em><svg width="56" height="26" viewBox="0 0 56 26" fill="none" stroke="#6c6c6c" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M54 3C34 0 16 7 4 22M4 22l2-10M4 22l10-3" /></svg>{menos}% menos</em>}</div>
    <div className="s-precos">{planos.map((x) => <article key={x.slug} className="s-plano" data-destaque={x.destaque || undefined}>{x.destaque && <span className="s-fita">Recomendado</span>}
      <h3>{x.nome}</h3><p className="nota">{x.info}</p><p className="valor">R$ {brl(ano && x.mes ? x.ano / 12 : x.mes)} <small>por mês</small></p><p className="ano">{ano && x.mes ? `R$ ${brl(x.ano)} por ano, de uma vez` : ""}</p>
      <ul>{x.itens.map(([t, tem]) => <li key={t} data-nao={!tem || undefined}><Ok nao={!tem} /><span>{!tem && <span className="sr-only">Não tem: </span>}{t}</span></li>)}</ul>
      <button type="button" className="s-btn contorno" onClick={() => abrirChat(`Quero o plano ${x.nome}${x.mes ? (ano ? ", anual" : ", mensal") : ""}.`)}><span>Pedir este plano</span></button></article>)}</div>
  </>
}

export const Duvidas = ({ lista = DUVIDAS }: { lista?: [string, string][] }) => <div className="s-duvidas">{lista.map(([q, r]) => <details key={q}><summary>{q}</summary><p>{r}</p></details>)}</div>

/** Só o e-mail: abre uma conversa de verdade com a equipe, no mesmo chat do site. */
export function PedeConta({ botao = "Pedir acesso" }: { botao?: string }) {
  const [email, setEmail] = useState(""), [fase, setFase] = useState<"" | "indo" | "foi">(""), [erro, setErro] = useState("")
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); if (fase) return
    setFase("indo"); setErro("")
    const r = await mandarPedido({ texto: `Quero uma conta no ZapFunnel. Meu e-mail: ${email.trim()}`, email: email.trim() })
    setFase(r ? "" : "foi"); setErro(r)
  }
  if (fase === "foi") return <p role="status" className="s-aviso">Pedido recebido. A equipe responde pelo chat, <button type="button" className="font-semibold underline" onClick={() => abrirChat()}>abra a conversa</button> quando quiser.</p>
  return <><form onSubmit={enviar} className="s-pede"><input type="email" required maxLength={120} autoComplete="email" aria-label="Seu e-mail" placeholder="Seu e-mail" value={email} onChange={(e) => setEmail(e.target.value)} /><button className="s-btn escuro" disabled={!!fase}><span className="flex items-center gap-2">{fase && <Loader2 className="size-4 animate-spin" />}{botao}</span></button></form>{erro && <p role="alert" className="s-aviso">{erro}</p>}</>
}

const ASSUNTOS = ["Quero uma conta", "Dúvida sobre planos", "Já uso e preciso de ajuda", "Sobre os meus dados", "Outro assunto"]
export function FormContato() {
  const [f, setF] = useState({ nome: "", email: "", assunto: ASSUNTOS[0], texto: "" }), [fase, setFase] = useState<"" | "indo" | "foi">(""), [erro, setErro] = useState("")
  const muda = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); if (fase) return
    setFase("indo"); setErro("")
    const r = await mandarPedido({ texto: `${f.assunto}\n${f.texto.trim()}\n\n${f.nome.trim()}, ${f.email.trim()}`, nome: f.nome.trim(), email: f.email.trim() })
    setFase(r ? "" : "foi"); setErro(r)
  }
  if (fase === "foi") return <div role="status" className="s-quadro"><h3>Mensagem recebida</h3><p>Quem lê é uma pessoa da equipe. A resposta aparece no chat deste site, neste mesmo navegador.</p><button type="button" className="s-btn mt-6" onClick={() => abrirChat()}><span>Abrir a conversa</span></button></div>
  return <form onSubmit={enviar} className="s-form">
    <div className="grid gap-5 sm:grid-cols-2"><label>Nome<input required maxLength={80} autoComplete="name" value={f.nome} onChange={muda("nome")} /></label><label>E-mail<input required type="email" maxLength={120} autoComplete="email" value={f.email} onChange={muda("email")} /></label></div>
    <label>Assunto<select value={f.assunto} onChange={muda("assunto")}>{ASSUNTOS.map((a) => <option key={a}>{a}</option>)}</select></label>
    <label>Mensagem<textarea required rows={6} maxLength={3000} value={f.texto} onChange={muda("texto")} /></label>
    {erro && <p role="alert" className="text-[#c42b1c]">{erro}</p>}
    <button className="s-btn justify-self-start" disabled={!!fase}><span className="flex items-center gap-2">{fase && <Loader2 className="size-4 animate-spin" />}Enviar mensagem</span></button>
  </form>
}
