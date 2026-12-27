import type { Metadata } from "next"
import { Fragment } from "react"
import { Minus } from "lucide-react"
import { Casca } from "@/components/site/casca"
import { Duvidas, PedeConta, Precos } from "@/components/site/interativos"
import { Capa, Ok } from "@/components/site/pecas"
import { COMPARACAO } from "@/lib/planos"
import { planosDoSite } from "@/lib/planos-site"
import { DUVIDAS_PRECO } from "@/lib/site"

export const revalidate = 600
export const metadata: Metadata = { title: "Preços", description: "Planos do ZapFunnel em reais, mensal ou anual, com a comparação completa do que cada um tem.", alternates: { canonical: "/precos" } }

export default async function Pagina() {
  const planos = await planosDoSite()
  let n = 0
  return (
    <Casca>
      <Capa titulo="Quanto custa usar o ZapFunnel" texto="Comece no grátis e suba quando o atendimento pedir. No plano anual você paga dez meses e usa doze." />
      <section style={{ paddingBottom: 100 }}><div className="s-caixa"><Precos planos={planos} /><p className="mt-8 text-center">Pagamento no cartão, pela Stripe. Reembolso em até 7 dias.</p></div></section>
      <section className="s-secao s-tinta relative"><div className="s-caixa"><div className="s-centro"><h2>Os planos, linha por linha</h2></div><div className="s-rola" tabIndex={0} role="region" aria-label="Comparação dos planos"><table className="s-tabela"><thead><tr><th scope="col">Recurso</th>{planos.map((p) => <th key={p.slug} scope="col">{p.nome}</th>)}</tr></thead><tbody>
        {COMPARACAO.map((g) => <Fragment key={g.grupo}><tr className="g"><th scope="rowgroup" colSpan={planos.length + 1}>{g.grupo}</th></tr>{g.linhas.map((l) => { const i = n++; return <tr key={l.nome}><th scope="row">{l.nome}</th>{planos.map((p) => { const v = p.compara[i]; return <td key={p.slug}>{v === true ? <span className="inline-grid scale-75"><Ok /><span className="sr-only">Tem</span></span> : v === false ? <><Minus className="inline size-5 text-[#8b8b93]" aria-hidden /><span className="sr-only">Não tem</span></> : v}</td> })}</tr> })}</Fragment>)}
      </tbody></table></div></div></section>
      <section className="s-bloco s-luzes"><div className="s-caixa"><div className="s-centro"><h2>Sobre pagamento e troca de plano</h2></div><Duvidas lista={DUVIDAS_PRECO} /></div></section>
      <section className="s-chama"><i /><i /><div className="s-caixa"><h2>Peça o acesso e teste com o seu número</h2><PedeConta /></div></section>
    </Casca>
  )
}
