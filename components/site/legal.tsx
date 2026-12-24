import Link from "next/link"
import { Casca } from "./casca"
import { Capa } from "./pecas"
import { DATA_LEGAL, type Parte } from "@/lib/legal"

const PAGINAS = [["Termos de uso", "/termos"], ["Privacidade", "/privacidade"], ["Cookies", "/cookies"]]

/** Página de texto longo: índice preso ao lado e partes numeradas. */
export function PaginaLegal({ titulo, partes, aqui }: { titulo: string; partes: Parte[]; aqui: string }) {
  return (
    <Casca>
      <Capa titulo={titulo} texto={DATA_LEGAL} />
      <div className="s-caixa s-legal">
        <nav aria-label="Nesta página"><b>Nesta página</b><ol>{partes.map((x) => <li key={x.id}><a href={`#${x.id}`}>{x.titulo}</a></li>)}</ol></nav>
        <div>
          {partes.map((x, i) => (
            <section key={x.id} id={x.id}>
              <h2><span aria-hidden>{i + 1}</span>{x.titulo}</h2>
              {x.p?.map((t) => <p key={t}>{t}</p>)}
              {x.itens && <ul>{x.itens.map((t) => <li key={t}>{t}</li>)}</ul>}
              {x.tabela && <table><thead><tr>{x.tabela.cabeca.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{x.tabela.linhas.map((l) => <tr key={l[0]}>{l.map((c, n) => n ? <td key={n} data-rotulo={x.tabela!.cabeca[n]}>{c}</td> : <th key={n} scope="row">{c}</th>)}</tr>)}</tbody></table>}
              {x.depois?.map((t) => <p key={t}>{t}</p>)}
            </section>
          ))}
          <p className="veja">Veja também: {PAGINAS.filter(([, h]) => h !== aqui).map(([n, h]) => <Link key={h} href={h}>{n}</Link>)}<Link href="/contato">Contato</Link></p>
        </div>
      </div>
    </Casca>
  )
}
