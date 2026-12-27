import { Check, X } from "lucide-react"

export const Ok = ({ nao }: { nao?: boolean }) => <span className="s-ok" aria-hidden>{nao ? <X /> : <Check />}</span>
export const Confere = ({ itens }: { itens: string[] }) => <ul className="s-confere">{itens.map((x) => <li key={x}><Ok />{x}</li>)}</ul>

/** Foto de uma tela do sistema, em public/site. */
export function Foto({ nome, alt, w = 2000, h = 1259, primeiro }: { nome: string; alt: string; w?: number; h?: number; primeiro?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/site/${nome}.webp`} alt={alt} width={w} height={h} loading={primeiro ? "eager" : "lazy"} fetchPriority={primeiro ? "high" : undefined} decoding="async" />
}
export const Capa = ({ titulo, texto }: { titulo: string; texto: string }) => <section className="s-capa s-luzes"><div className="s-caixa"><h1>{titulo}</h1><p>{texto}</p></div></section>
export const Mola = ({ className, style }: { className?: string; style?: React.CSSProperties }) => <svg aria-hidden className={`s-mola ${className || ""}`} style={style} width="40" height="54" viewBox="0 0 40 54" fill="none" stroke="#0a0a10" strokeWidth="1.6"><path d="M4 46c7 8 18 6 18-3S9 33 11 41s18 5 18-6-14-9-12-1 19 5 18-7-15-9-13-1 15 3 13-9S25 5 20 3" strokeLinecap="round" /></svg>

const BARRAS = [[38, 26], [52, 34], [44, 40], [30, 18], [24, 30], [40, 22]]
/** Conversas por dia da semana, da loja de exemplo. */
export const CartaoBarras = ({ className, style }: { className?: string; style?: React.CSSProperties }) => (
  <div className={`s-flut ${className || ""}`} style={style}><b>Conversas por dia</b>
    <div className="mt-3 flex h-[92px] items-end gap-[15px]" aria-hidden>{BARRAS.map(([a, b], i) => <span key={i} className="flex w-[8px] flex-col justify-end"><i className="block bg-[#936dff]" style={{ height: a }} /><i className="block bg-[#00cc61]" style={{ height: b }} /></span>)}</div>
    <div className="mt-3 flex justify-between gap-4 border-t border-[#edf2f6] pt-2.5"><span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-[#936dff]" />Recebidas</span><span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-[#00cc61]" />Enviadas</span></div>
  </div>
)
const ETAPAS = [["Novo", "2", "#a3a9b1", 38], ["Qualificado", "R$ 34.400", "#936dff", 62], ["Proposta", "R$ 56.600", "#f5b800", 100], ["Ganho", "R$ 61.650", "#00cc61", 92]] as const
export const CartaoFunil = ({ className, style }: { className?: string; style?: React.CSSProperties }) => (
  <div className={`s-flut ${className || ""}`} style={style}><b>Funil deste mês</b>
    <ul className="mt-3 grid gap-2.5">{ETAPAS.map(([n, v, c, w]) => <li key={n}><span className="flex justify-between gap-6"><span>{n}</span><b className="tabular-nums">{v}</b></span><i className="mt-1.5 block h-[6px] rounded-full bg-[#eef1f4]"><i className="block h-full rounded-full" style={{ width: `${w}%`, background: c }} /></i></li>)}</ul>
  </div>
)
