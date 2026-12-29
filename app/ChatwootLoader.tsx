"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { ROTAS_DO_SITE } from "@/lib/tema"
import { useAuth } from "@/contexts/auth-context"

// Chat do site. O botão e a janela vêm do Portal de Sistemas (portal-sistemas/chat) e as mensagens caem no Chatwoot.
const SCRIPT = "https://sistemas.estevamsouza.com.br/chat/zapfunnel.js"
type Quem = { nome?: string; email?: string }
type Central = { mostrar: () => void; esconder: () => void; abrir: (t?: string) => void; identificar: (q: Quem) => void; mandar: (t: string, q?: Quem) => Promise<string> }
const central = () => (window as unknown as { chatSistema?: Central }).chatSistema
/** Carrega o chat uma vez e avisa quando ele está pronto. */
const carregar = () => new Promise<Central | null>((ok) => {
  const c = central(); if (c) return ok(c)
  window.addEventListener("chat:pronto", () => ok(central() ?? null), { once: true }); setTimeout(() => ok(central() ?? null), 8000)
  if (!document.querySelector(`script[src="${SCRIPT}"]`)) document.body.append(Object.assign(document.createElement("script"), { src: SCRIPT, async: true }))
})
export const abrirChat = (texto = "") => { void carregar().then((c) => c?.abrir(texto)) }
/** Usado pelos formulários do site: cai na mesma conversa do chat. Devolve o erro, ou texto vazio se deu certo. */
export async function mandarPedido({ texto, nome, email }: { texto: string } & Quem): Promise<string> {
  const c = await carregar()
  return c ? c.mandar(texto, { nome, email }) : "Não foi possível enviar agora. Confira a internet e tente de novo."
}

export default function ChatwootLoader() {
  const caminho = usePathname(), { user } = useAuth()
  const aqui = [...ROTAS_DO_SITE, "/login", "/redefinir-senha"].includes(caminho) || caminho.startsWith("/legal")
  const nome = user?.user_metadata?.full_name, email = user?.email
  useEffect(() => {
    if (!aqui) return
    let vale = true
    void carregar().then((c) => { if (!vale || !c) return; c.mostrar(); if (email) c.identificar({ nome, email }) })
    return () => { vale = false; central()?.esconder() }
  }, [aqui, nome, email])
  return null
}
