"use client"

import { memo, useCallback, useEffect, useRef, useState } from "react"
import { Ban, Check, CheckCheck, ChevronDown, Clock, Download, FileText, Forward, ImageIcon, Loader2, MapPin, Mic, Pause, Pencil, Phone, PhoneMissed, Play, SmilePlus, Star, UserRound, Video } from "lucide-react"
import { authFetch } from "@/contexts/auth-context"
import { hora } from "@/lib/datas"
import { baixar } from "@/lib/formato"
import { MARCA, type Extra } from "@/lib/wa-contatos"
import { cn } from "@/lib/utils"

export type Msg = { id: string; direction: "in" | "out"; body: string; status: string; created_at: string; wa_message_id?: string | null; edited_at?: string | null; deleted?: boolean; extra?: Extra; antiga?: boolean }

/** Endereços viram links e *negrito*, _itálico_ e ~riscado~ aparecem como no celular. Tudo é texto: nada vira HTML. */
export function Texto({ children, nomes }: { children: string; nomes?: Map<string, string> }) {
  const t = nomes?.size ? children.replace(/@(\d{8,20})/g, (a, n) => (nomes.has(n) ? `@${nomes.get(n)}` : a)) : children
  return <>{t.split(/(https?:\/\/[^\s<>"']+|\*[^*\n]+\*|(?<![\p{L}\d])_[^_\n]+_(?![\p{L}\d])|~[^~\n]+~)/gu).map((p, i) => {
    if (i % 2 === 0) return p
    if (/^https?:/.test(p)) { const fim = /[.,;:!?)]+$/.exec(p)?.[0] || "", u = fim ? p.slice(0, -fim.length) : p; return <span key={i}><a href={u} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-[var(--wa-link,currentColor)] underline underline-offset-2">{u}</a>{fim}</span> }
    const d = p.slice(1, -1)
    return p[0] === "*" ? <strong key={i}>{d}</strong> : p[0] === "_" ? <em key={i}>{d}</em> : <s key={i}>{d}</s>
  })}</>
}


// Uma foto ou áudio e um vídeo por vez: cada arquivo passa pelo aparelho da pessoa.
const vagas = { leve: 2, pesado: 1 }, espera = { leve: [] as (() => void)[], pesado: [] as (() => void)[] }, prontos = new Map<string, { url: string; nome: string; mime: string }>()
async function buscarArquivo(id: string, faixa: "leve" | "pesado") {
  const ja = prontos.get(id)
  if (ja) return ja
  if (vagas[faixa] > 0) vagas[faixa]--; else await new Promise<void>((ok) => espera[faixa].push(ok))
  try {
    const r = await authFetch(`/api/whatsapp/midia?id=${id}`)
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Não foi possível abrir.")
    const b = await r.blob(), nome = decodeURIComponent(/filename\*=UTF-8''([^;]+)/.exec(r.headers.get("content-disposition") || "")?.[1] || "arquivo"), x = { url: URL.createObjectURL(b), nome, mime: b.type }
    prontos.set(id, x)
    if (prontos.size > 60) { const [k, v] = prontos.entries().next().value!; URL.revokeObjectURL(v.url); prontos.delete(k) }
    return x
  } finally { const f = espera[faixa].shift(); if (f) f(); else vagas[faixa]++ }
}
const tempo = (s?: number) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}` : "")
const peso = (b?: number) => (b ? (b > 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`) : "")
const ANTES = "De antes desta conexão. Abra no celular."

