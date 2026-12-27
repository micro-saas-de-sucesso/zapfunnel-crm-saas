import type { Metadata } from "next"
import Link from "next/link"
import { Casca } from "@/components/site/casca"
import { FormContato } from "@/components/site/interativos"
import { Capa } from "@/components/site/pecas"

export const metadata: Metadata = { title: "Contato", description: "Peça uma conta, tire dúvidas sobre os planos ou fale do que precisa. Uma pessoa da equipe responde.", alternates: { canonical: "/contato" } }

export default function Pagina() {
  return (
    <Casca>
      <Capa titulo="Fale com a equipe" texto="Peça uma conta, tire uma dúvida ou conte o que não funcionou. Uma pessoa lê e responde." />
      <section style={{ paddingBottom: 60 }}><div className="s-caixa grid gap-14 lg:grid-cols-[1.5fr_1fr]"><FormContato />
        <div className="grid content-start gap-6">
          <div className="s-quadro"><h3>Para pedir uma conta</h3><p>Diga o nome do negócio e quantos números de WhatsApp vai usar. Com isso a equipe já indica o plano.</p></div>
          <div className="s-quadro"><h3>Onde chega a resposta</h3><p>No chat deste site, neste navegador. Pode fechar a página: a conversa fica guardada.</p></div>
          <div className="s-quadro"><h3>Sobre os seus dados</h3><p>Usamos o que você escrever só para responder. Os detalhes estão na <Link href="/legal/privacidade" className="font-semibold text-[#0a0a10] underline underline-offset-4">Política de Privacidade</Link>.</p></div>
        </div></div></section>
    </Casca>
  )
}
