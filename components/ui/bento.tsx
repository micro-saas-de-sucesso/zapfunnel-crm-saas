"use client"

// Peças do painel: blocos arredondados, números em fonte mono e gráficos em SVG puro.
import * as React from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"

export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"
export const COR = "var(--primary)", COR2 = "var(--lilas)"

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

export function Tile({ titulo, nota, acao, className, semMargem, children }: { titulo?: React.ReactNode; nota?: React.ReactNode; acao?: React.ReactNode; className?: string; semMargem?: boolean; children?: React.ReactNode }) {
  return (
    <section className={cn("relative flex min-w-0 flex-col overflow-hidden rounded-[26px] border border-border bg-card p-5 text-card-foreground", className)}>
      {(titulo || acao) && (
        <header className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-2", !semMargem && "mb-4")}>
          <div className="min-w-0">{titulo && <h2 className="text-[13px] font-medium text-muted-foreground">{titulo}</h2>}{nota && <p className="mt-0.5 text-[12px] text-muted-foreground/80">{nota}</p>}</div>
          {acao}
        </header>
      )}
      {children}
    </section>
  )
}

export function Pills<T extends string | number>({ valor, opcoes, onChange, rotulo, className }: { valor: T; opcoes: readonly { id: T; nome: string; n?: number }[]; onChange: (v: T) => void; rotulo: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className={cn("inline-flex max-w-full overflow-x-auto rounded-full border border-border p-0.5 [scrollbar-width:none]", className)}>
      {opcoes.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === valor} onClick={() => onChange(o.id)}
          className={cn("shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-2", o.id === valor ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>
          {o.nome}{o.n !== undefined && <span className="ml-1 tabular-nums opacity-60">{o.n}</span>}
        </button>
      ))}
    </div>
  )
}

const TONS = { verde: "bg-primary/15 text-primary", lilas: "bg-lilas/15 text-lilas", ambar: "bg-amber-400/15 text-amber-300", vermelho: "bg-destructive/15 text-destructive", neutro: "bg-muted text-muted-foreground" }
export type Tom = keyof typeof TONS
export const Selo = ({ tom = "neutro", className, children }: { tom?: Tom; className?: string; children: React.ReactNode }) => <span className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold", TONS[tom], className)}>{children}</span>

/** Um número com rótulo. */
export function Numero({ rotulo, valor, nota, tom, className, href }: { rotulo: string; valor: React.ReactNode; nota?: React.ReactNode; tom?: Tom; className?: string; href?: string }) {
  const dentro = <>
    <h2 className="text-[13px] font-medium text-muted-foreground">{rotulo}</h2>
    <p className={cn("mt-4 break-words font-mono text-[20px] font-semibold leading-none tracking-[-0.05em] tabular-nums sm:text-[26px] sm:tracking-[-0.04em]", tom === "verde" && "text-primary", tom === "vermelho" && "text-destructive", tom === "ambar" && "text-amber-300")}>{valor}</p>
    {nota && <p className="mt-2 text-[12px] text-muted-foreground">{nota}</p>}
  </>
  const cls = cn("block min-w-0 rounded-[26px] border border-border bg-card p-4 sm:p-5", className)
  return href ? <Link data-numero href={href} className={cn(cls, "transition-colors hover:border-foreground/20")}>{dentro}</Link> : <section data-numero className={cls}>{dentro}</section>
}

export const Carregando = ({ altura = 160 }: { altura?: number }) => <div role="status" aria-label="Carregando" className="animate-pulse rounded-[26px] bg-muted/60" style={{ height: altura }} />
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
      <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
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

