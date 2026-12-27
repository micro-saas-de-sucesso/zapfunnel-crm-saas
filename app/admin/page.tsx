"use client"

import Link from "next/link"
import { AdminShell } from "@/components/admin/admin-shell"
import { Espera, useDados } from "@/components/admin/dados"
import { Foto } from "@/components/crm/foto"
import { Contar, Grade, Linha, Medidor, Numero, Segmentos, Selo, Tile, Vazio } from "@/components/ui/bento"
import { quando } from "@/lib/datas"
import { numero, reais } from "@/lib/formato"

const CORES = ["#94a3b8", "#38bdf8", "var(--primary)", "var(--lilas)", "#fbbf24"]

export default function AdminOverviewPage() {
  const { d, erro, ler } = useDados("/api/admin/overview"), t = d?.totals
  return (
    <AdminShell title="Visão geral" subtitle="Assinaturas da Stripe e uso do sistema">
      {!d ? <Espera erro={erro} onTentar={ler} /> : (
        <Grade>
          <section className="flex min-w-0 flex-col justify-between gap-8 rounded-[26px] bg-primary p-5 text-primary-foreground sm:col-span-2">
            <h2 className="text-[13px] font-medium opacity-80">Receita por mês</h2>
            <div><p className="break-words font-mono text-[44px] font-semibold leading-none tracking-[-0.05em] sm:text-[56px]"><Contar valor={t.mrr} formato={reais} /></p><p className="mt-3 text-[13px] opacity-80">{t.paying ? `${reais(t.arr)} por ano, ${reais(t.arpu)} em média por assinatura` : "Nenhuma assinatura paga até agora"}</p></div>
          </section>
          <Tile titulo="Contas que pagam"><Medidor pct={t.users ? (t.paying / t.users) * 100 : 0}><p className="mt-3 font-mono text-[30px] font-semibold leading-none tracking-[-0.04em]"><Contar valor={t.paying} /> <span className="text-muted-foreground">de {numero(t.users)}</span></p><p className="mt-2 text-[12px] text-muted-foreground">{numero(t.trials)} no teste de 7 dias</p></Medidor></Tile>
          <div className="grid gap-3"><Numero rotulo="Pagamento atrasado" valor={<Contar valor={t.late} />} nota="a Stripe segue tentando" tom={t.late ? "ambar" : undefined} /><Numero rotulo="Cancelaram" valor={<Contar valor={t.canceled} />} nota="desde o início" /></div>
          <Numero rotulo="Contas" valor={<Contar valor={t.users} />} nota="criadas até hoje" href="/admin/usuarios" />
          <Numero rotulo="WhatsApp conectados" valor={<Contar valor={t.channels} />} nota="números ligados agora" />
          <Numero rotulo="Mensagens recebidas" valor={<Contar valor={t.received} />} nota="últimos 30 dias" />
          <Numero rotulo="Mensagens enviadas" valor={<Contar valor={t.sent} />} nota="últimos 30 dias" />
          <Tile titulo="Contas por plano" className="sm:col-span-2">
            <Segmentos partes={d.plans.map((p: any, i: number) => ({ id: p.slug, nome: p.name, n: p.people, cor: CORES[i % CORES.length] }))} />
            <ul className="mt-4 border-t border-border pt-2">{d.plans.map((p: any) => <li key={p.slug} className="flex items-center justify-between gap-3 py-1.5 text-[13px]"><span>{p.name}</span><span className="text-muted-foreground">{numero(p.paying)} {p.paying === 1 ? "paga" : "pagas"}<span className="ml-3 inline-block min-w-20 text-right font-mono font-medium text-foreground">{reais(p.mrr)}</span></span></li>)}</ul>
          </Tile>
          <Tile titulo="Contas mais novas" className="sm:col-span-2" acao={<Link href="/admin/usuarios" className="font-mono text-[12px] font-medium text-muted-foreground hover:text-foreground">Ver todas</Link>}>
            {!d.recent.length ? <Vazio titulo="Nenhuma conta" /> : <div className="-mx-2">{d.recent.map((u: any) => <Linha key={u.id} href={`/admin/usuarios?q=${encodeURIComponent(u.email || "")}`} inicio={<Foto nome={u.full_name || u.email} tamanho={36} />} titulo={u.full_name || u.email} nota={u.full_name && u.email} fim={<span className="flex items-center gap-2"><Selo>{u.plan_slug || "inicial"}</Selo><span className="text-[11px] text-muted-foreground">{quando(u.created_at)}</span></span>} />)}</div>}
          </Tile>
        </Grade>
      )}
    </AdminShell>
  )
}
