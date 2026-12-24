"use client"

import { Suspense, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Ban, Plus, Search, ShieldCheck, Trash2 } from "lucide-react"
import { AdminShell } from "@/components/admin/admin-shell"
import { acaoLinha, Confirmar, Espera, gravar, useDados } from "@/components/admin/dados"
import { Foto } from "@/components/crm/foto"
import { botao, campo, Janela, Rotulo } from "@/components/crm/janela"
import { Contar, Girando, Grade, Numero, Pills, Selo, Tabela, Tile, type Tom } from "@/components/ui/bento"
import { numero } from "@/lib/formato"
import { cn } from "@/lib/utils"

const PLANOS = [["inicial", "Inicial"], ["starter", "Starter"], ["pro", "Pro"], ["enterprise", "Enterprise"]]
function situacao(u: any): [string, Tom] {
  const s = u.subscription?.status
  if (u.blocked) return ["bloqueada", "vermelho"]
  if (s === "active") return ["ativa", "verde"]
  if (s === "trialing") return ["em teste", "lilas"]
  if (s === "past_due" || s === "unpaid") return ["atrasada", "ambar"]
  if (s === "canceled") return ["cancelada", "neutro"]
  return u.trial_ends_at > new Date().toISOString() ? ["em teste", "lilas"] : ["sem assinatura", "neutro"]
}

export default function UsuariosPage() {
  return <AdminShell title="Usuários" subtitle="Contas, planos e bloqueios"><Suspense fallback={null}><Usuarios /></Suspense></AdminShell>
}
function Usuarios() {
  const { d, erro, ler } = useDados("/api/admin/users"), pedida = useSearchParams().get("q")
  const [q, setQ] = useState(pedida || ""), [filtro, setFiltro] = useState<"todas" | "assinantes" | "teste" | "bloqueadas">("todas"), [nova, setNova] = useState(false), [sai, setSai] = useState<any>(null)
  // quem chega pela busca já com esta tela aberta
  const [vista, setVista] = useState(pedida); if (pedida !== vista) { setVista(pedida); setQ(pedida || "") }
  if (!d) return <Espera erro={erro} onTentar={ler} />
  const todas: any[] = d.users || [], tipo = (u: any) => (u.blocked ? "bloqueadas" : ["active", "past_due"].includes(u.subscription?.status) && u.subscription?.plan_slug !== "inicial" ? "assinantes" : situacao(u)[0] === "em teste" ? "teste" : ""), quantas = (t: string) => todas.filter((u) => tipo(u) === t).length, s = q.trim().toLowerCase()
  const lista = todas.filter((u) => (filtro === "todas" || tipo(u) === filtro) && (!s || `${u.email} ${u.full_name}`.toLowerCase().includes(s)))
  return (
    <div className="space-y-3">
      <Grade><Numero rotulo="Contas" valor={<Contar valor={todas.length} />} nota="no total" /><Numero rotulo="Assinantes" valor={<Contar valor={quantas("assinantes")} />} nota="com plano ativo" tom="verde" /><Numero rotulo="Em teste" valor={<Contar valor={quantas("teste")} />} nota="período grátis" /><Numero rotulo="Bloqueadas" valor={<Contar valor={quantas("bloqueadas")} />} nota="não conseguem entrar" /></Grade>
      <Tile titulo={`${numero(lista.length)} ${lista.length === 1 ? "conta" : "contas"}`} acao={<div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
        <Pills rotulo="Filtrar contas" valor={filtro} onChange={setFiltro} opcoes={[{ id: "todas", nome: "Todas" }, { id: "assinantes", nome: "Assinantes" }, { id: "teste", nome: "Em teste" }, { id: "bloqueadas", nome: "Bloqueadas" }] as const} />
        <label className="relative min-w-40 flex-1 lg:w-56"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar conta" placeholder="Nome ou e-mail" className={cn(campo, "rounded-full pl-10")} /></label>
        <button onClick={() => setNova(true)} className={botao}><Plus className="size-4" /> Nova conta</button></div>}>
        <Tabela colunas={["Conta", "Plano", "Situação", "Criada em", null]} vazio="Nenhuma conta com esse filtro.">
          {lista.map((u) => { const [nome, tom] = situacao(u); return (
            <tr key={u.id}>
              <td><span className="flex items-center gap-3"><Foto nome={u.full_name || u.email} url={u.avatar_url} tamanho={34} /><span className="min-w-0"><span className="block max-w-60 truncate font-medium">{u.full_name || u.email}</span>{u.full_name && <span className="block max-w-60 truncate text-[11px] text-muted-foreground">{u.email}</span>}</span></span></td>
              <td><select aria-label={`Plano de ${u.email}`} value={u.subscription?.plan_slug || u.plan_slug || "inicial"} onChange={async (e) => { if (await gravar("PATCH", "/api/admin/users", { id: u.id, plan_slug: e.target.value }, "Plano mudado.")) ler() }} className="h-8 rounded-full border border-input bg-background px-3 text-[12px] outline-none focus:border-primary">{PLANOS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
              <td><Selo tom={tom}>{nome}</Selo></td>
              <td className="font-mono text-[12px] text-muted-foreground">{new Date(u.created_at).toLocaleDateString("pt-BR")}</td>
              <td><span className="flex justify-end gap-1"><button onClick={async () => { if (await gravar("PATCH", "/api/admin/users", { id: u.id, blocked: !u.blocked }, u.blocked ? "Conta liberada." : "Conta bloqueada.")) ler() }} aria-label={`${u.blocked ? "Liberar" : "Bloquear"} ${u.email}`} title={u.blocked ? "Liberar" : "Bloquear"} className={acaoLinha}>{u.blocked ? <ShieldCheck className="size-4" /> : <Ban className="size-4" />}</button><button onClick={() => setSai(u)} aria-label={`Apagar ${u.email}`} title="Apagar" className={cn(acaoLinha, "hover:text-destructive")}><Trash2 className="size-4" /></button></span></td>
            </tr>
          ) })}
        </Tabela>
      </Tile>
      {nova && <Nova onClose={() => setNova(false)} onSalvou={() => { setNova(false); ler() }} />}
      {sai && <Confirmar titulo="Apagar esta conta?" acao="Apagar tudo" onClose={() => setSai(null)} onSim={async () => { if (await gravar("DELETE", `/api/admin/users?id=${sai.id}`, undefined, "Conta apagada.")) ler() }}><p><b className="text-foreground">{sai.email}</b> perde contatos, conversas, funil e números conectados. Não dá para desfazer.</p></Confirmar>}
    </div>
  )
}
function Nova({ onClose, onSalvou }: { onClose: () => void; onSalvou: () => void }) {
  const [f, setF] = useState({ full_name: "", email: "", password: "" }), [vai, setVai] = useState(false)
  return <Janela titulo="Nova conta" onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); setVai(true); const r = await gravar("POST", "/api/admin/users", f, "Conta criada."); setVai(false); if (r) onSalvou() }} className="space-y-4">
    <label className="block"><Rotulo>Nome</Rotulo><input autoFocus maxLength={120} className={campo} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
    <label className="block"><Rotulo>E-mail</Rotulo><input type="email" required autoComplete="off" className={campo} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
    <label className="block"><Rotulo nota="8 letras ou mais; a pessoa pode trocar depois">Senha</Rotulo><input type="password" required minLength={8} autoComplete="new-password" className={campo} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
    <div className="flex justify-end"><button disabled={vai} className={botao}>{vai && <Girando />} Criar conta</button></div>
  </form></Janela>
}
