"use client"

import { pedirAceite } from "@/lib/aceite"
import { COMPARACAO, TEXTO_DOS_PLANOS } from "@/lib/planos"
import Link from "next/link"
import { Fragment, useEffect, useState } from "react"
import { Check, CreditCard, FileText, Loader2, Minus, ShieldCheck } from "lucide-react"
import { AppShell } from "@/components/crm/app-shell"
import { useAuth, authFetch } from "@/contexts/auth-context"
import { botao, botaoLeve, campo } from "@/components/crm/janela"
import { Carregando, Numero, Pills, Risco, Selo, Tile } from "@/components/ui/bento"
import { Faixa, FaixaVazia } from "@/components/crm/topo"
import { numero, reais } from "@/lib/formato"
import { cn } from "@/lib/utils"

type Uso = { uso: { id: string; nome: string; n: number; limite: number; href: string }[]; atividade: { nome: string; n: number }[] }
type Fatura = { id: string; em: string; valor: number; situacao: string; link: string | null; pdf: string | null }
const SITUACAO: Record<string, string> = { paid: "paga", open: "em aberto", void: "cancelada", uncollectible: "não paga" }

export default function GerenciarPlanoPage() {
  const { sub, reload } = useAuth()
  const [plans, setPlans] = useState<any[]>([])
  const [cycle, setCycle] = useState<"month" | "year">("month")
  const [busy, setBusy] = useState<string | null>(null)
  const [cupom, setCupom] = useState("")
  const [portalBusy, setPortalBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [uso, setUso] = useState<Uso | null>(null), [faturas, setFaturas] = useState<Fatura[]>([])

  useEffect(() => {
    authFetch("/api/plans").then((r) => r.json()).then((d) => setPlans(d.plans || []))
    authFetch("/api/uso").then((r) => (r.ok ? r.json() : null)).then(setUso).catch(() => {})
    authFetch("/api/uso?faturas=1").then((r) => (r.ok ? r.json() : null)).then((d) => setFaturas(d?.faturas || [])).catch(() => {})
    const p = new URLSearchParams(window.location.search)
    if (p.get("success")) { setNotice("Assinatura confirmada. Obrigado."); reload() }
    if (p.get("canceled")) setNotice("O pagamento foi cancelado. Nada foi cobrado.")
  }, [reload])

  const pago = plans.find((p) => p.price_month > 0)
  const desconto = pago ? Math.round((1 - pago.price_year / (pago.price_month * 12)) * 100) : 0
  const isAdmin = sub?.is_admin
  const currentSlug = isAdmin ? "enterprise" : (sub?.plan?.slug || sub?.subscription?.plan_slug || "inicial")
  const status = sub?.subscription?.status
  const isPaid = !isAdmin && currentSlug !== "inicial" && status && ["active", "trialing"].includes(status)
  const trialActive = sub?.trial_active
  const refundUntil = sub?.subscription?.refund_eligible_until

  async function subscribe(slug: string) {
    if (slug === "inicial" || slug === currentSlug) return
    if (!(await pedirAceite(cycle === "year" ? "anual" : "mensal"))) return
    setBusy(slug)
    try {
      const r = await authFetch("/api/checkout", { method: "POST", body: JSON.stringify({ slug, cycle, aceite: true, coupon: cupom.trim() || undefined }) })
      const d = await r.json()
      if (d.url) window.location.href = d.url; else { setNotice(d.error || "Erro ao iniciar checkout."); setBusy(null) }
    } catch { setNotice("Falha de conexão."); setBusy(null) }
  }
  async function openPortal() {
    setPortalBusy(true)
    try { const r = await authFetch("/api/portal", { method: "POST" }); const d = await r.json(); if (d.url) window.location.href = d.url; else setNotice(d.error || "Abra uma assinatura primeiro.") }
    catch { setNotice("Falha de conexão.") } finally { setPortalBusy(false) }
  }

  const nomePlano = isAdmin ? "Enterprise" : trialActive ? "Teste Pro" : sub?.plan?.name || "Inicial"
  const vence = isAdmin ? null : trialActive ? sub?.trial_ends_at : isPaid ? sub?.subscription?.current_period_end : null, perto = uso?.uso.filter((u) => u.limite > 0).sort((a, b) => b.n / b.limite - a.n / a.limite)[0]
  const faltam = (d: string) => { const n = Math.ceil((+new Date(d) - Date.now()) / 86400000); return n < 0 ? "já passou" : n === 0 ? "é hoje" : n === 1 ? "falta 1 dia" : `faltam ${n} dias` }
  return (
    <AppShell title="Plano e uso" subtitle="Quanto você já usa, os planos e as faturas">
      <div className="space-y-3">
        {notice && <p role="status" className="rounded-2xl bg-primary/10 px-4 py-3 text-sm text-primary">{notice}</p>}
        {!uso ? <FaixaVazia /> : <Faixa>
          <Numero rotulo="Seu plano" valor={nomePlano} nota={isAdmin ? "conta de administrador" : trialActive ? "teste gratuito" : isPaid ? `assinatura ${sub?.subscription?.cycle === "year" ? "anual" : "mensal"}` : "gratuito"} dica="O plano define quantos números, contatos, chaves e webhooks cabem na conta." />
          <Numero rotulo={trialActive ? "Teste termina" : sub?.subscription?.cancel_at_period_end ? "Termina em" : "Próxima cobrança"} valor={vence ? new Date(vence).toLocaleDateString("pt-BR") : <Risco texto="Sem data" />} nota={vence ? faltam(vence) : "nenhuma cobrança marcada"} dica="A data em que o plano renova ou termina." />
          <Numero rotulo="Mensagens neste mês" valor={numero(uso.atividade[0]?.n || 0)} nota="recebidas e enviadas" dica="Conta desde o dia 1º, na hora de Brasília." />
          <Numero rotulo="Mais perto do limite" valor={perto ? `${Math.round((perto.n / perto.limite) * 100)}%` : "Nenhum"} tom={perto && perto.n >= perto.limite ? "vermelho" : perto && perto.n / perto.limite >= 0.8 ? "ambar" : undefined} nota={perto ? `${perto.nome}: ${numero(perto.n)} de ${numero(perto.limite)}` : "tudo liberado no seu plano"} href={perto?.href} dica="O item do plano que está mais perto de acabar." />
        </Faixa>}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px] shadow-[var(--sombra)]">
          <div className="min-w-0 flex-1"><p className="text-muted-foreground">{isAdmin ? "Conta de administrador, com tudo liberado." : trialActive ? `Teste gratuito com os recursos do Pro${sub?.trial_ends_at ? `, até ${new Date(sub.trial_ends_at).toLocaleDateString("pt-BR")}` : ""}.` : isPaid ? `Assinatura ${sub?.subscription?.cycle === "year" ? "anual" : "mensal"} ativa${sub?.subscription?.current_period_end ? `, ${sub.subscription.cancel_at_period_end ? "termina" : "renova"} em ${new Date(sub.subscription.current_period_end).toLocaleDateString("pt-BR")}` : ""}.` : "Plano gratuito, com menos recursos."}</p>
            {refundUntil && new Date(refundUntil) > new Date() && <p className="mt-1 flex items-center gap-1.5 text-[13px]"><ShieldCheck className="size-4" /> Reembolso garantido até {new Date(refundUntil).toLocaleDateString("pt-BR")}.</p>}</div>
          {isPaid && <button onClick={openPortal} disabled={portalBusy} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground">{portalBusy ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />} Cartão, notas e cancelamento</button>}
        </section>

        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <Tile titulo="Uso do plano" dica="Toque em um item para ir até ele. A barra muda de cor quando passa de 80%.">{!uso ? <Carregando altura={150} /> : <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{uso.uso.map((u) => { const livre = u.limite === -1, p = livre ? 0 : Math.min(100, (u.n / Math.max(1, u.limite)) * 100); return (
            <li key={u.id}><Link href={u.href} className="block rounded-xl hover:text-muted-foreground"><span className="flex justify-between text-[13px]"><span>{u.nome}</span><span className="font-mono text-muted-foreground"><b className="font-semibold text-foreground">{numero(u.n)}</b> {livre ? "sem limite" : `de ${numero(u.limite)}`}</span></span><span className="mt-2 block h-2 overflow-hidden rounded-full bg-muted"><span className={cn("block h-full rounded-full", p >= 100 ? "bg-destructive" : p >= 80 ? "bg-amber-400" : "bg-primary")} style={{ width: livre ? "100%" : `${p}%`, opacity: livre ? 0.25 : 1 }} /></span>{p >= 100 && <span className="mt-1.5 block text-[12px] text-destructive">Limite atingido</span>}</Link></li>) })}</ul>}</Tile>
          <Tile titulo="Atividade" dica="O que a conta está fazendo agora e neste mês.">{!uso ? <Carregando altura={150} /> : <dl className="divide-y divide-border">{uso.atividade.map((a) => <div key={a.nome} className="flex justify-between py-2 text-[13px] first:pt-0 last:pb-0"><dt className="text-muted-foreground">{a.nome}</dt><dd className="font-mono font-semibold">{numero(a.n)}</dd></div>)}</dl>}</Tile>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-2">
          <Pills rotulo="Forma de pagamento" valor={cycle} onChange={setCycle} opcoes={[{ id: "month", nome: "Mensal" }, { id: "year", nome: desconto > 0 ? `Anual, ${desconto}% menos` : "Anual" }] as const} />
          <input aria-label="Cupom de desconto" placeholder="Cupom" maxLength={30} value={cupom} onChange={(e) => setCupom(e.target.value.toUpperCase())} className={cn(campo, "w-40 rounded-full font-mono")} />
        </div>

        <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {!plans.length && [1, 2, 3, 4].map((i) => <Carregando key={i} altura={420} />)}
          {plans.map((p) => {
            const price = cycle === "year" ? p.price_year : p.price_month, isCurrent = currentSlug === p.slug, free = p.slug === "inicial"
            return (
              <Tile key={p.slug} titulo={p.name} acao={isCurrent ? <Selo tom="verde">seu plano</Selo> : p.highlighted ? <Selo tom="lilas">recomendado</Selo> : undefined} className={cn(p.highlighted && "border-foreground/30")}>
                <p className="text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{free ? "R$ 0" : reais(cycle === "year" ? Math.round(price / 12) : price)}{!free && <span className="ml-1 font-sans text-[12px] font-normal tracking-normal text-muted-foreground">por mês</span>}</p>
                <p className="mt-2 min-h-4 text-[12px] text-muted-foreground">{!free && cycle === "year" ? `${reais(price)} por ano, em uma cobrança` : ""}</p>
                <p className="mt-3 text-[13px] text-muted-foreground">{TEXTO_DOS_PLANOS[p.slug]?.info || p.description}</p>
                <ul className="mb-6 mt-5 space-y-2.5 border-t border-border pt-5">{(TEXTO_DOS_PLANOS[p.slug]?.itens || p.features || []).map((f: string) => <li key={f} className="flex items-start gap-2.5 text-[13px]"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{f}</li>)}</ul>
                <button onClick={() => subscribe(p.slug)} disabled={isCurrent || free || !!busy} className={cn(p.highlighted && !isCurrent ? botao : botaoLeve, "mt-auto w-full")}>{busy === p.slug && <Loader2 className="size-4 animate-spin" />}{isCurrent ? "Plano atual" : free ? "Grátis" : "Assinar"}</button>
              </Tile>
            )
          })}
        </div>
        {!!plans.length && <Tile titulo="O que cada plano tem"><div className="-mx-5 overflow-x-auto px-5"><table className="w-full min-w-[640px] text-[13px]"><thead><tr><th className="pb-3 text-left font-medium"><span className="sr-only">Recurso</span></th>{plans.map((p) => <th key={p.slug} className={cn("w-[17%] pb-3 text-center font-semibold", currentSlug === p.slug && "text-primary")}>{p.name}</th>)}</tr></thead><tbody>
          {COMPARACAO.map((g) => <Fragment key={g.grupo}><tr><td colSpan={plans.length + 1} className="pb-1.5 pt-4 text-[11.5px] text-muted-foreground">{g.grupo}</td></tr>{g.linhas.map((l) => <tr key={l.nome} className="border-t border-border"><td className="py-2.5 pr-3"><Link href={l.href} className="hover:underline">{l.nome}</Link></td>{plans.map((p) => { const v = l.de(p.limits || {}, p.slug); return <td key={p.slug} className="py-2.5 text-center">{v === true ? <Check aria-label="tem" className="mx-auto size-4 text-primary" /> : v === false ? <Minus aria-label="não tem" className="mx-auto size-4 text-muted-foreground/50" /> : <span className="font-mono text-[12.5px]">{typeof v === "number" ? numero(v) : v}</span>}</td> })}</tr>)}</Fragment>)}
        </tbody></table></div></Tile>}
        {!!faturas.length && <Tile titulo="Faturas"><ul className="divide-y divide-border">{faturas.map((f) => <li key={f.id} className="flex items-center gap-3 py-2.5 text-[13px]"><FileText className="size-4 text-muted-foreground" /><span className="flex-1">{new Date(f.em).toLocaleDateString("pt-BR")}</span><span className="font-mono">{reais(f.valor)}</span><Selo tom={f.situacao === "paid" ? "verde" : f.situacao === "open" ? "ambar" : "neutro"}>{SITUACAO[f.situacao] || f.situacao}</Selo>{f.link && <a href={f.link} target="_blank" rel="noopener noreferrer" className="text-elo hover:underline">Ver</a>}</li>)}</ul></Tile>}
        <p className="py-2 text-center text-xs text-muted-foreground">Pagamento pela Stripe. Reembolso em até 7 dias.</p>
      </div>
    </AppShell>
  )
}
