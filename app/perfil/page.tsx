"use client"

import { useEffect, useRef, useState } from "react"
import { AtSign, Building2, CalendarDays, Camera, Check, Circle, KeyRound, LogIn } from "lucide-react"
import { AppShell } from "@/components/crm/app-shell"
import { Foto } from "@/components/crm/foto"
import { botao, campo, Rotulo } from "@/components/crm/janela"
import { Girando, Icone, Numero, Risco, Linha, Selo, Tile } from "@/components/ui/bento"
import { Faixa, FaixaVazia } from "@/components/crm/topo"
import { mudarPerfil } from "@/hooks/use-perfil"
import { numero } from "@/lib/formato"
import { authFetch, useAuth } from "@/contexts/auth-context"
import { usePlan } from "@/hooks/use-plan"
import { toast } from "sonner"

type Settings = {
  bio?: string
  role?: string
  website?: string
  linkedin?: string
  instagram?: string
}

export default function PerfilPage() {
  const { planName } = usePlan(), { sub, user } = useAuth()
  const [profile, setProfile] = useState<any>(null)
  const [dash, setDash] = useState<any>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState<string>("")
  const [form, setForm] = useState({ full_name: "", phone: "", company: "" })
  const [settings, setSettings] = useState<Settings>({})
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    authFetch("/api/profile").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d) return
      setProfile(d.profile)
      setForm({ full_name: d.profile?.full_name || "", phone: d.profile?.phone || "", company: d.profile?.company || "" })
      setAvatarUrl(d.profile?.avatar_url || "")
      setSettings({ ...(d.profile?.settings || {}) })
    }).catch(() => {})
    authFetch("/api/dashboard?dias=365").then((r) => (r.ok ? r.json() : null)).then(setDash).catch(() => {})
  }, [])

  async function save() {
    setSaving(true)
    const r = await authFetch("/api/profile", { method: "PATCH", body: JSON.stringify({ ...form, settings }) })
    setSaving(false)
    if (r.ok) { const d = await r.json(); setProfile(d.profile); mudarPerfil({ full_name: d.profile?.full_name || "" }); toast.success("Perfil salvo.") } else toast.error((await r.json().catch(() => ({}))).error || "Não foi possível salvar.")
  }

  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ""
    if (file.size > 4 * 1024 * 1024) { toast.error("A foto passa de 4 MB."); return }
    setUploading(true)
    const fd = new FormData()
    fd.append("file", file)
    const r = await authFetch("/api/profile/avatar", { method: "POST", body: fd })
    setUploading(false)
    if (r.ok) { const d = await r.json(); setAvatarUrl(d.avatar_url); mudarPerfil({ avatar_url: d.avatar_url }); toast.success("Foto trocada.") } else toast.error((await r.json().catch(() => ({}))).error || "Não foi possível enviar a foto.")
  }

  const S = (k: keyof Settings, v: any) => setSettings((s) => ({ ...s, [k]: v }))

  // o que ainda falta, com o que cada item muda para a pessoa
  const falta: [string, boolean][] = [["Foto", !!avatarUrl], ["Nome", !!form.full_name.trim()], ["Telefone", !!form.phone.trim()], ["Empresa", !!form.company.trim()], ["Cargo", !!settings.role?.trim()], ["Sobre você", !!settings.bio?.trim()]]
  const feito = falta.filter(([, ok]) => ok).length, mudou = !!profile && (JSON.stringify(form) !== JSON.stringify({ full_name: profile.full_name || "", phone: profile.phone || "", company: profile.company || "" }) || (["bio", "role", "website", "linkedin", "instagram"] as const).some((k) => (settings[k] || "") !== (profile.settings?.[k] || "")))
  const entra = (user?.app_metadata?.providers as string[] | undefined) || [], data = (s?: string) => (s ? new Date(s).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" }) : "")
  return (
    <AppShell title="Perfil" subtitle="Como você aparece no ZapFunnel">
      <div className="space-y-3">
      {!dash || !profile ? <FaixaVazia /> : <Faixa>
        <Numero rotulo="Perfil completo" valor={`${Math.round((feito / falta.length) * 100)}%`} nota={feito < falta.length ? `falta ${falta.find(([, ok]) => !ok)![0].toLowerCase()}` : "nada faltando"} dica="Foto, nome, telefone, empresa, cargo e texto sobre você." />
        <Numero rotulo="Negócios ganhos" valor={numero(dash.won ?? 0)} nota="nos últimos 12 meses" href="/relatorios?aba=vendas" dica="Leads que foram para Ganho nos últimos 12 meses." />
        <Numero rotulo="Conversão" valor={dash.conversion == null ? <Risco /> : `${dash.conversion}%`} nota="dos negócios encerrados" dica="Dos leads encerrados nos últimos 12 meses, quantos foram ganhos." />
        <Numero rotulo="Contatos" valor={numero(dash.contacts ?? 0)} nota="na sua base" href="/contatos" dica="Todos os contatos da conta, sem contar os grupos." />
      </Faixa>}
      <div className="grid gap-3 lg:grid-cols-[320px_1fr]">
        <Tile className="items-center text-center">
          <div className="relative mt-2"><Foto nome={form.full_name || profile?.email} url={avatarUrl} tamanho={112} />
            <button onClick={() => fileRef.current?.click()} disabled={uploading} aria-label="Trocar a foto" className="absolute -bottom-1 -right-1 grid size-10 place-items-center rounded-full border-4 border-card bg-primary text-primary-foreground disabled:opacity-60">{uploading ? <Girando /> : <Camera className="size-4" />}</button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onPickAvatar} /></div>
          <p className="mt-4 max-w-full truncate text-xl font-semibold tracking-tight">{form.full_name || profile?.email?.split("@")[0] || "Seu perfil"}</p>
          <p className="max-w-full truncate text-[13px] text-muted-foreground">{profile?.email}</p><Selo tom="verde" className="mt-3">{sub?.trial_active ? "Teste Pro" : `Plano ${planName}`}</Selo>
          <div className="mt-6 w-full text-left"><p className="flex justify-between text-[12.5px]"><span>Perfil completo</span><span className="font-mono">{Math.round((feito / falta.length) * 100)}%</span></p><span className="mt-2 block h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary transition-[width]" style={{ width: `${(feito / falta.length) * 100}%` }} /></span>
            {feito < falta.length && <ul className="mt-3 grid grid-cols-2 gap-1.5 text-[12px]">{falta.map(([n, ok]) => <li key={n} className={ok ? "flex items-center gap-1.5 text-muted-foreground" : "flex items-center gap-1.5"}>{ok ? <Check className="size-3.5 text-primary" /> : <Circle className="size-3.5 text-muted-foreground" />}{n}</li>)}</ul>}</div>
        </Tile>
        <div className="grid content-start gap-3">
        <Tile titulo="Seus dados">
          <form onSubmit={(e) => { e.preventDefault(); save() }} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><Rotulo>Nome completo</Rotulo><input className={campo} maxLength={120} autoComplete="name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></label>
              <label className="block"><Rotulo nota="não muda aqui">E-mail</Rotulo><input className={`${campo} opacity-60`} readOnly value={profile?.email || ""} /></label>
              <label className="block"><Rotulo>Telefone</Rotulo><input className={campo} inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
              <label className="block"><Rotulo>Empresa</Rotulo><input className={campo} maxLength={120} autoComplete="organization" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label>
              <label className="block"><Rotulo>Cargo</Rotulo><input className={campo} maxLength={120} value={settings.role || ""} onChange={(e) => S("role", e.target.value)} /></label>
              <label className="block"><Rotulo>Site</Rotulo><input className={campo} type="url" placeholder="https://" value={settings.website || ""} onChange={(e) => S("website", e.target.value)} /></label>
              <label className="block"><Rotulo>LinkedIn</Rotulo><input className={campo} type="url" placeholder="https://www.linkedin.com/in/" value={settings.linkedin || ""} onChange={(e) => S("linkedin", e.target.value)} /></label>
              <label className="block"><Rotulo>Instagram</Rotulo><input className={campo} maxLength={60} placeholder="@seuperfil" value={settings.instagram || ""} onChange={(e) => S("instagram", e.target.value)} /></label>
            </div>
            <label className="block"><Rotulo>Sobre você</Rotulo><textarea rows={4} maxLength={600} className={campo} value={settings.bio || ""} onChange={(e) => S("bio", e.target.value)} /></label>
            <button disabled={saving || !mudou} className={botao}>{saving && <Girando />} Salvar</button>{mudou && <span className="ml-3 text-[12.5px] text-amber-300">Há mudanças sem salvar</span>}
          </form>
        </Tile>
        <Tile titulo="Sua conta"><div className="-mx-2 grid gap-x-6 sm:grid-cols-2">
          <Linha inicio={<Icone de={AtSign} />} titulo={profile?.email || ""} nota={user?.email_confirmed_at ? "e-mail confirmado" : "e-mail ainda não confirmado"} />
          <Linha inicio={<Icone de={KeyRound} />} titulo={entra.includes("google") ? (entra.includes("email") ? "Google ou senha" : "Conta Google") : "E-mail e senha"} nota="como você entra" />
          <Linha inicio={<Icone de={LogIn} />} titulo={data(user?.last_sign_in_at)} nota="última entrada" />
          <Linha inicio={<Icone de={CalendarDays} />} titulo={data(user?.created_at)} nota="conta criada" />
          <Linha href="/configuracoes" inicio={<Icone de={KeyRound} />} titulo="Senha e segurança" nota="trocar senha e sair dos aparelhos" />
          <Linha href="/gerenciar-plano" inicio={<Icone de={Building2} />} titulo="Plano e uso" nota={sub?.trial_active ? "Teste Pro" : `Plano ${planName}`} />
        </div></Tile>
        </div>
      </div>
      </div>
    </AppShell>
  )
}
