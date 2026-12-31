"use client"

// Peças do painel: cartões brancos, títulos com explicação e gráficos em SVG puro, com eixo e legenda.
import * as React from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { ArrowDown, ArrowUp, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"

export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"
export const COR = "var(--traco)", COR2 = "var(--lilas)"

export function useReduzido() {
  const [r, setR] = React.useState(false)
  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)"), u = () => setR(mq.matches)
    u(); mq.addEventListener("change", u)
    return () => mq.removeEventListener("change", u)
  }, [])
  return r
}
export function useMontado() {
  const [on, setOn] = React.useState(false)
  React.useEffect(() => { const id = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(id) }, [])
  return on
}
/** Vai do número anterior até o novo. */
function useContagem(alvo: number, ms = 1100) {
  const reduzido = useReduzido(), [v, setV] = React.useState(0), atual = React.useRef(0)
  React.useEffect(() => {
    if (reduzido) { atual.current = alvo; return setV(alvo) }
    let raf = 0
    const de = atual.current, t0 = performance.now()
    const passo = (t: number) => { const p = Math.min(1, (t - t0) / ms); atual.current = de + (alvo - de) * (1 - Math.pow(1 - p, 4)); setV(atual.current); if (p < 1) raf = requestAnimationFrame(passo) }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [alvo, reduzido, ms])
  return v
}
export function Contar({ valor, formato = (v) => Math.round(v).toLocaleString("pt-BR") }: { valor: number; formato?: (v: number) => string }) {
  const v = useContagem(valor)
  return <><span aria-hidden>{formato(Math.round(v))}</span><span className="sr-only">{formato(valor)}</span></>
}

export const Grade = ({ className, children }: { className?: string; children: React.ReactNode }) => <div className={cn("grid grid-cols-2 gap-3 max-sm:[&>*]:col-span-2 max-sm:[&>[data-numero]]:col-span-1 lg:grid-cols-4", className)}>{children}</div>

/** Título com o pontilhado embaixo: ao passar o mouse, focar ou tocar, explica o que o número conta. */
export function Dica({ texto, children }: { texto?: string; children: React.ReactNode }) {
  const [p, setP] = React.useState<{ x: number; y: number } | null>(null), id = React.useId()
  if (!texto) return <>{children}</>
  const abrir = (e: React.SyntheticEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); setP({ x: Math.max(12, Math.min(r.left, innerWidth - 272)), y: r.bottom + 8 }) }, fechar = () => setP(null)
  return <>
    <button type="button" aria-describedby={p ? id : undefined} onPointerEnter={abrir} onPointerLeave={fechar} onFocus={abrir} onBlur={fechar} onClick={abrir} onKeyDown={(e) => { if (e.key === "Escape") fechar() }} className="relative z-10 cursor-help rounded-sm border-b-2 border-dotted border-foreground/15 text-left outline-none hover:border-foreground/40 focus-visible:border-ring">{children}</button>
    {p && createPortal(<span role="tooltip" id={id} style={{ left: p.x, top: p.y }} className="pointer-events-none fixed z-[70] w-[260px] rounded-lg border border-border bg-popover px-3 py-2 text-[12px] leading-relaxed text-popover-foreground shadow-lg">{texto}</span>, document.body)}
  </>
}
export const cartao = "min-w-0 rounded-2xl border border-border bg-card text-card-foreground shadow-[var(--sombra)]"

export function Tile({ titulo, nota, dica, acao, className, semMargem, children }: { titulo?: React.ReactNode; nota?: React.ReactNode; dica?: string; acao?: React.ReactNode; className?: string; semMargem?: boolean; children?: React.ReactNode }) {
  return (
    <section className={cn(cartao, "relative flex flex-col overflow-hidden p-4", className)}>
      {(titulo || acao) && (
        <header className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-2", !semMargem && "mb-3")}>
          <div className="min-w-0">{titulo && <h2 className="text-[13px] font-semibold"><Dica texto={dica}>{titulo}</Dica></h2>}{nota && <p className="mt-0.5 text-[12px] text-muted-foreground">{nota}</p>}</div>
          {acao}
        </header>
      )}
      {children}
    </section>
  )
}

