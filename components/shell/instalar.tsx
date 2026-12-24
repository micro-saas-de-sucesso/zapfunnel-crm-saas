"use client"

import { useState } from "react"
import { MonitorDown } from "lucide-react"
import { toast } from "sonner"
import { Janela } from "@/components/crm/janela"
import { instalar, useInstalar } from "@/hooks/use-instalar"

function passos(): { onde: string; lista: string[] } {
  const u = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)
  if (ios) return { onde: "No iPhone ou iPad", lista: ["Abra esta página no Safari.", "Toque no botão Compartilhar.", "Escolha Adicionar à Tela de Início e confirme."] }
  if (/Edg\//.test(u)) return { onde: "No Edge", lista: ["Abra o menu de três pontos.", "Escolha Aplicativos.", "Clique em Instalar este site como um aplicativo."] }
  if (/Firefox\//.test(u)) return { onde: "No Firefox", lista: ["O Firefox não instala sites como aplicativo no computador.", "Abra o ZapFunnel no Chrome, no Edge ou no Safari e volte a este botão."] }
  if (/Chrome\//.test(u)) return { onde: "No Chrome", lista: ["Abra o menu de três pontos, no canto de cima.", "Escolha Transmitir, salvar e compartilhar.", "Clique em Instalar página como app. Se aparecer Abrir no app, ele já está instalado."] }
  return { onde: "No Safari do Mac", lista: ["No menu de cima, clique em Arquivo.", "Escolha Adicionar ao Dock.", "Confirme em Adicionar."] }
}

/** Instala direto quando o navegador deixa; quando não deixa, mostra o caminho. Some depois de instalado. */
export function InstalarApp({ children, className, sempre }: { children?: (abrir: () => void) => React.ReactNode; className?: string; sempre?: boolean }) {
  const estado = useInstalar(), [ajuda, setAjuda] = useState(false)
  if (estado === "instalado") return sempre ? <p className="text-[13px] text-muted-foreground">O aplicativo já está instalado neste aparelho.</p> : null
  const abrir = async () => { if (estado !== "pronto") return setAjuda(true); if (await instalar()) toast.success("ZapFunnel instalado.") }, p = ajuda ? passos() : null
  return <>
    {children ? children(abrir) : <button type="button" onClick={abrir} className={className}><MonitorDown className="size-4" /> Instalar o aplicativo</button>}
    {p && <Janela titulo="Instalar o ZapFunnel" onClose={() => setAjuda(false)}><p className="text-sm font-medium">{p.onde}</p><ol className="mt-3 space-y-2.5">{p.lista.map((t, i) => <li key={t} className="flex gap-3 text-sm text-muted-foreground"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted font-mono text-[11px] text-foreground">{i + 1}</span>{t}</li>)}</ol></Janela>}
  </>
}
