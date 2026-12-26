"use client"

import { useEffect, useState } from "react"
import { AdminShell } from "@/components/admin/admin-shell"
import { Espera, gravar, useDados } from "@/components/admin/dados"
import { Chave } from "@/components/crm/chave"
import { botao, campo, Rotulo } from "@/components/crm/janela"
import { Girando, Tile } from "@/components/ui/bento"
import { cn } from "@/lib/utils"

export default function SeoPage() {
  const { d, erro, ler } = useDados("/api/admin/seo"), [f, setF] = useState<any>(null), [vai, setVai] = useState(false)
  useEffect(() => { if (d) setF(d.seo || {}) }, [d])
  const Campo = (k: string, nome: string, ideal?: number, area?: boolean, nota?: string) => { const v = f[k] || "", P: any = area ? "textarea" : "input"; return <label className="block"><span className="flex items-baseline justify-between gap-2"><Rotulo nota={nota}>{nome}</Rotulo>{ideal && <span className={cn("font-mono text-[11px]", v.length > ideal ? "text-amber-300" : "text-muted-foreground")}>{v.length} de {ideal}</span>}</span><P rows={area ? 3 : undefined} className={campo} value={v} onChange={(e: any) => setF({ ...f, [k]: e.target.value })} /></label> }
  const oculto = /noindex/i.test(f?.robots || "")
  return (
    <AdminShell title="SEO" subtitle="Como o site aparece no Google e nos links compartilhados">
      {!f ? <Espera erro={erro} onTentar={ler} /> : (
        <form onSubmit={async (e) => { e.preventDefault(); setVai(true); await gravar("PATCH", "/api/admin/seo", f, "Salvo. O site já usa os textos novos."); setVai(false) }} className="grid gap-3 lg:grid-cols-2">
          <Tile titulo="No Google"><div className="space-y-4">{Campo("meta_title", "Título", 60)}{Campo("meta_description", "Descrição", 160, true)}{Campo("gsc_verification", "Código do Search Console", undefined, false, "opcional")}
            <div className="flex items-center justify-between gap-4 rounded-2xl bg-muted/50 px-4 py-3 text-[13px]"><span><b className="block font-medium">Aparecer nas buscas</b><span className="text-muted-foreground">Desligado, o Google tira o site dos resultados.</span></span><Chave ligada={!oculto} rotulo="Aparecer nas buscas" onChange={(v) => setF({ ...f, robots: v ? "index,follow" : "noindex,nofollow" })} /></div></div></Tile>
          <Tile titulo="Link compartilhado"><div className="space-y-4">{Campo("og_title", "Título", 70)}{Campo("og_description", "Descrição", 200, true)}{Campo("og_image", "Endereço da imagem", undefined, false, "1200 por 630")}</div></Tile>
          <Tile titulo="Prévia no Google"><div className="max-w-xl rounded-2xl bg-white p-4 text-left"><p className="text-[12px] text-neutral-600">zapfunnel.sysresearch.com.br</p><p className="mt-1 line-clamp-1 text-[18px] text-[#1a0dab]">{f.meta_title || "ZapFunnel"}</p><p className="mt-1 line-clamp-2 text-[13px] text-neutral-700">{f.meta_description}</p></div></Tile>
          <Tile titulo="Prévia do link"><div className="max-w-sm overflow-hidden rounded-2xl border border-border bg-muted">{f.og_image && /^https:|^\//.test(f.og_image) && /* eslint-disable-next-line @next/next/no-img-element */ <img src={f.og_image} alt="" className="aspect-[1200/630] w-full object-cover" />}<div className="p-3"><p className="line-clamp-1 text-[13px] font-semibold">{f.og_title || f.meta_title}</p><p className="mt-0.5 line-clamp-2 text-[12px] text-muted-foreground">{f.og_description || f.meta_description}</p></div></div></Tile>
          <div className="lg:col-span-2"><button disabled={vai} className={botao}>{vai && <Girando />} Salvar</button></div>
        </form>
      )}
    </AdminShell>
  )
}