/** Áudio com barra, tempo e velocidade. */
function Som({ url, segundos, pedir, estado }: { url?: string; segundos?: number; pedir: () => void; estado: string }) {
  const a = useRef<HTMLAudioElement>(null), [toca, setToca] = useState(false), [t, setT] = useState(0), [total, setTotal] = useState(segundos || 0), [v, setV] = useState(1), quer = useRef(false)
  useEffect(() => { if (url && quer.current) { quer.current = false; a.current?.play().catch(() => {}) } }, [url])
  return (
    <span className="flex w-60 max-w-full items-center gap-2.5 py-1">
      {url && <audio ref={a} src={url} preload="metadata" onPlay={() => setToca(true)} onPause={() => setToca(false)} onEnded={() => setT(0)} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onLoadedMetadata={(e) => { if (isFinite(e.currentTarget.duration)) setTotal(e.currentTarget.duration) }} />}
      <button type="button" aria-label={toca ? "Pausar o áudio" : "Ouvir o áudio"} disabled={estado === "indo"} onClick={() => { if (!url) { quer.current = true; pedir() } else if (toca) a.current?.pause(); else a.current?.play().catch(() => {}) }} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-foreground/10">{estado === "indo" ? <Loader2 className="size-5 animate-spin" /> : toca ? <Pause className="size-5 fill-current" /> : <Play className="size-5 fill-current" />}</button>
      <span className="min-w-0 flex-1"><input type="range" aria-label="Posição do áudio" min={0} max={total || 1} step={0.1} value={t} disabled={!url} onChange={(e) => { if (a.current) a.current.currentTime = Number(e.target.value) }} className="block h-4 w-full accent-[var(--wa-lida)]" /><span className="block font-mono text-[10px] opacity-60">{estado && estado !== "indo" ? estado : tempo(t || total) || "áudio"}</span></span>
      {toca || v !== 1 ? <button type="button" aria-label="Velocidade" onClick={() => { const n = v === 1 ? 1.5 : v === 1.5 ? 2 : 1; setV(n); if (a.current) a.current.playbackRate = n }} className="rounded-full bg-foreground/10 px-2 py-0.5 font-mono text-[10px]">{v}x</button> : <Mic className="size-4 shrink-0 opacity-50" aria-hidden />}
    </span>
  )
}