/** Risquinho no lugar de um número que não existe. */
export const Risco = ({ texto = "Sem dados" }: { texto?: string }) => <span className="inline-block align-middle"><span aria-hidden className="block h-[2px] w-2.5 rounded-full bg-current opacity-70" /><span className="sr-only">{texto}</span></span>
/** Diferença em porcentagem contra o período de comparação. */
export function Delta({ agora, antes, menorMelhor }: { agora: number | null; antes?: number | null; menorMelhor?: boolean }) {
  if (agora === null || antes === null || antes === undefined || !antes) return <span className="text-[12px] text-muted-foreground" title="Sem número anterior para comparar"><Risco texto="sem comparação" /></span>
  const v = Math.round(((agora - antes) / antes) * 100), bom = menorMelhor ? v < 0 : v > 0, I = v < 0 ? ArrowDown : ArrowUp
  return <span className={cn("inline-flex shrink-0 items-center gap-0.5 text-[12px] font-medium tabular-nums", !v ? "text-muted-foreground" : bom ? "text-verde" : "text-destructive")}>{!!v && <I className="size-3" strokeWidth={2.5} />}<span className="sr-only">{v > 0 ? "subiu" : v < 0 ? "caiu" : "igual,"} </span>{Math.abs(v).toLocaleString("pt-BR")}%</span>
}
/** Linha pequena, sem eixo, para o canto do cartão. */
export function Faisca({ valores, className }: { valores: (number | null)[]; className?: string }) {
  const v = valores.filter((x): x is number => x !== null); if (v.length < 2) return null
  const alto = Math.max(1, ...v), n = valores.length - 1, d = v.map((y, i) => `${i ? "L" : "M"} ${((i / n) * 72).toFixed(1)} ${(22 - (y / alto) * 19).toFixed(1)}`).join(" ")
  return <svg aria-hidden viewBox="0 0 72 24" className={cn("h-6 w-[72px] shrink-0 overflow-visible", className)}><path d={d} fill="none" stroke="var(--traco)" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" /></svg>
}

export function Pills<T extends string | number>({ valor, opcoes, onChange, rotulo, className }: { valor: T; opcoes: readonly { id: T; nome: string; n?: number }[]; onChange: (v: T) => void; rotulo: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className={cn("inline-flex max-w-full overflow-x-auto rounded-full bg-muted p-0.5 [scrollbar-width:none]", className)}>
      {opcoes.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === valor} onClick={() => onChange(o.id)}
          className={cn("shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-2", o.id === valor ? "bg-card text-foreground shadow-[0_1px_2px_rgb(0_0_0/.14)]" : "text-muted-foreground hover:text-foreground")}>
          {o.nome}{o.n !== undefined && <span className="ml-1 tabular-nums opacity-60">{o.n}</span>}
        </button>
      ))}
    </div>
  )
}

const TONS = { verde: "bg-verde/12 text-verde", lilas: "bg-lilas/15 text-lilas", ambar: "bg-amber-400/15 text-amber-300", vermelho: "bg-destructive/15 text-destructive", neutro: "bg-muted text-muted-foreground" }
export type Tom = keyof typeof TONS
export const Selo = ({ tom = "neutro", className, children }: { tom?: Tom; className?: string; children: React.ReactNode }) => <span className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold", TONS[tom], className)}>{children}</span>

/** Um número com rótulo; aceita a linha pequena, a diferença e a explicação do número. */
export function Numero({ rotulo, valor, nota, tom, className, href, serie, delta, dica }: { rotulo: string; valor: React.ReactNode; nota?: React.ReactNode; tom?: Tom; className?: string; href?: string; serie?: (number | null)[]; delta?: React.ReactNode; dica?: string }) {
  return (
    <section data-numero className={cn(cartao, "relative flex flex-col px-4 py-3.5", href && "transition-colors hover:bg-muted/40", className)}>
      {href && <Link href={href} aria-label={`${rotulo}, abrir`} className="absolute inset-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring" />}
      <h2 className="text-[13px] font-semibold leading-snug"><Dica texto={dica}>{rotulo}</Dica></h2>
      <div className="mt-1.5 flex items-end justify-between gap-2">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2"><span className={cn("break-words text-[17px] font-semibold leading-tight tracking-[-0.01em] tabular-nums", tom === "verde" && "text-verde", tom === "vermelho" && "text-destructive", tom === "ambar" && "text-amber-300")}>{valor}</span>{delta}</p>
        {serie && <Faisca valores={serie} className="max-sm:hidden" />}
      </div>
      {nota && <p className="mt-1 text-[12px] text-muted-foreground">{nota}</p>}
    </section>
  )
}