function suave(p: (readonly [number, number])[]) {
  return p.map(([x, y], i) => { if (!i) return `M ${x.toFixed(1)} ${y.toFixed(1)}`; const [px, py] = p[i - 1], m = (px + x) / 2; return `C ${m.toFixed(1)} ${py.toFixed(1)}, ${m.toFixed(1)} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}` }).join(" ")
}
/** Linha suave com área e uma segunda linha tracejada para comparar. */
export function Area({ a, b, nomeA, nomeB, rotulos, altura = 220, formato = (v) => v.toLocaleString("pt-BR"), rodape }: { a: number[]; b?: number[]; nomeA: string; nomeB?: string; rotulos: string[]; altura?: number; formato?: (v: number) => string; rodape?: React.ReactNode }) {
  const uid = React.useId().replace(/:/g, ""), [em, setEm] = React.useState<number | null>(null), montado = useMontado(), W = 640, H = 220
  const alto = Math.max(1, ...a, ...(b || [])), y = (v: number) => H - 14 - (v / alto) * (H - 34), x = (i: number) => (a.length > 1 ? (i / (a.length - 1)) * W : W / 2)
  const pa = a.map((v, i) => [x(i), y(v)] as const), pb = (b || []).map((v, i) => [x(i), y(v)] as const), la = suave(pa)
  const i = Math.min(em ?? a.length - 1, a.length - 1), left = `${(pa[i]?.[0] || 0) / W * 100}%`, marcas = a.length <= 8 ? rotulos : rotulos.filter((_, k) => k % Math.ceil(a.length / 6) === 0)
  return (
    <>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <div><p className="flex items-center gap-2 text-[12px] text-muted-foreground"><span className="h-[3px] w-4 rounded-full bg-primary" aria-hidden />{nomeA}{em !== null && `, ${rotulos[i]}`}</p><p className="mt-1 font-mono text-[22px] font-semibold tabular-nums">{formato(em === null ? a.reduce((s, v) => s + v, 0) : a[i] || 0)}</p></div>
        {b && <div><p className="flex items-center gap-2 text-[12px] text-muted-foreground"><span className="h-0 w-4 border-t-2 border-dashed border-muted-foreground" aria-hidden />{nomeB}</p><p className="mt-1 font-mono text-[22px] font-semibold tabular-nums text-muted-foreground">{formato(em === null ? b.reduce((s, v) => s + v, 0) : b[i] || 0)}</p></div>}
        {rodape && <div className="ml-auto">{rodape}</div>}
      </div>
      <div className="relative mt-4 flex-1 touch-pan-y" style={{ minHeight: altura }} role="img" aria-label={`${nomeA}: ${formato(a.reduce((s, v) => s + v, 0))}`} onPointerLeave={() => setEm(null)}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setEm(Math.max(0, Math.min(a.length - 1, Math.round(((e.clientX - r.left) / r.width) * (a.length - 1))))) }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          <defs><linearGradient id={uid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={COR} stopOpacity=".28" /><stop offset="1" stopColor={COR} stopOpacity="0" /></linearGradient></defs>
          {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} vectorEffect="non-scaling-stroke" strokeDasharray="1 5" stroke="var(--border)" />)}
          <path d={`${la} L ${W} ${H} L 0 ${H} Z`} fill={`url(#${uid})`} style={{ opacity: montado ? 1 : 0, transition: "opacity 900ms ease 400ms" }} />
          {b && <path d={suave(pb)} fill="none" strokeWidth={1.5} strokeDasharray="4 5" vectorEffect="non-scaling-stroke" stroke="var(--muted-foreground)" />}
          <path key={a.length} d={la} fill="none" strokeWidth={2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" stroke={COR} />
        </svg>
        <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-border" style={{ left, opacity: em !== null ? 1 : 0 }} />
        <span aria-hidden className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-card bg-primary" style={{ left, top: `${(pa[i]?.[1] || 0) / H * 100}%` }} />
      </div>
      <div className="mt-3 flex justify-between font-mono text-[11px] text-muted-foreground" aria-hidden>{marcas.map((r, k) => <span key={k}>{r}</span>)}</div>
    </>
  )
}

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
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full min-w-[560px] text-[13px] [&_td]:border-t [&_td]:border-border [&_td]:py-2.5 [&_td]:pr-4 [&_td:last-child]:pr-0">
        <thead><tr>{colunas.map((c, i) => <th key={i} className="whitespace-nowrap pb-2 pr-4 text-left text-[11px] font-medium text-muted-foreground last:pr-0">{c || <span className="sr-only">Ações</span>}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