export function Midia({ m, tipo, legenda, onAmpliar, quadrada }: { m: Msg; tipo: string; legenda: string; onAmpliar: (url: string) => void; quadrada?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), [arq, setArq] = useState(prontos.get(m.id) || null), [estado, setEstado] = useState<"" | "indo" | string>(""), figura = tipo === "imagem" || tipo === "figurinha", video = tipo === "vídeo", existe = !!m.wa_message_id && !m.antiga
  const abrir = useCallback(async () => { setEstado("indo"); try { const x = await buscarArquivo(m.id, video ? "pesado" : "leve"); setArq(x); setEstado(""); return x } catch (e: any) { setEstado(e.message || "Não foi possível abrir."); return null } }, [m.id, video])
  // foto, figurinha e vídeo de até 16 MB carregam ao aparecer; o resto espera o toque
  const sozinho = figura || (video && !quadrada && (m.extra?.b || 0) <= 16 * 1048576)
  useEffect(() => {
    const el = ref.current
    if (!sozinho || arq || !existe || !el) return
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) { o.disconnect(); abrir() } }, { rootMargin: "200px" })
    o.observe(el)
    return () => o.disconnect()
  }, [sozinho, arq, existe, abrir])
  const erro = m.antiga ? ANTES : estado && estado !== "indo" ? estado : "", indo = estado === "indo"

  if (figura) return (
    <div ref={ref} className="min-h-10">
      {arq ? <button type="button" onClick={() => onAmpliar(arq.url)} aria-label="Ver a imagem inteira" className="block">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={arq.url} alt={legenda || "Imagem da conversa"} className={cn("object-cover", quadrada ? "aspect-square w-full rounded-lg" : tipo === "figurinha" ? "size-36 object-contain" : "max-h-80 min-w-32 max-w-full rounded-md sm:max-w-[330px]")} /></button>
        : <button type="button" onClick={abrir} disabled={indo || !existe} className={cn("grid place-items-center gap-1 rounded-md bg-[var(--wa-cava)] p-3 text-center text-xs", quadrada ? "aspect-square w-full" : tipo === "figurinha" ? "size-36" : "h-40 w-64 max-w-full")}>{indo ? <Loader2 className="size-5 animate-spin" /> : <ImageIcon className="size-5 opacity-60" />}<span className="opacity-80">{erro || (existe ? "" : "Imagem")}</span></button>}
    </div>
  )
  if (video) return (
    <div ref={ref}>
      {arq ? <video controls playsInline preload="metadata" src={`${arq.url}#t=0.1`} aria-label={legenda || "Vídeo da conversa"} className={cn("rounded-md bg-black", quadrada ? "aspect-square w-full object-cover" : "max-h-96 w-[330px] max-w-full")} />
        : <button type="button" onClick={abrir} disabled={indo || !existe} aria-label={indo ? "Carregando o vídeo" : "Ver o vídeo"} className={cn("relative grid place-items-center gap-2 rounded-md bg-[var(--wa-cava)] p-4 text-center text-xs", quadrada ? "aspect-square w-full" : "h-48 w-[330px] max-w-full")}>
          <span className="grid size-14 place-items-center rounded-full bg-black/50 text-white">{indo ? <Loader2 className="size-6 animate-spin" /> : m.antiga ? <Video className="size-6 opacity-60" /> : <Play className="size-6 fill-current" />}</span>
          {!quadrada && <span className="opacity-80">{erro || (indo ? "Trazendo o vídeo do aparelho" : existe ? "Tocar" : "Enviado pelo painel")}</span>}
          {(m.extra?.s || m.extra?.b) && <span className="absolute bottom-2 left-2 flex items-center gap-1 font-mono text-[11px]"><Video className="size-3.5" />{[tempo(m.extra.s), peso(m.extra.b)].filter(Boolean).join(" · ")}</span>}
        </button>}
    </div>
  )
  if (tipo === "áudio" && existe) return <Som url={arq?.url} segundos={m.extra?.s} pedir={abrir} estado={estado} />
  const doc = tipo === "documento"
  return (
    <button type="button" disabled={indo || !existe} onClick={async () => { const x = arq || (await abrir()); if (doc && x) baixar(legenda || x.nome, await (await fetch(x.url)).blob()) }} className="flex min-w-52 max-w-full items-center gap-3 rounded-md bg-[var(--wa-cava)] px-3 py-2.5 text-left">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-foreground/10">{indo ? <Loader2 className="size-4 animate-spin" /> : doc ? <FileText className="size-4" /> : <Mic className="size-4" />}</span>
      <span className="min-w-0"><span className="block truncate text-[13px] font-medium">{doc ? legenda || "Documento" : "Áudio"}</span><span className="block text-[11px] opacity-75">{erro || (existe ? [peso(m.extra?.b), "toque para baixar"].filter(Boolean).join(", ") : "Enviado pelo painel")}</span></span>
      {doc && existe && <Download className="ml-auto size-4 shrink-0 opacity-70" />}
    </button>
  )
}

export const Recibo = ({ status, className }: { status: string; className?: string }) => {
  const [I, nome, cls] = status === "read" ? [CheckCheck, "Recebida e lida", "text-[var(--wa-lida,#53bdeb)]"] as const : status === "delivered" ? [CheckCheck, "Recebida, ainda não lida", ""] as const : status === "sending" ? [Clock, "Enviando", ""] as const : [Check, "Enviada, ainda não recebida", ""] as const
  return status === "failed" ? <span className="rounded bg-red-950 px-1 text-[10px] font-semibold text-red-100">não saiu</span> : <span title={nome} className={cn("shrink-0", cls, className)}><I className="size-4" aria-hidden /><span className="sr-only">{nome}</span></span>
}

