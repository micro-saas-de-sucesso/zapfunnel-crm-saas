"use client"

import { useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { AdminShell } from "@/components/admin/admin-shell"
import { acaoLinha, Confirmar, Espera, gravar, useDados } from "@/components/admin/dados"
import { botao, campo, Janela, Rotulo } from "@/components/crm/janela"
import { Contar, Girando, Grade, Numero, Selo, Tabela, Tile } from "@/components/ui/bento"
import { centavos, numero, reais } from "@/lib/formato"

const REAIS = [["price_month", "Preço por mês"], ["mrr", "Receita por mês"], ["costs", "Custos por mês"], ["profit", "Lucro por mês"]] as const

export default function ProdutosPage() {
  const { d, erro, ler } = useDados("/api/admin/products"), [aberto, setAberto] = useState<any>(null), [sai, setSai] = useState<any>(null), ps: any[] = d?.products || [], soma = (k: string) => ps.reduce((s, p) => s + (p[k] || 0), 0)
  return (
    <AdminShell title="Produtos" subtitle="Seus produtos, com números informados à mão">
      {!d ? <Espera erro={erro} onTentar={ler} /> : (
        <Grade>
          <Numero rotulo="Produtos" valor={<Contar valor={ps.length} />} nota={`${ps.filter((p) => p.status === "ativo").length} em atividade`} /><Numero rotulo="Clientes" valor={<Contar valor={soma("customers")} />} nota="somando todos" /><Numero rotulo="Receita por mês" valor={<Contar valor={soma("mrr")} formato={reais} />} nota="somando todos" tom="verde" /><Numero rotulo="Lucro por mês" valor={<Contar valor={soma("profit")} formato={reais} />} nota="somando todos" />
          <Tile titulo="Lista" className="sm:col-span-2 lg:col-span-4" acao={<button onClick={() => setAberto({ status: "ativo" })} className={botao}><Plus className="size-4" /> Novo produto</button>}>
            <Tabela colunas={["Produto", "Categoria", "Situação", "Clientes", "Receita", "Cancelamento", "Lucro", null]} vazio="Nenhum produto cadastrado.">
              {ps.map((p) => <tr key={p.id}><td><span className="block font-medium">{p.name}</span><span className="block text-[11px] text-muted-foreground">{p.domain}</span></td><td className="text-muted-foreground">{p.category}</td><td><Selo tom={p.status === "ativo" ? "verde" : "neutro"}>{p.status}</Selo></td><td className="font-mono">{numero(p.customers)}</td><td className="font-mono font-medium">{reais(p.mrr)}</td><td className="font-mono text-muted-foreground">{String(p.churn || 0).replace(".", ",")}%</td><td className="font-mono">{reais(p.profit)}</td>
                <td><span className="flex justify-end gap-1"><button onClick={() => setAberto(p)} aria-label={`Editar ${p.name}`} className={acaoLinha}><Pencil className="size-4" /></button><button onClick={() => setSai(p)} aria-label={`Apagar ${p.name}`} className={`${acaoLinha} hover:text-destructive`}><Trash2 className="size-4" /></button></span></td></tr>)}
            </Tabela>
          </Tile>
        </Grade>
      )}
      {aberto && <Editar p={aberto} onClose={() => setAberto(null)} onSalvou={() => { setAberto(null); ler() }} />}
      {sai && <Confirmar titulo="Apagar este produto?" acao="Apagar" onClose={() => setSai(null)} onSim={async () => { if (await gravar("DELETE", `/api/admin/products?id=${sai.id}`, undefined, "Produto apagado.")) ler() }}>{sai.name} sai desta lista. O site dele não muda.</Confirmar>}
    </AdminShell>
  )
}
function Editar({ p, onClose, onSalvou }: { p: any; onClose: () => void; onSalvou: () => void }) {
  const br = (v?: number) => (v ? (v / 100).toFixed(2).replace(".", ",") : ""), [f, setF] = useState<any>({ name: p.name || "", category: p.category || "", domain: p.domain || "", status: p.status || "ativo", customers: p.customers || 0, churn: p.churn || 0, ...Object.fromEntries(REAIS.map(([k]) => [k, br(p[k])])) }), [vai, setVai] = useState(false)
  const muda = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setVai(true)
    const r = await gravar(p.id ? "PATCH" : "POST", "/api/admin/products", { ...f, id: p.id, customers: Number(f.customers) || 0, churn: Number(String(f.churn).replace(",", ".")) || 0, ...Object.fromEntries(REAIS.map(([k]) => [k, centavos(f[k])])) }, "Produto salvo.")
    setVai(false); if (r) onSalvou()
  }
  return <Janela titulo={p.id ? "Editar produto" : "Novo produto"} onClose={onClose}><form onSubmit={salvar} className="space-y-4">
    <label className="block"><Rotulo>Nome</Rotulo><input autoFocus required maxLength={120} className={campo} value={f.name} onChange={muda("name")} /></label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block"><Rotulo>Categoria</Rotulo><input className={campo} value={f.category} onChange={muda("category")} /></label><label className="block"><Rotulo>Endereço</Rotulo><input className={campo} placeholder="produto.com.br" value={f.domain} onChange={muda("domain")} /></label>
      <label className="block"><Rotulo>Situação</Rotulo><select className={campo} value={f.status} onChange={muda("status")}>{[...new Set(["ativo", "pausado", "em construção", f.status])].map((s) => <option key={s}>{s}</option>)}</select></label><label className="block"><Rotulo>Clientes</Rotulo><input inputMode="numeric" className={campo} value={f.customers} onChange={muda("customers")} /></label>
      {REAIS.map(([k, n]) => <label key={k} className="block"><Rotulo nota="R$">{n}</Rotulo><input inputMode="decimal" placeholder="0,00" className={campo} value={f[k]} onChange={muda(k)} /></label>)}
      <label className="block"><Rotulo nota="%">Cancelamento</Rotulo><input inputMode="decimal" className={campo} value={f.churn} onChange={muda("churn")} /></label>
    </div>
    <div className="flex justify-end"><button disabled={vai} className={botao}>{vai && <Girando />} Salvar</button></div>
  </form></Janela>
}
