"use client"

import { useSyncExternalStore } from "react"

// Instalar o ZapFunnel como aplicativo (PWA). O Chrome e o Edge avisam quando dá para instalar;
// no Safari e no iPhone a pessoa instala pelo menu do próprio navegador.
type Convite = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
export type Instalacao = "pronto" | "manual" | "instalado"
let convite: Convite | null = null, ligada = false, instalado = false
const ouvintes = new Set<() => void>(), avisa = () => ouvintes.forEach((f) => f())
const noApp = () => matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: window-controls-overlay)").matches || (navigator as any).standalone === true

export function ligarInstalacao() {
  if (ligada) return
  ligada = true; instalado = noApp()
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); convite = e as Convite; avisa() })
  addEventListener("appinstalled", () => { convite = null; instalado = true; avisa() })
  if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {})
  avisa()
}
export async function instalar(): Promise<boolean> {
  if (!convite) return false
  await convite.prompt()
  const { outcome } = await convite.userChoice
  convite = null; avisa()
  return outcome === "accepted"
}
export const useInstalar = (): Instalacao => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => (instalado ? "instalado" : convite ? "pronto" : "manual"), () => "manual")
