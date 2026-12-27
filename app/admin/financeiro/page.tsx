"use client"

import { useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { AdminShell } from "@/components/admin/admin-shell"
import { acaoLinha, Confirmar, Espera, gravar, useDados } from "@/components/admin/dados"
import { botao, campo, Janela, Rotulo } from "@/components/crm/janela"
import { Contar, Girando, Grade, Numero, Pills, Segmentos, Selo, Tabela, Tile, type Tom } from "@/components/ui/bento"
import { centavos, reais } from "@/lib/formato"

const TIPOS = { receita: ["Receita", "verde", "var(--primary)"], despesa: ["Despesa", "vermelho", "var(--destructive)"], custo: ["Custo", "ambar", "#fbbf24"], investimento: ["Investimento", "lilas", "var(--lilas)"] } as Record<string, [string, Tom, string]>
const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })

export default function FinanceiroPage() {
  const { d, erro, ler } = useDados("/api/admin/finance"), [novo, setNovo] = useState(false), [sai, setSai] = useState<any>(null), [tipo, setTipo] = useState("todos"), s = d?.summary, lista = (d?.entries || []).filter((e: any) => tipo === "todos" || e.kind === tipo)
  return (
    <AdminShell title="Financeiro" subtitle="Lançamentos feitos à mão, separados da Stripe">
      {!d ? <Espera erro={erro} onTentar={ler} /> : (
        <Grade>
          <Numero rotulo="Resultado" valor={<Contar valor={s.lucro} formato={reais} />} nota="receita menos despesas e custos" tom={s.lucro < 0 ? "vermelho" : "verde"} />
          <Numero rotulo="Receita" valor={<Contar valor={s.receita} formato={reais} />} nota="o que entrou" />
          <Numero rotulo="Despesas" valor={<Contar valor={s.despesa} formato={reais} />} nota="o que saiu" />
          <Numero rotulo="Custos" valor={<Contar valor={s.custo} formato={reais} />} nota="servidores e ferramentas" />
          <Tile titulo="Para onde vai" className="sm:col-span-2 lg:col-span-4"><Segmentos formato={reais} partes={Object.entries(TIPOS).map(([k, [nome, , cor]]) => ({ id: k, nome, n: s[k] || 0, cor }))} /></Tile>
          <Tile titulo="Lançamentos" className="sm:col-span-2 lg:col-span-4" acao={<div className="flex flex-wrap gap-2"><Pills rotulo="Tipo" valor={tipo} onChange={setTipo} opcoes={[{ id: "todos", nome: "Todos" }, ...Object.entries(TIPOS).map(([id, [nome]]) => ({ id, nome }))]} /><button onClick={() => setNovo(true)} className={botao}><Plus className="size-4" /> Lançar</button></div>}>
            <Tabela colunas={["Data", "Tipo", "Categoria", "Descrição", "Valor", null]} vazio="Nenhum lançamento.">
              {lista.map((e: any) => <tr key={e.id}><td className="font-mono text-[12px] text-muted-foreground">{String(e.entry_date).slice(0, 10).split("-").reverse().join("/")}</td><td><Selo tom={TIPOS[e.kind]?.[1]}>{TIPOS[e.kind]?.[0] || e.kind}</Selo></td><td>{e.category}</td><td className="text-muted-foreground">{e.description}{e.recurring && <Selo className="ml-2">todo mês</Selo>}</td><td className="font-mono font-medium">{reais(e.amount)}</td><td><button onClick={() => setSai(e)} aria-label="Apagar lançamento" className={`${acaoLinha} ml-auto hover:text-destructive`}><Trash2 className="size-4" /></button></td></tr>)}
            </Tabela>
          </Tile>
        </Grade>
      )}
      {novo && <Novo onClose={() => setNovo(false)} onSalvou={() => { setNovo(false); ler() }} />}
      {sai && <Confirmar titulo="Apagar este lançamento?" acao="Apagar" onClose={() => setSai(null)} onSim={async () => { if (await gravar("DELETE", `/api/admin/finance?id=${sai.id}`, undefined, "Lançamento apagado.")) ler() }}>{TIPOS[sai.kind]?.[0]} de {reais(sai.amount)}{sai.description && `: ${sai.description}`}.</Confirmar>}
    </AdminShell>
  )
}
function Novo({ onClose, onSalvou }: { onClose: () => void; onSalvou: () => void }) {
  const [f, setF] = useState({ kind: "receita", category: "", description: "", amount: "", entry_date: hoje(), recurring: false }), [vai, setVai] = useState(false), valor = centavos(f.amount)
  return <Janela titulo="Novo lançamento" onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); setVai(true); const r = await gravar("POST", "/api/admin/finance", { ...f, amount: valor }, "Lançado."); setVai(false); if (r) onSalvou() }} className="space-y-4">
    <Pills rotulo="Tipo" valor={f.kind} onChange={(kind) => setF({ ...f, kind })} opcoes={Object.entries(TIPOS).map(([id, [nome]]) => ({ id, nome }))} />
    <div className="grid gap-4 sm:grid-cols-2"><label className="block"><Rotulo>Valor em reais</Rotulo><input autoFocus required inputMode="decimal" placeholder="0,00" className={campo} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label><label className="block"><Rotulo>Data</Rotulo><input type="date" required className={campo} value={f.entry_date} onChange={(e) => setF({ ...f, entry_date: e.target.value })} /></label></div>
    <label className="block"><Rotulo>Categoria</Rotulo><input className={campo} maxLength={80} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></label>
    <label className="block"><Rotulo>Descrição</Rotulo><input className={campo} maxLength={200} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={f.recurring} onChange={(e) => setF({ ...f, recurring: e.target.checked })} /> Repete todo mês (só uma marca, não lança sozinho)</label>
    <div className="flex justify-end"><button disabled={vai || valor <= 0} className={botao}>{vai && <Girando />} Lançar</button></div>
  </form></Janela>
}
