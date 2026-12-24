import type { Metadata } from "next"
import { PaginaLegal } from "@/components/site/legal"
import { TERMOS } from "@/lib/legal"

export const metadata: Metadata = { title: "Termos de Uso", description: "Regras de uso do ZapFunnel: conta, WhatsApp, planos, reembolso, dados e encerramento.", alternates: { canonical: "/termos" } }
export default function Pagina() { return <PaginaLegal titulo="Termos de Uso" partes={TERMOS} aqui="/termos" /> }
