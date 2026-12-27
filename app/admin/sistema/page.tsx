"use client"

import { useEffect, useRef, useState } from "react"
import { Copy, Database, Download, KeyRound, Plus, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { AdminShell } from "@/components/admin/admin-shell"
import { acaoLinha, Confirmar, Espera, gravar, useDados } from "@/components/admin/dados"
import { botao, botaoLeve, campo, Janela, Rotulo } from "@/components/crm/janela"
import { Girando, Icone, Linha, Selo, Tabela, Tile, Vazio } from "@/components/ui/bento"
import { authFetch } from "@/contexts/auth-context"
import { baixar } from "@/lib/formato"

const LIMITES = [["wa_numbers", "Números de WhatsApp"], ["contacts", "Contatos"], ["automations", "Automações"], ["campaigns", "Campanhas"], ["ai_replies", "Respostas com IA"]]
const quandoFoi = (v: string) => new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })

export default function SistemaPage() {
  const ch = useDados("/api/admin/keys"), bk = useDados("/api/admin/backup?action=list"), [planos, setPlanos] = useState<any[]>([]), [nome, setNome] = useState<string | null>(null), [segredo, setSegredo] = useState(""), [revogar, setRevogar] = useState<any>(null), [volta, setVolta] = useState<File | null>(null), [vai, setVai] = useState(false), arq = useRef<HTMLInputElement>(null)
  useEffect(() => { fetch("/api/plans").then((r) => r.json()).then((d) => setPlanos(d.plans || [])).catch(() => {}) }, [])
  async function criar(e: React.FormEvent) { e.preventDefault(); const r = await gravar("POST", "/api/admin/keys", { name: nome!.trim(), scopes: ["read"] }); if (r) { setNome(null); setSegredo(r.secret); ch.ler() } }
  async function exportar() {
    setVai(true)
    const r = await authFetch("/api/admin/backup?action=export").catch(() => null)
    if (r?.ok) { baixar(`zapfunnel-copia-${new Date().toISOString().slice(0, 10)}.json`, await r.blob()); bk.ler() } else toast.error((await r?.json().catch(() => null))?.error || "Não foi possível gerar a cópia.")
    setVai(false)
  }
  async function restaurar(f: File) {
    setVai(true)
    const r = await authFetch("/api/admin/backup", { method: "POST", body: await f.text() }).catch(() => null), d = await r?.json().catch(() => null)
    setVai(false); bk.ler()
    if (!r?.ok) toast.error(d?.error || "O arquivo não pôde ser restaurado."); else if (d.falhas?.length) toast.error(`Restaurou ${d.restored} registros, com falha em: ${d.falhas.join("; ")}`, { duration: 15000 }); else toast.success(`${d.restored} registros restaurados.`)
  }
  return (
    <AdminShell title="API e backup" subtitle="Chaves de acesso, cópia dos dados e limites dos planos">
      <div className="grid gap-3 lg:grid-cols-2">
        <Tile titulo="Chaves de leitura" acao={<button onClick={() => setNome("")} className={botao}><Plus className="size-4" /> Nova chave</button>}>
          {segredo && <div className="mb-4 rounded-2xl bg-primary/10 p-4"><p className="text-[13px] font-medium text-primary">Copie agora: ela não aparece de novo.</p><div className="mt-2 flex items-center gap-2"><code className="min-w-0 flex-1 truncate font-mono text-[12px]">{segredo}</code><button onClick={() => navigator.clipboard.writeText(segredo).then(() => toast.success("Copiada."))} className={botaoLeve}><Copy className="size-4" /> Copiar</button></div></div>}
          {!ch.d ? <Espera erro={ch.erro} onTentar={ch.ler} /> : !ch.d.keys.length ? <Vazio icone={KeyRound} titulo="Nenhuma chave criada" /> : <div className="-mx-2">{ch.d.keys.map((k: any) => <Linha key={k.id} inicio={<Icone de={KeyRound} />} titulo={k.name} nota={`${k.key_prefix}, ${k.last_used_at ? `usada em ${quandoFoi(k.last_used_at)}` : "nunca usada"}`} fim={k.revoked ? <Selo tom="vermelho">revogada</Selo> : <span className="flex items-center gap-1"><Selo tom="verde">ativa</Selo><button onClick={() => setRevogar(k)} aria-label={`Revogar ${k.name}`} className={`${acaoLinha} hover:text-destructive`}><Trash2 className="size-4" /></button></span>} />)}</div>}
          <p className="mt-4 rounded-2xl bg-muted/50 px-4 py-3 text-[12px] text-muted-foreground">Endereços: <code className="font-mono text-foreground">GET /api/v1/products</code>, <code className="font-mono text-foreground">metrics</code>, <code className="font-mono text-foreground">finance</code> e <code className="font-mono text-foreground">promotions</code>, com o cabeçalho <code className="font-mono text-foreground">x-api-key</code>.</p>
        </Tile>
        <Tile titulo="Cópia dos dados">
          <p className="text-[13px] text-muted-foreground">O arquivo leva contas, contatos, conversas e finanças de todos. Guarde em lugar seguro.</p>
          <div className="mt-4 flex flex-wrap gap-2"><button onClick={exportar} disabled={vai} className={botao}>{vai ? <Girando /> : <Download className="size-4" />} Baixar cópia</button><button onClick={() => arq.current?.click()} disabled={vai} className={botaoLeve}><Upload className="size-4" /> Restaurar</button><input ref={arq} type="file" accept="application/json" hidden onChange={(e) => { setVolta(e.target.files?.[0] || null); e.target.value = "" }} /></div>
          <div className="mt-4 border-t border-border pt-2">{!bk.d ? null : !bk.d.backups.length ? <Vazio icone={Database} titulo="Nenhuma cópia ainda" /> : <div className="-mx-2">{bk.d.backups.slice(0, 8).map((b: any) => <Linha key={b.id} inicio={<Icone de={Database} />} titulo={({ manual: "Cópia baixada", import: "Restauração" } as any)[b.kind] || b.kind} nota={b.note === "export manual" ? `${b.tables_count} tabelas` : b.note} fim={<span className="font-mono text-[11px] text-muted-foreground">{quandoFoi(b.created_at)}</span>} />)}</div>}</div>
        </Tile>
        <Tile titulo="O que cada plano libera" className="lg:col-span-2"><Tabela colunas={["Recurso", ...planos.map((p) => p.name)]}>{LIMITES.map(([k, n]) => <tr key={k}><td className="font-medium">{n}</td>{planos.map((p) => { const v = p.limits?.[k]; return <td key={p.slug} className="font-mono">{v === true ? <span className="text-primary">sim</span> : v === false || v == null || v === 0 ? <span className="text-muted-foreground">não</span> : v === -1 ? "sem limite" : Number(v).toLocaleString("pt-BR")}</td> })}</tr>)}</Tabela></Tile>
      </div>
      {nome !== null && <Janela titulo="Nova chave" onClose={() => setNome(null)}><form onSubmit={criar} className="space-y-4"><label className="block"><Rotulo nota="onde ela será usada">Nome</Rotulo><input autoFocus required maxLength={60} className={campo} value={nome} onChange={(e) => setNome(e.target.value)} /></label><div className="flex justify-end"><button className={botao}>Criar chave</button></div></form></Janela>}
      {revogar && <Confirmar titulo={`Revogar ${revogar.name}?`} acao="Revogar" onClose={() => setRevogar(null)} onSim={async () => { if (await gravar("DELETE", `/api/admin/keys?id=${revogar.id}`, undefined, "Chave revogada.")) ch.ler() }}>Quem usa esta chave perde o acesso na hora.</Confirmar>}
      {volta && <Confirmar titulo="Restaurar esta cópia?" acao="Restaurar" onClose={() => setVolta(null)} onSim={() => restaurar(volta)}>Os registros de {volta.name} substituem os atuais que tiverem o mesmo código. O que foi criado depois da cópia continua.</Confirmar>}
    </AdminShell>
  )
}
