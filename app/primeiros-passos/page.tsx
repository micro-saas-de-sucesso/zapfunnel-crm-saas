import type { Metadata } from "next"
import { Casca } from "@/components/site/casca"
import { PedeConta } from "@/components/site/interativos"
import { Capa, Confere, Foto } from "@/components/site/pecas"
import { PASSOS } from "@/lib/site"

export const metadata: Metadata = { title: "Primeiros passos", description: "Do acesso à primeira automação: como começar no ZapFunnel, passo a passo.", alternates: { canonical: "/primeiros-passos" } }
const ALTO: Record<string, number> = { funil: 1103, relatorios: 1728 }
const SABER = [
  ["O celular continua no comando", "A ligação é de aparelho conectado. Se o celular ficar cerca de 14 dias sem internet, o WhatsApp desconecta os outros aparelhos e é preciso ler o QR Code de novo."],
  ["Editar tem prazo", "O WhatsApp só deixa editar uma mensagem até 15 minutos depois do envio. Vale para o celular e para cá."],
  ["Cuidado com envio em massa", "Mandar mensagem para quem não pediu pode bloquear o número. Use campanhas só com quem aceitou receber."],
  ["Instale como aplicativo", "No menu do painel, em Instalar aplicativo, o ZapFunnel ganha ícone próprio no celular e no computador."],
  ["Escolha o tema", "Claro, escuro ou o mesmo do aparelho. O botão fica no alto de todas as telas do painel."],
  ["O que não faz", "Não há ligações de voz ou vídeo, nem canais e comunidades. Para isso, use o próprio WhatsApp."],
]

export default function Pagina() {
  return (
    <Casca>
      <Capa titulo="Do acesso à primeira venda organizada" texto="Cinco passos, na ordem que funciona melhor. Os três primeiros cabem em uma tarde." />
      <div className="s-caixa pb-10">{PASSOS.map((p, i) => <section key={p.nome} className="s-passo" data-surge="cima"><b aria-hidden>{i + 1}</b><div><h2>{p.nome}</h2><p>{p.texto}</p><Confere itens={p.itens} /></div>{p.foto && <div className="s-foto sombra"><Foto nome={p.foto} h={ALTO[p.foto] || 1259} alt={`Tela do passo ${i + 1}: ${p.nome}`} /></div>}</section>)}</div>
      <section className="s-secao s-tinta relative mt-20"><div className="s-caixa"><div className="s-centro"><h2>Bom saber desde o começo</h2></div><div className="s-grade3">{SABER.map(([t, x]) => <div key={t} className="s-quadro"><h3>{t}</h3><p>{x}</p></div>)}</div></div></section>
      <section className="s-secao"><div className="s-caixa"><div className="s-noite"><h2>Pronto para o primeiro passo?</h2><PedeConta /></div></div></section>
    </Casca>
  )
}
