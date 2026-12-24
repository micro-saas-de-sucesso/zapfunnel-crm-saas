"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Download, Loader2, Play } from "lucide-react"
import { InstalarApp } from "@/components/shell/instalar"
import { EscolherTema } from "@/components/shell/tema"
import { CHAVE_SOM, somLigado, tocarAviso } from "@/lib/som"
import { baixar } from "@/lib/formato"
import { toast } from "sonner"
import { AppShell } from "@/components/crm/app-shell"
import { Chave } from "@/components/crm/chave"
import { botao, botaoLeve, campo, Rotulo } from "@/components/crm/janela"
import { Tile } from "@/components/ui/bento"
import { authFetch, useAuth } from "@/contexts/auth-context"
import { supabase } from "@/lib/supabase"

const Secao = ({ titulo, nota, children }: { titulo: string; nota: string; children: React.ReactNode }) => <Tile titulo={titulo} nota={nota}>{children}</Tile>

export default function ConfiguracoesPage() {
  return <AppShell title="Configurações" subtitle="Aparência, avisos, conversas e segurança"><div className="grid items-start gap-3 lg:grid-cols-2"><div className="grid gap-3"><Aparencia /><Avisos /><Conversas /><Aplicativo /></div><div className="grid gap-3"><Empresa /><Senha /><Sessoes /><Dados /></div></div></AppShell>
}

function Empresa() {
  const [nome, setNome] = useState("")
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { authFetch("/api/profile").then((r) => (r.ok ? r.json() : null)).then((d) => setNome(d?.profile?.company || "")).catch(() => {}) }, [])
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setOcupado(true)
    const r = await authFetch("/api/profile", { method: "PATCH", body: JSON.stringify({ company: nome.trim() }) }).catch(() => null)
    setOcupado(false); if (r?.ok) toast.success("Empresa salva."); else toast.error("Não foi possível salvar.")
  }
  return <Secao titulo="Empresa" nota="Aparece no seu perfil."><form onSubmit={salvar} className="flex gap-2"><input aria-label="Nome da empresa" maxLength={120} className={campo} value={nome} onChange={(e) => setNome(e.target.value)} /><button disabled={ocupado} className={botao}>Salvar</button></form></Secao>
}

const Aparencia = () => <Secao titulo="Aparência" nota="Vale para todas as telas, neste navegador."><EscolherTema /></Secao>
const Aplicativo = () => <Secao titulo="Aplicativo" nota="O ZapFunnel em uma janela própria, com o número de conversas no ícone."><InstalarApp sempre className={`${botaoLeve} self-start`} /></Secao>

function Conversas() {
  const [v, setV] = useState<boolean | null>(null)
  useEffect(() => { authFetch("/api/profile").then((r) => (r.ok ? r.json() : null)).then((d) => setV(!!d?.profile?.settings?.manter_arquivadas)).catch(() => {}) }, [])
  async function mudar(x: boolean) {
    setV(x); const r = await authFetch("/api/profile", { method: "PATCH", body: JSON.stringify({ settings: { manter_arquivadas: x } }) }).catch(() => null)
    if (!r?.ok) { setV(!x); toast.error("Não foi possível salvar.") }
  }
  return <Secao titulo="Conversas" nota="Como as arquivadas se comportam."><div className="flex items-center justify-between gap-4"><span className="text-sm">Manter arquivada quando chegar mensagem nova<span className="block text-[12px] text-muted-foreground">Desligado, a conversa com uma pessoa volta para a lista. Grupo arquivado continua arquivado.</span></span><Chave ligada={!!v} disabled={v === null} onChange={mudar} rotulo="Manter arquivada quando chegar mensagem nova" /></div></Secao>
}

