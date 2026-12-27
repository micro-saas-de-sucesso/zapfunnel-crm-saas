import type { Metadata } from "next"
import Link from "next/link"
import { Check, ChevronsUp, Clock3, KanbanSquare } from "lucide-react"
import { Casca } from "@/components/site/casca"
import { Duvidas, PedeConta, Precos, Recursos, Telas, Usos } from "@/components/site/interativos"
import { CartaoBarras, CartaoFunil, Confere, Foto, Mola } from "@/components/site/pecas"
import { SERVICOS } from "@/lib/integracoes/catalogo"
import { planosDoSite } from "@/lib/planos-site"
import { DUVIDAS } from "@/lib/site"

export const revalidate = 600
export const metadata: Metadata = { alternates: { canonical: "/" } }

const MOTIVOS = [
  [Clock3, "Ninguém fica sem resposta", "Quem escreveu por último e ainda espera aparece no alto da visão geral, com a hora da mensagem."],
  [KanbanSquare, "Cada venda tem etapa e valor", "Todo contato novo entra no funil sozinho. Você só arrasta o cartão e vê a soma de cada coluna."],
  [ChevronsUp, "O repetido sai do seu dia", "Boas-vindas, retomada de quem sumiu e etiqueta certa acontecem sem alguém precisar lembrar."],
] as const
const NOMES = [...new Set(SERVICOS.map((s) => s.nome.replace(", avisos", "")))]

