"use client"

import { useEffect, useRef, useState } from "react"
import { Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { AdminShell } from "@/components/admin/admin-shell"
import { Confirmar, gravar } from "@/components/admin/dados"
import { botao, botaoLeve } from "@/components/crm/janela"
import { Girando, Tile } from "@/components/ui/bento"
import { authFetch } from "@/contexts/auth-context"

export default function AdminMarca() {
  const [url, setUrl] = useState(""), [vai, setVai] = useState(false), [tirar, setTirar] = useState(false), arq = useRef<HTMLInputElement>(null)
  // só usa o logo enviado se ele existir de verdade
  useEffect(() => { authFetch("/api/admin/brand").then((r) => r.json()).then((d) => { if (!d.url) return; const u = `${d.url}?v=${Date.now()}`, i = new Image(); i.onload = () => setUrl(u); i.src = u }).catch(() => {}) }, [])
  async function enviar(f?: File) {
    if (arq.current) arq.current.value = ""
    if (!f) return
    setVai(true)
    const corpo = new FormData(); corpo.append("file", f)
    const r = await authFetch("/api/admin/brand", { method: "POST", body: corpo }).catch(() => null), d = await r?.json().catch(() => ({}))
    setVai(false)
    if (r?.ok) { setUrl(d.url); toast.success("Logo trocado. Recarregue para ver em todas as telas.") } else toast.error(d?.error || "Não foi possível enviar.")
  }
  const logo = url || "/brand/simbolo.png"
  return (
    <AdminShell title="Marca" subtitle="O logo do site, da entrada e dos painéis">
      <div className="grid gap-3 lg:grid-cols-2">
        <Tile titulo={url ? "Logo enviado por você" : "Logo padrão"} className="lg:row-span-2">
          <div className="grid min-h-56 flex-1 place-items-center rounded-[20px] bg-background">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={logo} alt="Logo atual" className="h-28 max-w-[70%] object-contain" /></div>
          <input ref={arq} type="file" accept="image/png,image/webp,image/jpeg" hidden onChange={(e) => enviar(e.target.files?.[0])} />
          <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => arq.current?.click()} disabled={vai} className={botao}>{vai ? <Girando /> : <Upload className="size-4" />} Enviar outro logo</button>{url && <button onClick={() => setTirar(true)} disabled={vai} className={botaoLeve}><Trash2 className="size-4" /> Voltar ao padrão</button>}</div>
          <p className="mt-3 text-[12px] text-muted-foreground">PNG com fundo transparente, de até 2 MB. O nome ZapFunnel aparece ao lado.</p>
        </Tile>
        {[["Fundo escuro", "bg-[#0c0e14] text-white"], ["Fundo claro", "bg-white text-neutral-900"]].map(([n, c]) => <Tile key={n} titulo={n}><div className={`flex h-28 items-center justify-center gap-3 rounded-[20px] ${c}`}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={logo} alt="" className="h-10 max-w-32 object-contain" /><span className="text-xl font-bold tracking-[-0.03em]">ZapFunnel</span></div></Tile>)}
      </div>
      {tirar && <Confirmar titulo="Voltar ao logo padrão?" acao="Voltar ao padrão" onClose={() => setTirar(false)} onSim={async () => { if (await gravar("DELETE", "/api/admin/brand", undefined, "Logo padrão de volta.")) setUrl("") }}>O arquivo enviado é apagado.</Confirmar>}
    </AdminShell>
  )
}
