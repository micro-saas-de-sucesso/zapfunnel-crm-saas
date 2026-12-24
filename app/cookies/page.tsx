import type { Metadata } from "next"
import { PaginaLegal } from "@/components/site/legal"
import { COOKIES } from "@/lib/legal"

export const metadata: Metadata = { title: "Política de Cookies", description: "O que o ZapFunnel guarda no seu navegador e como apagar.", alternates: { canonical: "/cookies" } }
export default function Pagina() { return <PaginaLegal titulo="Política de Cookies" partes={COOKIES} aqui="/cookies" /> }
