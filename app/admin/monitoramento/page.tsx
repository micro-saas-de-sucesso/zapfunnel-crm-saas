"use client"

import { RefreshCw } from "lucide-react"
import { AdminShell } from "@/components/admin/admin-shell"
import { Espera, useDados } from "@/components/admin/dados"
import { botaoLeve } from "@/components/crm/janela"
import { Barras, Contar, Grade, Numero, Selo, Tabela, Tile, Vazio, type Tom } from "@/components/ui/bento"
import { dia, hora } from "@/lib/datas"

const ESTADO: Record<string, [string, Tom]> = { operational: ["no ar", "verde"], off: ["não configurado", "ambar"], down: ["fora do ar", "vermelho"] }
const NOME: Record<string, string> = { desktop: "Computador", mobile: "Celular", tablet: "Tablet", direct: "Direto", direto: "Direto" }, nome = (v: string) => NOME[String(v).toLowerCase()] || v

function Lista({ titulo, linhas }: { titulo: string; linhas: [string, number][] }) {
  const maior = Math.max(1, ...linhas.map((l) => l[1]))
  return <Tile titulo={titulo}>{!linhas.length ? <Vazio titulo="Sem visitas" /> : <ul className="space-y-1">{linhas.map(([k, n]) => <li key={k} className="relative flex items-center justify-between gap-3 overflow-hidden rounded-xl px-3 py-2 text-[13px]"><span aria-hidden className="absolute inset-y-0 left-0 rounded-xl bg-muted" style={{ width: `${(n / maior) * 100}%` }} /><span className="relative truncate">{nome(k)}</span><span className="relative font-mono font-medium">{n}</span></li>)}</ul>}</Tile>
}

export default function MonitoramentoPage() {
  const { d, erro, ler } = useDados("/api/admin/monitoring"), v = d?.visitors, ruins = d?.services.filter((s: any) => s.status === "down").length
  // as visitas lidas, contadas por dia
  const porDia = new Map<string, number>(); for (const r of v?.recent || []) { const k = String(r.created_at).slice(0, 10); porDia.set(k, (porDia.get(k) || 0) + 1) }
  const dias = Array.from({ length: 30 }, (_, i) => { const k = new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10); return { nome: k.split("-").slice(1).reverse().join("/"), n: porDia.get(k) || 0 } })
  return (
    <AdminShell title="Visitas e serviços" subtitle="Quem abriu o site e o que está no ar">
      {!d ? <Espera erro={erro} onTentar={ler} /> : (
        <Grade>
          <Tile titulo="Serviços" className="sm:col-span-2" acao={<button onClick={ler} className={botaoLeve}><RefreshCw className="size-4" /> Medir de novo</button>}>
            <p className="mb-3 text-[22px] font-semibold tracking-[-0.03em]">{ruins ? `${ruins} fora do ar` : "Tudo respondendo"}</p>
            <ul>{d.services.map((s: any) => <li key={s.service} className="flex items-center gap-3 border-t border-border py-2.5 text-[13px]"><span className="flex-1 font-medium">{s.service}</span><span className="font-mono text-[12px] text-muted-foreground">{s.latency_ms ? `${s.latency_ms} ms` : ""}</span><Selo tom={ESTADO[s.status]?.[1]}>{ESTADO[s.status]?.[0]}</Selo></li>)}</ul>
          </Tile>
          <Tile titulo="Visitas por dia" nota="nas últimas 200" className="sm:col-span-2"><Barras rotulo="30 dias" unidade="visitas" dados={dias} fim="hoje" altura={150} /></Tile>
          <Numero rotulo="Visitas" valor={<Contar valor={v.total} />} nota="desde o início" />
          <Numero rotulo="Países" valor={<Contar valor={v.byCountry.length} />} nota="nas últimas 200 visitas" />
          <Numero rotulo="Vieram de" valor={v.bySource[0] ? nome(v.bySource[0][0]) : "Sem dados"} nota="origem mais comum" />
          <Numero rotulo="Aparelho mais usado" valor={v.byDevice[0] ? nome(v.byDevice[0][0]) : "Sem dados"} nota="nas últimas 200 visitas" />
          <div className="grid gap-3 sm:col-span-2 md:grid-cols-3 lg:col-span-4"><Lista titulo="Por país" linhas={v.byCountry} /><Lista titulo="Por aparelho" linhas={v.byDevice} /><Lista titulo="Por origem" linhas={v.bySource} /></div>
          <Tile titulo="Visitas recentes" className="sm:col-span-2 lg:col-span-4">
            <Tabela colunas={["Quando", "Lugar", "Aparelho", "Navegador", "Origem"]} vazio="Nenhuma visita registrada.">{v.recent.slice(0, 25).map((r: any, i: number) => <tr key={i}><td className="font-mono text-[12px] text-muted-foreground">{dia(r.created_at)}, {hora(r.created_at)}</td><td>{[r.city, r.country].filter(Boolean).join(", ") || "Não informado"}</td><td>{nome(r.device)}</td><td className="text-muted-foreground">{[r.browser, r.os].filter(Boolean).join(", ")}</td><td className="text-muted-foreground">{nome(r.source)}</td></tr>)}</Tabela>
          </Tile>
        </Grade>
      )}
    </AdminShell>
  )
}
