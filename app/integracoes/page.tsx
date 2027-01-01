"use client"

import { useCallback, useEffect, useState } from "react"
import { Copy, KeyRound, Loader2, Plus, Trash2, Webhook } from "lucide-react"
import { toast } from "sonner"
import { AppShell } from "@/components/crm/app-shell"
import { Ligacoes } from "@/components/crm/ligacoes"
import { Chave } from "@/components/crm/chave"
import { botao, botaoLeve, campo } from "@/components/crm/janela"
import { Icone, Linha, Selo, Tile, Vazio } from "@/components/ui/bento"
import { EVENTOS } from "@/lib/integracoes/catalogo"
import { authFetch } from "@/contexts/auth-context"

const acao = "grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"

type Key = { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null }
type Wh = { id: string; url: string; events: string[]; secret: string; active: boolean; last_status: number | null }

const CONNECTORS = [
  { name: "Zapier", desc: "No Zap, escolha Webhooks by Zapier, Catch Hook, e copie o endereço." },
  { name: "n8n", desc: "Use o nó Webhook com o método POST e copie o endereço de produção." },
  { name: "Make", desc: "Crie um cenário com Webhooks, Custom webhook, e copie o endereço." },
]

export default function IntegracoesPage() {
  const show = (t: string, ok = true) => { if (ok) toast.success(t); else toast.error(t) }

  const [keys, setKeys] = useState<Key[]>([])
  const [keyLimit, setKeyLimit] = useState(0)
  const [newKey, setNewKey] = useState<string | null>(null)
  const [genKey, setGenKey] = useState(false)

  const [webhooks, setWebhooks] = useState<Wh[]>([])
  const [whLimit, setWhLimit] = useState(0)
  const [whUrl, setWhUrl] = useState("")
  const [addingWh, setAddingWh] = useState(false)

  const load = useCallback(async () => {
    try {
      const [k, w] = await Promise.all([
        authFetch("/api/integrations/keys").then((r) => r.json()),
        authFetch("/api/integrations/webhooks").then((r) => r.json()),
      ])
      setKeys(k.keys || []); setKeyLimit(k.limit ?? 0)
      setWebhooks(w.webhooks || []); setWhLimit(w.limit ?? 0)
    } catch { /* ignore */ }
  }, [])
  useEffect(() => { load() }, [load])

  async function generateKey() {
    setGenKey(true); setNewKey(null)
    try {
      const res = await authFetch("/api/integrations/keys", { method: "POST", body: JSON.stringify({ name: "Chave de API" }) })
      const d = await res.json()
      if (!res.ok) return show(d.error || "Falha ao gerar chave.", false)
      setNewKey(d.plain)
      await load()
      show("Chave criada. Copie agora: ela não aparece de novo.")
    } finally { setGenKey(false) }
  }
  async function revokeKey(id: string) {
    if (!confirm("Revogar esta chave? Integrações que a usam vão parar de funcionar.")) return
    await authFetch(`/api/integrations/keys?id=${id}`, { method: "DELETE" })
    await load(); show("Chave revogada.")
  }
  async function addWebhook() {
    if (!whUrl.trim()) return
    setAddingWh(true)
    try {
      const res = await authFetch("/api/integrations/webhooks", { method: "POST", body: JSON.stringify({ url: whUrl.trim() }) })
      const d = await res.json()
      if (!res.ok) return show(d.error || "Falha ao adicionar webhook.", false)
      setWhUrl(""); await load(); show("Webhook adicionado.")
    } finally { setAddingWh(false) }
  }
  async function testar(w: Wh) {
    const r = await authFetch("/api/integrations/webhooks", { method: "PATCH", body: JSON.stringify({ id: w.id, testar: true }) })
    const d = await r.json().catch(() => ({})); await load()
    const ok = d.status >= 200 && d.status < 300
    show(ok ? "Chegou! O endereço respondeu." : d.status ? `O endereço respondeu com erro ${d.status}.` : "O endereço não respondeu.", ok)
  }
  async function toggleWebhook(w: Wh) {
    await authFetch("/api/integrations/webhooks", { method: "PATCH", body: JSON.stringify({ id: w.id, active: !w.active }) })
    await load()
  }
  async function deleteWebhook(id: string) {
    if (!confirm("Remover este endereço? Ele para de receber os avisos.")) return
    await authFetch(`/api/integrations/webhooks?id=${id}`, { method: "DELETE" })
    await load(); show("Webhook removido.")
  }

  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => show("Copiado."))
  const limitLabel = (used: number, limit: number) => (limit === -1 ? `${used}, sem limite` : `${used} de ${limit}`)
  const keyBlocked = keyLimit === 0
  const whBlocked = whLimit === 0

  return (
    <AppShell title="Integrações" subtitle="Ligue o ZapFunnel ao que a sua equipe já usa">
      <Ligacoes chaves={{ n: keys.length, limite: keyLimit }} enderecos={{ n: webhooks.length, limite: whLimit, ligados: webhooks.filter((w) => w.active).length }} />
      <h2 className="mt-8 text-[13px] font-semibold">Para quem programa</h2><p className="mb-2.5 mt-0.5 text-[12px] text-muted-foreground">Leia seus dados por chave de API e receba cada evento no seu endereço</p>
      <div className="grid gap-3 lg:grid-cols-2">
        <Tile titulo="Chaves de API" dica="Com uma chave, outro sistema lê seus leads, contatos e conversas. Ela aparece inteira só na hora de criar." acao={<Selo>{limitLabel(keys.length, keyLimit)}</Selo>}>
          {newKey && <div className="mb-4 rounded-2xl bg-primary/10 p-4"><p className="text-[13px] font-medium text-primary">Copie agora: ela não aparece de novo.</p><div className="mt-2 flex items-center gap-2"><code className="min-w-0 flex-1 truncate font-mono text-[12px]">{newKey}</code><button onClick={() => copy(newKey)} className={botaoLeve}><Copy className="size-4" /> Copiar</button></div></div>}
          {!keys.length ? <Vazio icone={KeyRound} titulo="Nenhuma chave criada" /> : <div className="-mx-2">{keys.map((k) => <Linha key={k.id} inicio={<Icone de={KeyRound} />} titulo={<span className="font-mono">{k.prefix}...</span>} nota={k.last_used_at ? `usada em ${new Date(k.last_used_at).toLocaleDateString("pt-BR")}` : "nunca usada"} fim={<button onClick={() => revokeKey(k.id)} aria-label={`Revogar a chave ${k.prefix}`} className={acao}><Trash2 className="size-4" /></button>} />)}</div>}
          <button onClick={generateKey} disabled={genKey || keyBlocked || (keyLimit !== -1 && keys.length >= keyLimit)} className={`${botao} mt-4 self-start`}>{genKey ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}{keyBlocked ? "Não incluído no seu plano" : "Gerar chave"}</button>
          <p className="mt-5 rounded-2xl bg-muted/50 px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">Mande a chave no cabeçalho <code className="font-mono text-foreground">x-api-key</code>. Endereços: <code className="font-mono text-foreground">GET /api/v1/crm/leads</code>, <code className="font-mono text-foreground">contacts</code> e <code className="font-mono text-foreground">conversations</code>.</p>
        </Tile>

        <div id="webhooks" className="grid"><Tile titulo="Webhooks" dica="A cada evento, o ZapFunnel envia os dados para o endereço indicado, com assinatura para você conferir a origem." acao={<Selo>{limitLabel(webhooks.length, whLimit)}</Selo>}>
          {!webhooks.length ? <Vazio icone={Webhook} titulo="Nenhum endereço">A cada evento, o ZapFunnel avisa o endereço que você indicar.</Vazio> : <ul className="space-y-2">{webhooks.map((w) => (
            <li key={w.id} className="rounded-2xl bg-muted/50 p-3.5">
              <div className="flex items-center gap-2"><Chave ligada={w.active} onChange={() => toggleWebhook(w)} rotulo={`Ligar ${w.url}`} /><span className="min-w-0 flex-1 truncate font-mono text-[12px]">{w.url}</span><button onClick={() => testar(w)} className="rounded-full border border-border px-3 py-1 text-[12px] font-medium hover:bg-muted">Testar</button><button onClick={() => deleteWebhook(w.id)} aria-label="Remover o endereço" className={acao}><Trash2 className="size-4" /></button></div>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">{w.events.map((e) => <Selo key={e}>{EVENTOS[e] || e}</Selo>)}</div>
              <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]"><span className={w.last_status === null ? "text-muted-foreground" : w.last_status >= 200 && w.last_status < 300 ? "text-verde" : "text-destructive"}>{w.last_status === null ? "ainda não usado" : w.last_status ? `última resposta: ${w.last_status}` : "o endereço não respondeu"}</span><button onClick={() => copy(w.secret)} className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"><Copy className="size-3" /> Copiar segredo</button></div>
            </li>))}</ul>}
          {!whBlocked && (whLimit === -1 || webhooks.length < whLimit) ? <form onSubmit={(e) => { e.preventDefault(); addWebhook() }} className="mt-4 flex flex-col gap-2 sm:flex-row"><input type="url" required aria-label="Endereço do webhook" value={whUrl} onChange={(e) => setWhUrl(e.target.value)} placeholder="https://seu-sistema.com/webhook" className={campo} /><button disabled={addingWh || !whUrl.trim()} className={botao}>{addingWh ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Adicionar</button></form> : <p className="mt-4 text-[13px] text-muted-foreground">{whBlocked ? "Webhooks não estão incluídos no seu plano." : "Seu plano chegou ao limite de webhooks."}</p>}
          <p className="mt-5 rounded-2xl bg-muted/50 px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">O cabeçalho <code className="font-mono text-foreground">X-ZapFunnel-Signature</code> traz a assinatura HMAC SHA-256 do corpo, feita com o segredo.</p>
        </Tile></div>

        <Tile titulo="Ligar a outras ferramentas" nota="Copie o endereço gerado na outra ferramenta e adicione em Webhooks" className="lg:col-span-2"><div className="grid gap-x-8 sm:grid-cols-3">{CONNECTORS.map((i) => <div key={i.name} className="border-t border-border py-3"><p className="text-[13px] font-semibold">{i.name}</p><p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{i.desc}</p></div>)}</div></Tile>
      </div>
    </AppShell>
  )
}
