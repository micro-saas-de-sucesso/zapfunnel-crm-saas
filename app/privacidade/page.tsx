import type { Metadata } from "next"
import { PaginaLegal } from "@/components/site/legal"
import { PRIVACIDADE } from "@/lib/legal"

export const metadata: Metadata = { title: "Política de Privacidade", description: "Que dados o ZapFunnel guarda, para quê, por quanto tempo, com quem passam e como pedir a exclusão.", alternates: { canonical: "/privacidade" } }
export default function Pagina() { return <PaginaLegal titulo="Política de Privacidade" partes={PRIVACIDADE} aqui="/privacidade" /> }
