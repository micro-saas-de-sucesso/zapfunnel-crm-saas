"use client"

import { useEffect, useSyncExternalStore } from "react"
import { Toaster } from "sonner"
import { aplicarTema, estaEscuro, ouvirTema } from "@/lib/tema"
import { ligarInstalacao } from "@/hooks/use-instalar"

/** Mensagens curtas do topo, no tema certo. Também liga o que vale para o site inteiro. */
export function Avisador() {
  const escuro = useSyncExternalStore(ouvirTema, estaEscuro, () => true)
  useEffect(() => { aplicarTema(); ligarInstalacao() }, [])
  return <Toaster theme={escuro ? "dark" : "light"} position="top-center" richColors />
}