const CORES = ["#7dd3a8", "#f0a878", "#8cb8f0", "#e3a0d0", "#d8c06a", "#7fd0d6", "#c3a5f5", "#ef9a9a"]
export const corDe = (s: string) => CORES[[...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 3) % CORES.length]
const ICONE: Record<string, React.ElementType> = { imagem: ImageIcon, vídeo: Video, áudio: Mic, documento: FileText, localização: MapPin, contato: UserRound, ligação: Phone }
const NOMES: Record<string, string> = { imagem: "Foto", vídeo: "Vídeo", áudio: "Áudio", figurinha: "Figurinha", documento: "Documento", localização: "Localização", contato: "Contato", enquete: "Enquete", ligação: "Ligação" }
/** Uma linha com ícone no lugar da marca: usada na lista, na citação e na busca. Em grupo o texto começa com o nome de quem falou. */
export function Resumo({ texto }: { texto: string }) {
  const x = /^([^:[\]]{1,40}: )?\[([\p{L}]+)\] ?([\s\S]*)$/u.exec(texto), I = x && ICONE[x[2]]
  return x && NOMES[x[2]] ? <>{x[1]}{I && <I className="mr-1 inline size-3.5 -translate-y-px" aria-hidden />}{x[2] === "ligação" ? `Ligação ${x[3]}` : x[3] || NOMES[x[2]]}</> : <>{texto}</>
}

