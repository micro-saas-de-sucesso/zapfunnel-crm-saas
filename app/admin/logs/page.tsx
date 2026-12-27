"use client"

import { useState } from "react"
import { Download, Search } from "lucide-react"
import { AdminShell } from "@/components/admin/admin-shell"
import { Espera, useDados } from "@/components/admin/dados"
import { botaoLeve, campo } from "@/components/crm/janela"
import { Pills, Selo, Tabela, Tile, type Tom } from "@/components/ui/bento"
import { dia, hora } from "@/lib/datas"
import { baixarCsv } from "@/lib/formato"

const NIVEL: Record<string, [string, Tom]> = { info: ["registro", "neutro"], warning: ["aviso", "ambar"], error: ["erro", "vermelho"], security: ["segurança", "lilas"] }
/** "produto_criado" vira "Produto criado". */
const ACENTO: Record<string, string> = { usuario: "conta", lancamento: "lançamento", promocao: "promoção", "2fa": "código do Telegram" }
const acao = (a: string) => { const t = String(a || "").split(/[_.]/).map((p) => ACENTO[p] || p).join(" ").replace(/^conta (.*)o$/, "conta $1a"); return t[0]?.toUpperCase() + t.slice(1) }

export default function LogsPage() {
  const [nivel, setNivel] = useState<"all" | "info" | "warning" | "error" | "security">("all"), [q, setQ] = useState(""), { d, erro, ler } = useDados(`/api/admin/logs?level=${nivel}`), s = q.trim().toLowerCase()
  const lista = (d?.logs || []).filter((l: any) => !s || `${acao(l.action)} ${l.actor} ${l.target}`.toLowerCase().includes(s))
  return (
    <AdminShell title="Registros" subtitle="O que foi feito, por quem e quando">
      <Tile titulo={d ? `${lista.length} registros` : "Registros"} acao={<div className="flex w-full flex-wrap items-center gap-2 lg:w-auto"><Pills rotulo="Nível" valor={nivel} onChange={setNivel} opcoes={[{ id: "all", nome: "Todos" }, { id: "info", nome: "Registros" }, { id: "warning", nome: "Avisos" }, { id: "error", nome: "Erros" }, { id: "security", nome: "Segurança" }] as const} /><label className="relative min-w-40 flex-1 lg:w-52"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar registro" placeholder="Buscar" className={`${campo} rounded-full pl-10`} /></label><button disabled={!lista.length} onClick={() => baixarCsv("registros.csv", [["Quando", "Nível", "O que", "Quem", "Onde"], ...lista.map((l: any) => [new Date(l.created_at).toLocaleString("pt-BR"), NIVEL[l.level]?.[0] || l.level, acao(l.action), l.actor || "sistema", l.target])])} className={botaoLeve}><Download className="size-4" /> Planilha</button></div>}>
        {!d ? <Espera erro={erro} onTentar={ler} /> : <Tabela colunas={["Quando", "Nível", "O que", "Quem", "Onde"]} vazio="Nenhum registro.">{lista.map((l: any) => <tr key={l.id}><td className="whitespace-nowrap font-mono text-[12px] text-muted-foreground">{dia(l.created_at)}, {hora(l.created_at)}</td><td><Selo tom={NIVEL[l.level]?.[1]}>{NIVEL[l.level]?.[0] || l.level}</Selo></td><td className="font-medium">{acao(l.action)}</td><td className="text-muted-foreground">{l.actor || "sistema"}</td><td className="max-w-72 truncate text-muted-foreground">{l.target}</td></tr>)}</Tabela>}
      </Tile>
    </AdminShell>
  )
}