export const Carregando = ({ altura = 160 }: { altura?: number }) => <div role="status" aria-label="Carregando" className="animate-pulse rounded-2xl border border-border bg-muted/60" style={{ height: altura }} />
export const Girando = ({ className }: { className?: string }) => <Loader2 aria-hidden className={cn("size-4 animate-spin", className)} />
export function Vazio({ icone: I, titulo, children }: { icone?: React.ElementType; titulo: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 py-10 text-center">
      {I && <span className="mb-2 grid size-11 place-items-center rounded-2xl bg-muted text-muted-foreground"><I className="size-5" /></span>}
      <p className="text-sm font-medium">{titulo}</p>{children && <div className="max-w-sm text-[13px] text-muted-foreground">{children}</div>}
    </div>
  )
}
export const Falhou = ({ onTentar }: { onTentar: () => void }) => <Vazio titulo="Não foi possível carregar."><button onClick={onTentar} className="mt-3 rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted">Tentar de novo</button></Vazio>

/** Faixa de barras; a barra sob o ponteiro aparece na legenda. */
export function Barras({ dados, unidade, altura = 64, cor = COR, inicio, fim, rotulo, destaque }: { dados: { nome: string; n: number }[]; unidade: string; altura?: number; cor?: string; inicio?: string; fim?: string; rotulo: string; destaque?: number }) {
  const montado = useMontado(), [em, setEm] = React.useState<number | null>(null), maior = Math.max(1, ...dados.map((d) => d.n))
  return (
    <div className="flex flex-1 flex-col">
      <div role="img" aria-label={`${rotulo}: ${dados.reduce((s, d) => s + d.n, 0).toLocaleString("pt-BR")} ${unidade}`} className="flex flex-1 items-end gap-[3px] touch-pan-y" style={{ minHeight: altura }} onPointerLeave={() => setEm(null)}>
        {dados.map((d, i) => (
          <span key={i} onPointerEnter={() => setEm(i)} className="flex h-full min-w-0 flex-1 items-end" style={{ minHeight: altura }}>
            <span className="block w-full rounded-[4px]" style={{ height: montado ? `${d.n ? 10 + (d.n / maior) * 90 : 4}%` : "4%", background: d.n ? cor : "var(--muted-foreground)", opacity: em === i || destaque === i ? 1 : em !== null ? 0.25 : d.n ? 0.35 + (d.n / maior) * 0.65 : 0.25, transition: `height 900ms ${EASE} ${i * 18}ms, opacity 200ms ease` }} />
          </span>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>{inicio ?? dados[0]?.nome}</span><span className="text-foreground">{em !== null ? `${dados[em].nome}, ${dados[em].n.toLocaleString("pt-BR")} ${unidade}` : rotulo}</span><span>{fim ?? dados.at(-1)?.nome}</span>
      </div>
    </div>
  )
}

/** Meia-lua com ponteiro, de 0 a 100. */
export function Medidor({ pct, children }: { pct: number; children: React.ReactNode }) {
  const montado = useMontado(), t = montado ? Math.max(0, Math.min(1, pct / 100)) : 0, len = Math.PI * 62
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <svg width="150" height="86" viewBox="0 0 150 86" aria-hidden>
        <path d="M 13 78 A 62 62 0 0 1 137 78" fill="none" strokeWidth="10" strokeLinecap="round" stroke="var(--muted)" />
        <path d="M 13 78 A 62 62 0 0 1 137 78" fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={len} stroke={t > 0 ? COR : "transparent"} style={{ strokeDashoffset: len * (1 - t), transition: `stroke-dashoffset 900ms ${EASE}` }} />
        <g style={{ transform: `rotate(${-90 + t * 180}deg)`, transformOrigin: "75px 78px", transition: `transform 900ms ${EASE}` }}><line x1="75" y1="78" x2="75" y2="30" strokeWidth="2.5" strokeLinecap="round" stroke="var(--foreground)" /></g>
        <circle cx="75" cy="78" r="5" fill="var(--foreground)" />
      </svg>
      {children}
    </div>
  )
}

/** Marcas redondas do eixo: 0, meio e topo. */
function marcasDe(maior: number, inteiro: boolean, vazio: number) {
  if (maior <= 0) return [0, vazio / 2, vazio]
  const bruto = maior / 2, p = Math.pow(10, Math.floor(Math.log10(bruto))), passo = Math.max(inteiro ? 1 : 0, [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= bruto && (!inteiro || Number.isInteger(k)))!)
  return maior <= passo ? [0, passo] : [0, passo, passo * 2]
}
const curto = (v: number) => new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(v)
type Serie = (number | null)[]
const somar = (l: Serie) => l.reduce<number>((s, v) => s + (v || 0), 0)
/** Linha do período, com a comparação tracejada, eixo, grade e legenda embaixo. Valor null é hora ou dia que ainda não chegou, ou sem dado. */
export function Area({ a, b, nomeA, nomeB, rotulos, altura = 220, formato = (v) => Math.round(v).toLocaleString("pt-BR"), eixo = curto, total, rodape, semTotal, inteiro = true, vazio = 2 }: { /** topo do eixo quando não há nada */ vazio?: number; a: Serie; b?: Serie; nomeA: string; nomeB?: string; rotulos: string[]; altura?: number; formato?: (v: number) => string; eixo?: (v: number) => string; total?: React.ReactNode; rodape?: React.ReactNode; semTotal?: boolean; inteiro?: boolean }) {
  const [em, setEm] = React.useState<number | null>(null), montado = useMontado(), n = Math.max(1, rotulos.length - 1)
  const marcas = marcasDe(Math.max(0, ...a.map((v) => v || 0), ...(b || []).map((v) => v || 0)), inteiro, vazio), topo = marcas.at(-1)!, x = (i: number) => (i / n) * 100, y = (v: number) => 100 - (v / topo) * 100
  // cada trecho com dado vira uma linha; um ponto sozinho aparece como bolinha
  const trechos = (l: Serie) => { const r: number[][] = []; l.forEach((v, i) => { if (v === null) return; const u = r.at(-1); if (u && u.at(-1) === i - 1) u.push(i); else r.push([i]) }); return r }
  const caminho = (l: Serie) => trechos(l).filter((t) => t.length > 1).map((t) => t.map((i, k) => `${k ? "L" : "M"} ${x(i).toFixed(2)} ${y(l[i]!).toFixed(2)}`).join(" ")).join(" "), sozinhos = (l: Serie) => trechos(l).filter((t) => t.length === 1).map((t) => t[0])
  const cada = Math.max(1, Math.ceil(rotulos.length / 8)), vistas = rotulos.map((r, i) => ({ r, i })).filter(({ i }) => i === n || (i % cada === 0 && (!i || n - i >= cada * 0.75)))
  const mover = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); setEm(Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n)))) }
  const va = em === null ? null : a[em] ?? null, vb = em === null || !b ? null : b[em] ?? null
  return (
    <div className="flex flex-1 flex-col">
      {(!semTotal || rodape) && <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">{!semTotal && <p className="text-[20px] font-semibold leading-tight tracking-[-0.02em] tabular-nums">{total ?? formato(somar(a))}</p>}{rodape}</div>}
      <div className="mt-4 grid flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div aria-hidden className="flex flex-col-reverse justify-between text-right text-[11px] tabular-nums text-muted-foreground" style={{ minHeight: altura }}>{marcas.map((m) => <span key={m} className="h-0 -translate-y-2 whitespace-nowrap leading-4">{eixo(m)}</span>)}</div>
        <div className="relative touch-pan-y" role="img" aria-label={`${nomeA}: ${semTotal ? "" : formato(somar(a))}${b ? `. ${nomeB}: ${semTotal ? "" : formato(somar(b))}` : ""}`} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setEm(null)}>
          {marcas.map((m) => <span key={m} aria-hidden className="absolute inset-x-0 h-px bg-border" style={{ top: `${y(m)}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden style={{ clipPath: montado ? "inset(-8px -8px -8px -8px)" : "inset(-8px 100% -8px -8px)", transition: `clip-path 900ms ${EASE}` }}>
            {b && <path d={caminho(b)} fill="none" strokeWidth={1.75} strokeDasharray="1 4" strokeLinecap="round" vectorEffect="non-scaling-stroke" stroke="var(--traco-antes)" />}
            <path d={caminho(a)} fill="none" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" stroke={COR} />
          </svg>
          {([[b || [], "bg-traco-antes"], [a, "bg-traco"]] as [Serie, string][]).flatMap(([l, c]) => sozinhos(l).map((i) => <span key={c + i} aria-hidden className={cn("absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full", c)} style={{ left: `${x(i)}%`, top: `${y(l[i]!)}%` }} />))}
          {em !== null && <>
            <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-foreground/25" style={{ left: `${x(em)}%` }} />
            {([[vb, "bg-traco-antes"], [va, "bg-traco"]] as const).map(([v, c], k) => v !== null && <span key={k} aria-hidden className={cn("pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card", c)} style={{ left: `${x(em)}%`, top: `${y(v)}%` }} />)}
            <div className="pointer-events-none absolute top-1 z-10 min-w-36 rounded-lg border border-border bg-popover px-3 py-2 text-[12px] shadow-lg" style={x(em) > 55 ? { right: `calc(${100 - x(em)}% + 12px)` } : { left: `calc(${x(em)}% + 12px)` }}>
              <p className="mb-1 font-medium">{rotulos[em]}</p>
              {([[nomeA, va, "bg-traco"], ...(b ? [[nomeB || "", vb, "bg-traco-antes"]] : [])] as [string, number | null, string][]).map(([nome, v, c]) => <p key={nome} className="flex items-center gap-2 whitespace-nowrap text-muted-foreground"><span className={cn("size-2 rounded-full", c)} />{nome}<span className="ml-auto pl-3 font-semibold tabular-nums text-foreground">{v === null ? "sem dado" : formato(v)}</span></p>)}
            </div>
          </>}
        </div>
        <span /><div className="relative mt-2 h-4 text-[11px] text-muted-foreground" aria-hidden>{vistas.map(({ r, i }, k) => <span key={i} className={cn("absolute whitespace-nowrap", k % 2 === 1 && vistas.length > 4 && "max-sm:hidden")} style={{ left: `${x(i)}%`, transform: `translateX(-${x(i)}%)` }}>{r}</span>)}</div>
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[12px] text-muted-foreground"><span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-traco" aria-hidden />{nomeA}</span>{b && <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-traco-antes" aria-hidden />{nomeB}</span>}</div>
    </div>
  )
}

/** Tabela de detalhamento: nome com link, valor e a diferença. */
export function Detalhe({ linhas }: { linhas: { nome: string; href?: string; valor: React.ReactNode; delta?: React.ReactNode; forte?: boolean }[] }) {
  return (
    <table className="-mx-1.5 w-[calc(100%+0.75rem)] text-[13px]"><thead className="sr-only"><tr><th>Item</th><th>Valor</th><th>Diferença</th></tr></thead><tbody>{linhas.map((l) => (
      <tr key={l.nome} className="even:bg-muted/70 [&>*:first-child]:rounded-l-lg [&>*:last-child]:rounded-r-lg">
        <th scope="row" className="px-1.5 py-[7px] text-left font-normal">{l.href ? <Link href={l.href} className={cn("text-elo hover:underline", l.forte && "font-semibold")}>{l.nome}</Link> : l.nome}</th>
        <td className="px-1.5 text-right font-semibold tabular-nums">{l.valor}</td><td className="w-14 px-1.5 text-right">{l.delta ?? <Delta agora={null} />}</td>
      </tr>))}</tbody></table>
  )
}
/** Barras deitadas, com a diferença ao lado do número. */
export function Deitadas({ itens, vazio = "Sem dados neste período" }: { itens: { nome: string; n: number; antes?: number | null; texto?: React.ReactNode; href?: string; cor?: string }[]; vazio?: string }) {
  const montado = useMontado(), maior = Math.max(1, ...itens.map((i) => i.n))
  if (!itens.some((i) => i.n)) return <SemDados>{vazio}</SemDados>
  return <ul className="space-y-3.5">{itens.map((i) => (
    <li key={i.nome} className="text-[13px]"><p className="flex items-baseline justify-between gap-3">{i.href ? <Link href={i.href} className="truncate text-elo hover:underline">{i.nome}</Link> : <span className="truncate">{i.nome}</span>}<span className="flex shrink-0 items-baseline gap-2"><b className="font-semibold tabular-nums">{i.texto ?? i.n.toLocaleString("pt-BR")}</b>{i.antes !== undefined && <Delta agora={i.n} antes={i.antes} />}</span></p>
      <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: montado ? `${(i.n / maior) * 100}%` : 0, background: i.cor || COR, transition: `width 800ms ${EASE}` }} /></span></li>))}</ul>
}
export const SemDados = ({ children = "Sem dados neste período" }: { children?: React.ReactNode }) => <p className="grid min-h-40 flex-1 place-items-center px-4 text-center text-[13px] text-muted-foreground">{children}</p>

/** Barra única dividida em partes, com legenda. */
export function Segmentos({ partes, formato = (v) => v.toLocaleString("pt-BR"), colunas = 2 }: { partes: { id: string; nome: string; n: number; cor: string; href?: string }[]; formato?: (v: number) => string; colunas?: 1 | 2 }) {
  const montado = useMontado(), [em, setEm] = React.useState<string | null>(null), total = partes.reduce((s, p) => s + p.n, 0), com = partes.filter((p) => p.n > 0)
  return (
    <div onPointerLeave={() => setEm(null)}>
      <div className="flex h-9 gap-1" aria-hidden>
        {com.length ? com.map((p) => <span key={p.id} onPointerEnter={() => setEm(p.id)} className="min-w-1.5 rounded-[8px]" style={{ flexBasis: montado ? `${(p.n / total) * 100}%` : `${100 / com.length}%`, background: p.cor, opacity: em === null || em === p.id ? 1 : 0.3, transition: `flex-basis 1000ms ${EASE}, opacity 200ms ease` }} />)
          : <span className="flex-1 rounded-[8px] bg-muted" />}
      </div>
      <ul className={cn("mt-4 grid gap-x-4 gap-y-1", colunas === 2 && "grid-cols-2")}>
        {partes.map((p) => {
          const dentro = <><span className="flex min-w-0 items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{ background: p.cor }} aria-hidden /><span className="truncate">{p.nome}</span></span><span className="font-mono tabular-nums text-muted-foreground">{formato(p.n)}</span></>
          return <li key={p.id} onPointerEnter={() => setEm(p.id)}>{p.href ? <Link href={p.href} className="-mx-1.5 flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-[12px] hover:bg-muted/60">{dentro}</Link> : <span className="flex items-center justify-between gap-2 py-1 text-[12px]">{dentro}</span>}</li>
        })}
      </ul>
    </div>
  )
}

/** Linha de lista: ícone ou foto, dois textos e o que vai à direita. */
export function Linha({ inicio, titulo, nota, fim, href, onClick, className }: { inicio?: React.ReactNode; titulo: React.ReactNode; nota?: React.ReactNode; fim?: React.ReactNode; href?: string; onClick?: () => void; className?: string }) {
  const cls = cn("flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors", (href || onClick) && "hover:bg-muted/50", className)
  const dentro = <>{inicio}<span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{titulo}</span>{nota && <span className="block truncate text-[11px] text-muted-foreground">{nota}</span>}</span>{fim}</>
  return href ? <Link href={href} className={cls}>{dentro}</Link> : onClick ? <button type="button" onClick={onClick} className={cls}>{dentro}</button> : <div className={cls}>{dentro}</div>
}
export const Icone = ({ de: I, tom = "neutro" }: { de: React.ElementType; tom?: Tom }) => <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tom === "neutro" ? "bg-muted text-foreground" : TONS[tom])}><I className="size-4" /></span>

/** Tabela que rola sozinha no celular. */
export function Tabela({ colunas, vazio, children }: { colunas: (string | null)[]; vazio?: string; children: React.ReactNode }) {
  const tem = React.Children.toArray(children).length > 0
  if (!tem && vazio) return <Vazio titulo={vazio} />
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <table className="w-full min-w-[560px] text-[13px] [&_td]:border-t [&_td]:border-border [&_td]:py-2.5 [&_td]:pr-4 [&_td:last-child]:pr-0">
        <thead><tr>{colunas.map((c, i) => <th key={i} className="whitespace-nowrap pb-2 pr-4 text-left text-[12px] font-medium text-muted-foreground last:pr-0">{c || <span className="sr-only">Ações</span>}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