/** O WhatsApp aceita mudar um texto seu até 15 minutos depois do envio. */
export const PRAZO_EDICAO = 15 * 60000
export const editavel = (m: Msg) => m.direction === "out" && !m.deleted && !!m.wa_message_id && !MARCA.test(m.body || "") && m.status !== "failed" && !m.wa_message_id.startsWith("ig_")
export const doCanal = (m: Msg) => /^(tg|ig)_/.test(m.wa_message_id || "")
export const noPrazo = (m: Msg) => Date.now() - +new Date(m.created_at) < (doCanal(m) ? 47 * 3600000 : PRAZO_EDICAO)
export type AcoesBalao = { editar: (m: Msg) => void; menu: (m: Msg, r: DOMRect) => void; reagir: (m: Msg, r: DOMRect) => void; encaminhar: (m: Msg) => void; ampliar: (url: string) => void; ir: (waId: string) => void; conversar: (fone: string) => void }
export const Balao = memo(function Balao({ m, primeira, grupo, achada, nomes, acoes }: { m: Msg; primeira: boolean; grupo: boolean; achada: boolean; nomes?: Map<string, string>; acoes: AcoesBalao }) {
  const saiu = m.direction === "out", x = m.extra || {}, tipo = MARCA.exec(m.body || "")?.[1], resto = tipo ? m.body.replace(MARCA, "") : m.body, provisoria = m.id.startsWith("tmp"), midia = !!tipo && ["imagem", "figurinha", "vídeo", "áudio", "documento"].includes(tipo)
  const lado = "grid size-7 shrink-0 place-items-center rounded-full bg-[var(--wa-entra)] text-muted-foreground hover:text-foreground", nu = tipo === "figurinha" && !m.deleted && !!m.wa_message_id && !m.antiga
  // no celular, segurar o dedo abre as opções (o iPhone não avisa isso como clique direito)
  const dedo = useRef<ReturnType<typeof setTimeout> | null>(null), solta = () => { if (dedo.current) clearTimeout(dedo.current); dedo.current = null }
  const toque = m.deleted || provisoria ? {} : { onTouchStart: (e: React.TouchEvent) => { const { clientX: a, clientY: b } = e.touches[0]; solta(); dedo.current = setTimeout(() => acoes.menu(m, new DOMRect(a, b, 0, 0)), 480) }, onTouchMove: solta, onTouchEnd: solta, onTouchCancel: solta }
  const reacoes = [...new Set((x.r || []).map((r) => r.e))]
  return (
    <div id={`m-${m.id}`} className={cn("group flex items-center gap-1.5 px-1", saiu ? "justify-end" : "flex-row-reverse justify-end", primeira && "pt-1.5", reacoes.length && "mb-5")}>
      {!m.deleted && !provisoria && (
        <div className="flex gap-1 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:hidden">
          {["imagem", "vídeo", "documento"].includes(tipo || "") && !m.antiga && <button type="button" aria-label="Encaminhar" title="Encaminhar" onClick={() => acoes.encaminhar(m)} className={lado}><Forward className="size-4" /></button>}
          {editavel(m) && noPrazo(m) && <button type="button" aria-label="Editar" title="Editar" onClick={() => acoes.editar(m)} className={lado}><Pencil className="size-3.5" /></button>}
          {m.wa_message_id && !doCanal(m) && <button type="button" aria-label="Reagir" title="Reagir" onClick={(e) => acoes.reagir(m, e.currentTarget.getBoundingClientRect())} className={lado}><SmilePlus className="size-4" /></button>}
        </div>
      )}
      <div {...toque} onContextMenu={(e) => { if (m.deleted || provisoria) return; e.preventDefault(); acoes.menu(m, new DOMRect(e.clientX, e.clientY, 0, 0)) }}
        className={cn("relative max-w-[86%] pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none] rounded-lg px-2 py-1.5 text-[14.2px] leading-[19px] shadow-[0_1px_0.5px_rgb(0_0_0/25%)] sm:max-w-[65%]", nu ? "shadow-none" : saiu ? "bg-[var(--wa-sai)]" : "bg-[var(--wa-entra)]", primeira && !nu && (saiu ? "rounded-tr-none" : "rounded-tl-none"), achada && "zf-achada")}>
        {primeira && !nu && <svg aria-hidden viewBox="0 0 8 12" className={cn("absolute top-0 h-3 w-2", saiu ? "-right-2 text-[var(--wa-sai)]" : "-left-2 -scale-x-100 text-[var(--wa-entra)]")}><path d="M0 0h6.6c1.2 0 1.8 1.3 1 2.2L0 12Z" fill="currentColor" /></svg>}
        {!m.deleted && !provisoria && <button type="button" aria-label="Opções da mensagem" onClick={(e) => acoes.menu(m, e.currentTarget.getBoundingClientRect())} className={cn("absolute right-0.5 top-0.5 z-[1] grid size-7 place-items-center rounded-full opacity-0 transition focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:pointer-events-none pointer-coarse:!opacity-0", saiu ? "bg-[var(--wa-sai)]" : "bg-[var(--wa-entra)]")}><ChevronDown className="size-4" /></button>}
        {m.deleted ? <p className="flex items-center gap-1.5 pr-10 italic text-foreground/55"><Ban className="size-4" /> {saiu ? "Você apagou esta mensagem" : "Mensagem apagada"}</p> : <>
          {grupo && !saiu && primeira && (x.n || x.p) && <p className="truncate pr-6 text-[12.8px] font-medium" style={{ color: `light-dark(color-mix(in oklch, ${corDe(x.p || x.n || "")} 55%, #000), ${corDe(x.p || x.n || "")})` }}>{x.n || `Participante ${String(x.p).replace(/\D/g, "").slice(-4)}`}</p>}
          {x.f && <p className="flex items-center gap-1 text-[11.5px] italic text-foreground/55"><Forward className="size-3" /> Encaminhada</p>}
          {x.q && <button type="button" onClick={() => acoes.ir(x.q!.id)} className="mb-1 block w-full min-w-40 rounded-md border-l-4 border-[var(--wa-link)] bg-[var(--wa-cava)] px-2.5 py-1.5 text-left text-[12.5px]"><span className="block truncate font-medium text-[var(--wa-link)]">{x.q.n || "Mensagem"}</span><span className="line-clamp-2 text-foreground/65"><Resumo texto={x.q.t || "Mensagem"} /></span></button>}
          {midia && <Midia m={m} tipo={tipo!} legenda={resto} onAmpliar={acoes.ampliar} />}
          {tipo === "localização" && (x.g ? <a href={`https://www.google.com/maps?q=${x.g[0]},${x.g[1]}`} target="_blank" rel="noopener noreferrer" className="flex min-w-52 items-center gap-3 rounded-md bg-[var(--wa-cava)] px-3 py-3"><MapPin className="size-5 text-[var(--wa-link)]" /><span><span className="block font-medium">{resto || "Localização"}</span><span className="text-[12px] text-foreground/60">Abrir no mapa</span></span></a> : <p className="flex items-center gap-2"><MapPin className="size-4" /> Localização. Abra no celular.</p>)}
          {tipo === "contato" && <div className="min-w-52"><p className="flex items-center gap-3 py-1"><span className="grid size-9 place-items-center rounded-full bg-foreground/10"><UserRound className="size-4" /></span><span className="font-medium">{resto || "Contato"}</span></p>{x.c && <button type="button" onClick={() => acoes.conversar(x.c!)} className="mt-1 w-full border-t border-foreground/10 pt-2 text-center text-[13px] font-medium text-[var(--wa-link)]">Conversar</button>}</div>}
          {tipo === "enquete" && <div className="min-w-56"><p className="font-medium">{resto}</p><ul className="mt-2 space-y-1.5">{(x.o || []).map((o, i) => <li key={i} className="flex items-center gap-2.5"><span className="size-4 rounded-full border border-foreground/40" />{o}</li>)}</ul><p className="mt-2 text-[12px] text-foreground/55">Os votos aparecem no celular.</p></div>}
          {tipo === "ligação" && <p className="flex items-center gap-3 py-0.5 pr-12"><span className={cn("grid size-9 place-items-center rounded-full bg-foreground/10", /perdida/.test(resto) && "text-red-400")}>{/perdida/.test(resto) ? <PhoneMissed className="size-4" /> : /vídeo/.test(resto) ? <Video className="size-4" /> : <Phone className="size-4" />}</span><span><span className="block font-medium">Ligação {resto}</span><span className="text-[12px] text-foreground/60">{/recusada|perdida/.test(resto) ? "Retorne pelo celular" : "Veja no celular"}</span></span></p>}
          {resto && (!tipo || (midia && tipo !== "documento")) && <p dir="auto" className={cn("whitespace-pre-wrap [overflow-wrap:anywhere]", tipo && "mt-1.5")}><Texto nomes={nomes}>{resto}</Texto><span aria-hidden className={cn("inline-block h-1", saiu ? "w-[74px]" : "w-[50px]", m.edited_at && "w-[120px]", x.e && "w-[96px]")} /></p>}
        </>}
        <p className={cn("flex items-center justify-end gap-1 text-[11px] leading-4 text-foreground/60", !m.deleted && resto && (!tipo || (midia && tipo !== "documento")) ? "absolute bottom-1 right-2" : "mt-0.5", nu && "ml-auto w-fit rounded-full bg-[var(--wa-entra)] px-2")}>{x.e && <Star className="size-3 fill-current" aria-label="Com estrela" />}{m.edited_at && !m.deleted && <span>Editada</span>}{hora(m.created_at)}{saiu && !m.deleted && <Recibo status={m.status} />}</p>
        {reacoes.length > 0 && !m.deleted && <button type="button" onClick={(e) => acoes.reagir(m, e.currentTarget.getBoundingClientRect())} aria-label={`Reações: ${reacoes.join(" ")}`} className={cn("absolute -bottom-5 flex items-center gap-0.5 rounded-full border-2 border-[var(--wa-fundo)] bg-[var(--wa-entra)] px-1.5 py-0.5 text-[13px] leading-none", saiu ? "right-1" : "left-1")}>{reacoes.slice(0, 4).join("")}{(x.r || []).length > 1 && <span className="ml-0.5 text-[11px] text-foreground/65">{x.r!.length}</span>}</button>}
      </div>
    </div>
  )
})