export default async function Inicio() {
  const planos = await planosDoSite()
  const dados = { "@context": "https://schema.org", "@graph": [
    { "@type": "SoftwareApplication", name: "ZapFunnel", applicationCategory: "BusinessApplication", operatingSystem: "Web, Android, iOS", inLanguage: "pt-BR", url: "https://zapfunnel.sysresearch.com.br", offers: planos.map((p) => ({ "@type": "Offer", name: p.nome, price: p.mes, priceCurrency: "BRL" })) },
    { "@type": "FAQPage", mainEntity: DUVIDAS.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) },
  ] }
  return (
    <Casca>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dados).replace(/</g, "\\u003c") }} />
      <section className="s-abre">
        <div className="s-caixa grade">
          <div className="texto">
            <h1 data-surge="baixo">As conversas do WhatsApp dentro do seu <span className="s-risco">funil<svg viewBox="0 0 140 24" preserveAspectRatio="none" fill="none" aria-hidden><path d="M3 13C40 1 92 0 137 8" stroke="#00cc61" strokeWidth="4" strokeLinecap="round" /><path d="M70 21c20-5 42-6 66-2" stroke="#936dff" strokeWidth="3" strokeLinecap="round" /></svg></span></h1>
            <p>Responda, organize e acompanhe cada venda na mesma tela, com o número que você já usa. Telegram e Instagram entram na mesma caixa.</p>
            <div className="s-btns"><Link href="/contato" className="s-btn"><span>Pedir uma conta</span></Link><Link href="/login" className="s-btn contorno"><span>Entrar no painel</span></Link></div>
            <div className="s-borrao" />
          </div>
          <div className="s-foto sombra" data-surge="dir">
            <svg className="s-quarto" width="93" height="94" viewBox="0 0 93 94" aria-hidden><path d="M0 0a93 93 0 0 1 93 93H0Z" fill="#936dff" /></svg>
            <Foto nome="conversa" w={1100} h={1191} primeiro alt="Conversa com uma cliente no ZapFunnel: ela pede uma cozinha, recebe o preço e pergunta pelo contrato" />
            <CartaoBarras className="um s-anda b" style={{ top: -114, left: -90, width: 206 }} />
            <CartaoFunil className="dois s-anda" style={{ bottom: -8, right: -50, width: 262 }} />
          </div>
        </div>
      </section>

      <section className="s-bloco s-tinta" id="recursos">
        <div className="s-caixa">
          <div className="s-titulo"><h2 data-surge="esq">O que você faz dentro do ZapFunnel</h2><p data-surge="dir">São oito áreas ligadas entre si. O contato que chega na conversa é o mesmo que está no funil, na campanha e no relatório.</p></div>
          <Recursos />
        </div>
      </section>

      <section className="s-faixa">
        <p>Conversa com as ferramentas que a equipe já usa</p>
        <div className="s-corre"><div>{[0, 1].map((v) => <div key={v} className="flex" aria-hidden={v === 1 || undefined}>{NOMES.map((n) => <span key={n}>{n}</span>)}</div>)}</div></div>
      </section>

      <section style={{ paddingBottom: 125 }}>
        <div className="s-caixa s-dupla">
          <div className="s-circulo" data-surge="esq">
            <div className="s-tel"><Foto nome="celular-lista" w={760} h={1656} alt="Lista de conversas no celular, com as que ainda esperam resposta marcadas" /></div>
            <div className="s-flut s-anda" style={{ left: -22, top: 70, width: 196 }}>Vendas ganhas<b className="mt-1 block text-[24px] leading-tight">R$ 61.650</b><svg viewBox="0 0 160 44" className="mt-2 w-full" fill="none" aria-hidden><path d="M2 36c14 0 16-9 28-8s14 8 27 4 15-15 30-13 15 9 28 3 15-15 24-15 11-3 19-4v41H2Z" fill="#936dff" opacity=".12" /><path d="M2 36c14 0 16-9 28-8s14 8 27 4 15-15 30-13 15 9 28 3 15-15 24-15 11-3 19-4" stroke="#936dff" strokeWidth="2.5" /></svg></div>
            <div className="s-flut s-anda b" style={{ right: -12, bottom: 70, width: 262 }}><b>Esperando resposta</b><ul className="mt-2.5 grid gap-2.5 border-t border-[#edf2f6] pt-3">{[["OR", "Otávio Ramos", "Dá para trocar o puxador?", "#5b6b25"], ["BS", "Bruno Sá", "Porta de correr", "#7d3a55"]].map(([i, n, t, c]) => <li key={i} className="flex items-center gap-2.5"><span className="grid size-8 place-items-center rounded-full text-[11px] font-semibold text-white" style={{ background: c }}>{i}</span><span className="min-w-0"><b className="block">{n}</b><span className="block truncate text-[12px]">{t}</span></span></li>)}</ul></div>
          </div>
          <div data-surge="dir">
            <h2>Menos conversa perdida, mais venda acompanhada</h2>
            <ul className="s-motivos">{MOTIVOS.map(([I, t, x]) => <li key={t}><span className="ico"><I className="size-8" /></span><div><h3>{t}</h3><p>{x}</p></div></li>)}</ul>
          </div>
        </div>
      </section>

      <section className="s-chama"><i /><i /><div className="s-caixa"><h2 data-surge="baixo">Seu número já recebe os pedidos.<br className="max-md:hidden" /> Falta colocar em ordem.</h2><PedeConta /></div></section>

      <section className="s-bloco">
        <div className="s-caixa s-dupla larga inv">
          <div className="s-foto sombra" data-surge="dir"><Foto nome="desenho" w={1520} h={1120} alt="Desenho de uma automação: cliente sem resposta, já é cliente ou não, e a mensagem de retomada" />
            <div className="s-flut s-anda" style={{ left: -34, bottom: -42, width: 258 }}><b>Última execução</b><ul className="mt-2 grid gap-1.5">{["Cliente sem resposta há 24 h", "Ainda não é cliente", "Mensagem enviada"].map((x) => <li key={x} className="flex items-center gap-2"><Check className="size-3.5 text-[#04713a]" strokeWidth={3} />{x}</li>)}</ul></div></div>
          <div data-surge="esq" className="relative">
            <h2>Desenhe uma vez e deixe o sistema repetir</h2>
            <p className="mt-6 max-w-[560px]">As automações são passos ligados por linhas. Você escolhe o que dá início, as condições e o que acontece depois, e testa sem enviar nada a ninguém.</p>
            <Confere itens={["Começa por mensagem, etapa, horário ou webhook", "Caminhos diferentes para cada resposta", "Modelos prontos para editar e ligar"]} />
            <Link href="/recursos#automacoes" className="s-btn"><span>Ver as automações</span></Link>
            <Mola style={{ right: 20, bottom: 90 }} className="max-lg:hidden" />
          </div>
        </div>
      </section>

      <section className="s-bloco s-tinta" id="telas"><div className="s-caixa"><div className="s-centro" data-surge="baixo"><h2>Veja por dentro antes de pedir</h2><p>Estas são as telas do sistema, do jeito que aparecem para quem usa.</p></div><Telas /></div></section>

      <section className="s-bloco"><div className="s-caixa"><div className="s-centro" data-surge="baixo"><h2>Um jeito de usar para cada negócio</h2><p>Exemplos de como as mesmas ferramentas se encaixam em rotinas diferentes.</p></div><Usos /></div></section>

      <section className="s-bloco s-tinta s-verde" id="planos"><div className="s-caixa"><div className="s-centro" style={{ marginBottom: 40 }} data-surge="baixo"><h2>Preço aberto, do tamanho do seu atendimento</h2></div><Precos planos={planos} /><p className="mt-10 text-center">Reembolso em até 7 dias. <Link href="/precos" className="font-semibold text-[#0a0a10] underline underline-offset-4">Comparar os planos linha por linha</Link></p></div></section>

      <section className="s-bloco s-luzes" id="duvidas"><div className="s-caixa"><div className="s-centro" data-surge="baixo"><h2>O que costumam perguntar antes de começar</h2></div><Duvidas />
        <div className="s-noite mt-24" data-surge="cima"><h2>Comece pela conversa que está esperando agora</h2><PedeConta botao="Quero começar" /><ul><li><Check className="size-5" />Plano grátis sem cartão</li><li><Check className="size-5" />Seu número continua o mesmo</li></ul></div></div></section>
    </Casca>
  )
}
