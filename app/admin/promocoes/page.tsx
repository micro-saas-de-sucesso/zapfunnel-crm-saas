"use client"

import { useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { AdminShell } from "@/components/admin/admin-shell"
import { acaoLinha, Confirmar, Espera, gravar, useDados } from "@/components/admin/dados"
import { Chave } from "@/components/crm/chave"
import { botao, campo, Janela, Rotulo } from "@/components/crm/janela"
import { Contar, Girando, Grade, Numero, Pills, Selo, Tabela, Tile } from "@/components/ui/bento"
import { centavos, reais } from "@/lib/formato"

const venceu = (p: any) => !!p.ends_at && new Date(p.ends_at) < new Date()

export default function PromocoesPage() {
  const { d, erro, ler } = useDados("/api/admin/promotions"), [nova, setNova] = useState(false), [sai, setSai] = useState<any>(null), ps: any[] = d?.promotions || []
  return (
    <AdminShell title="Promoções" subtitle="Cupons de desconto, criados também na Stripe">
      {!d ? <Espera erro={erro} onTentar={ler} /> : (
        <Grade>
          <Numero rotulo="Promoções" valor={<Contar valor={ps.length} />} nota="criadas" /><Numero rotulo="Ativas" valor={<Contar valor={ps.filter((p) => p.active && !venceu(p)).length} />} nota="valendo agora" tom="verde" /><Numero rotulo="Vencidas" valor={<Contar valor={ps.filter(venceu).length} />} nota="passaram do prazo" /><Numero rotulo="Sem cupom na Stripe" valor={<Contar valor={ps.filter((p) => !p.stripe_coupon_id).length} />} nota="não dão desconto na cobrança" />
          <Tile titulo="Cupons" className="sm:col-span-2 lg:col-span-4" acao={<button onClick={() => setNova(true)} className={botao}><Plus className="size-4" /> Nova promoção</button>}>
            <Tabela colunas={["Código", "Nome", "Desconto", "Stripe", "Vale até", "Ligada", null]} vazio="Nenhuma promoção criada.">
              {ps.map((p) => <tr key={p.id}><td className="font-mono font-semibold">{p.code}</td><td>{p.name}</td><td className="font-mono">{p.kind === "percent" ? `${p.amount}%` : reais(p.amount)}</td><td>{p.stripe_coupon_id ? <Selo tom="lilas">criado</Selo> : <Selo tom="ambar">não criado</Selo>}</td><td className="font-mono text-[12px] text-muted-foreground">{p.ends_at ? new Date(p.ends_at).toLocaleDateString("pt-BR", { timeZone: "UTC" }) : "sem prazo"}{venceu(p) && <Selo tom="ambar" className="ml-2">venceu</Selo>}</td><td><Chave ligada={!!p.active} rotulo={`Ligar ${p.code}`} onChange={async (active) => { if (await gravar("PATCH", "/api/admin/promotions", { id: p.id, active })) ler() }} /></td><td><button onClick={() => setSai(p)} aria-label={`Apagar ${p.code}`} className={`${acaoLinha} ml-auto hover:text-destructive`}><Trash2 className="size-4" /></button></td></tr>)}
            </Tabela>
          </Tile>
        </Grade>
      )}
      {nova && <Nova onClose={() => setNova(false)} onSalvou={() => { setNova(false); ler() }} />}
      {sai && <Confirmar titulo={`Apagar ${sai.code}?`} acao="Apagar" onClose={() => setSai(null)} onSim={async () => { if (await gravar("DELETE", `/api/admin/promotions?id=${sai.id}`, undefined, "Promoção apagada.")) ler() }}>Ela sai daqui. O cupom na Stripe continua existindo e precisa ser apagado lá.</Confirmar>}
    </AdminShell>
  )
}
function Nova({ onClose, onSalvou }: { onClose: () => void; onSalvou: () => void }) {
  const [f, setF] = useState({ code: "", name: "", kind: "percent", amount: "10", ends_at: "" }), [vai, setVai] = useState(false), valor = f.kind === "percent" ? Math.round(Number(f.amount.replace(",", "."))) : centavos(f.amount), certo = valor > 0 && (f.kind === "fixed" || valor <= 100)
  return <Janela titulo="Nova promoção" onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); setVai(true); const r = await gravar("POST", "/api/admin/promotions", { ...f, amount: valor, ends_at: f.ends_at || null }, "Promoção criada."); setVai(false); if (r) onSalvou() }} className="space-y-4">
    <label className="block"><Rotulo>Código</Rotulo><input autoFocus required maxLength={30} pattern="[A-Z0-9_\-]+" title="Letras, números, traço e sublinhado" className={`${campo} font-mono`} placeholder="BEMVINDO20" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></label>
    <label className="block"><Rotulo nota="só você vê">Nome</Rotulo><input className={campo} maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
    <div><Rotulo>Desconto</Rotulo><div className="flex items-center gap-3"><Pills rotulo="Tipo de desconto" valor={f.kind} onChange={(kind) => setF({ ...f, kind })} opcoes={[{ id: "percent", nome: "Em %" }, { id: "fixed", nome: "Em reais" }]} /><input aria-label="Valor do desconto" required inputMode="decimal" className={campo} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></div></div>
    <label className="block"><Rotulo nota="opcional">Vale até</Rotulo><input type="date" className={campo} value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></label>
    <p className="rounded-2xl bg-amber-400/10 px-4 py-3 text-[13px] text-amber-200">Ao criar, um cupom de verdade é criado na sua conta da Stripe.</p>
    <div className="flex justify-end"><button disabled={vai || !certo} className={botao}>{vai && <Girando />} Criar</button></div>
  </form></Janela>
}