function Dados() {
  const [indo, setIndo] = useState(false)
  async function pegar() {
    setIndo(true)
    try { const r = await authFetch("/api/conta/dados"); if (!r.ok) throw new Error((await r.json()).error); baixar(`meus-dados-zapfunnel-${new Date().toLocaleDateString("en-CA")}.json`, await r.blob()); toast.success("Arquivo baixado.") } catch (e: any) { toast.error(e.message || "Não foi possível baixar.") } finally { setIndo(false) }
  }
  return <Secao titulo="Seus dados" nota="Contatos, leads, conversas e mensagens em um arquivo. Fotos e áudios não entram."><button onClick={pegar} disabled={indo} className={`${botaoLeve} self-start`}>{indo ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Baixar tudo</button></Secao>
}

function Avisos() {
  const [som, setSom] = useState(false)
  useEffect(() => { setSom(somLigado()) }, [])
  const [ligado, setLigado] = useState(false)
  const [estado, setEstado] = useState("")
  useEffect(() => { const p = typeof Notification === "undefined" ? "sem" : Notification.permission; setEstado(p); setLigado(p === "granted" && localStorage.getItem("zf-avisos") === "1") }, [])
  async function mudar(v: boolean) {
    if (v) { const p = await Notification.requestPermission(); setEstado(p); if (p !== "granted") return }
    localStorage.setItem("zf-avisos", v ? "1" : "0"); setLigado(v)
    if (v) new Notification("Avisos ligados", { body: "Você verá as mensagens novas assim.", icon: "/icon-192.png" })
  }
  return (
    <Secao titulo="Avisos neste navegador" nota="Funcionam com o ZapFunnel aberto, mesmo em outra aba.">
      <div className="mb-4 flex items-center justify-between gap-4 border-b border-border pb-4"><span className="text-sm">Tocar um som<button type="button" onClick={tocarAviso} className="ml-3 inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[12px] text-muted-foreground hover:text-foreground"><Play className="size-3" /> Ouvir</button></span><Chave ligada={som} onChange={(v) => { localStorage.setItem(CHAVE_SOM, v ? "1" : "0"); setSom(v); if (v) tocarAviso() }} rotulo="Tocar um som quando chegar mensagem" /></div>
      <div className="flex items-center justify-between gap-4"><span className="text-sm">Avisar quando chegar mensagem</span><Chave ligada={ligado} onChange={mudar} disabled={estado === "sem" || estado === "denied"} rotulo="Avisar quando chegar mensagem" /></div>
      {estado === "denied" && <p className="mt-2 text-xs text-amber-300">Os avisos foram bloqueados. Libere no cadeado, ao lado do endereço, e recarregue.</p>}
      {estado === "sem" && <p className="mt-2 text-xs text-muted-foreground">Este navegador não mostra avisos.</p>}
    </Secao>
  )
}

function Senha() {
  const { user } = useAuth()
  const [f, setF] = useState({ atual: "", nova: "", repete: "" })
  const [erro, setErro] = useState("")
  const [ocupado, setOcupado] = useState(false)
  async function trocar(e: React.FormEvent) {
    e.preventDefault(); setErro("")
    if (f.nova.length < 10) return setErro("A senha nova precisa de ao menos 10 caracteres.")
    if (f.nova !== f.repete) return setErro("As senhas novas não são iguais.")
    setOcupado(true)
    const { error: errada } = await supabase.auth.signInWithPassword({ email: user!.email!, password: f.atual })
    const { error } = errada ? { error: errada } : await supabase.auth.updateUser({ password: f.nova })
    setOcupado(false)
    if (errada) return setErro("A senha atual não confere.")
    if (error) return setErro("Não foi possível trocar. Escolha outra senha.")
    setF({ atual: "", nova: "", repete: "" }); toast.success("Senha trocada.")
  }
  const Entrada = (k: keyof typeof f, rotulo: string, auto: string) => <label className="block"><Rotulo>{rotulo}</Rotulo><input type="password" required autoComplete={auto} className={campo} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  return (
    <Secao titulo="Senha" nota="Se você só entra com o Google, crie uma senha em Esqueci a senha, na tela de entrada.">
      <form onSubmit={trocar} className="space-y-3">{Entrada("atual", "Senha atual", "current-password")}{Entrada("nova", "Senha nova", "new-password")}{Entrada("repete", "Repita a senha nova", "new-password")}
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        <button disabled={ocupado} className={botao}>{ocupado && <Loader2 className="size-4 animate-spin" />} Trocar senha</button>
      </form>
    </Secao>
  )
}

function Sessoes() {
  const router = useRouter()
  async function encerrar() {
    if (!confirm("Sair em todos os aparelhos, inclusive neste?")) return
    const { error } = await supabase.auth.signOut({ scope: "global" })
    if (error) toast.error("Não foi possível encerrar."); else router.push("/login")
  }
  async function outros() {
    const { error } = await supabase.auth.signOut({ scope: "others" })
    if (error) toast.error("Não foi possível encerrar."); else toast.success("Os outros aparelhos vão sair.")
  }
  return <Secao titulo="Aparelhos conectados" nota="Use se perdeu um celular ou entrou em um computador que não é seu."><div className="flex flex-wrap gap-2"><button onClick={outros} className={botaoLeve}>Sair dos outros aparelhos</button><button onClick={encerrar} className={botaoLeve}>Sair de todos, inclusive deste</button></div></Secao>
}
