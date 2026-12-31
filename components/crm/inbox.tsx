"use client"

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Archive, ArchiveRestore, ArrowDown, ArrowLeft, BellOff, BellRing, Ban, ChevronDown, CircleDashed, Copy, Eraser, Forward, Heart, HeartOff, KanbanSquare, Mail, MailOpen, MessageCircle, MessageSquarePlus, MoreVertical, PanelRight, Pencil, Phone, Pin, PinOff, RefreshCw, Reply, Search, Star, StarOff, Trash2, UsersRound, WifiOff, X } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { Girando, Vazio } from "@/components/ui/bento"
import { limparAvisos } from "@/hooks/use-avisos"
import { useSincronia } from "@/hooks/use-sincronia"
import { dia, quando } from "@/lib/datas"
import { contatoDe, telefone, nomeDe } from "@/lib/formato"
import { MARCA } from "@/lib/wa-contatos"
import { cn } from "@/lib/utils"
import { Escrever } from "./escrever"
import { Ficha, type ContatoFicha } from "./ficha"
import { Foto } from "./foto"
import { REACOES, Emojis } from "./emojis"
import { Flutua, ItemMenu } from "./flutua"
import { Encaminhar, mandarJson, NovaConversa, NovoStatus } from "./janelas-conversa"
import { Balao, doCanal, editavel, noPrazo, Recibo, Resumo, type AcoesBalao, type Msg } from "./mensagem"
import { Bloqueio, Galeria, ListaGeral, PainelGrupo, type DadosGrupo, type ItemGeral } from "./painel-conversa"

type Conv = { id: string; last_message: string; last_message_at: string; unread: number; status: string; digitando?: boolean; grupo?: boolean; recibo?: string | null; fixa?: boolean; muda?: boolean; favorita?: boolean; bloqueado?: boolean; antiga?: boolean; contact: ContatoFicha }
type Detalhe = { contato: ContatoFicha; bloqueado: boolean; status: string; typing: boolean; tem_mais: boolean; lead: any; grupo: boolean; pref: { fixa: boolean; muda: boolean; favorita: boolean } }
type Filtro = "todas" | "novas" | "favoritas" | "grupos" | "arquivadas" | "bloqueados" | "ligacoes" | "estrelas" | `#${string}`
type Janelinha = { qual: "mensagem" | "reagir" | "emoji" | "lista" | "conversa" | "geral"; r: DOMRect; m?: Msg; c?: Conv }
const GERAIS = ["ligacoes", "estrelas"]
const JUNTO = 5 * 60000
const simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

export function Inbox() {
  const router = useRouter(), params = useSearchParams(), pedida = params.get("c"), contato = params.get("contato")
  const [convs, setConvs] = useState<Conv[] | null>(null), [falhou, setFalhou] = useState(false), [filtro, setFiltro] = useState<Filtro>("todas"), [q, setQ] = useState("")
  const [aberta, setAberta] = useState<string | null>(null), [msgs, setMsgs] = useState<Msg[] | null>(null), [det, setDet] = useState<Detalhe | null>(null)
  const [editando, setEditando] = useState<Msg | null>(null), [citada, setCitada] = useState<Msg | null>(null), [menu, setMenu] = useState<Janelinha | null>(null), [arquivo, setArquivo] = useState<File | null>(null), [ficha, setFicha] = useState(false), [ampliada, setAmpliada] = useState(""), [longe, setLonge] = useState(false), [subindo, setSubindo] = useState(false), [sobre, setSobre] = useState(false)
  const [nova, setNova] = useState<"" | "conversa" | "grupo" | "status">(""), [encaminhar, setEncaminhar] = useState<Msg | null>(null), [achada, setAchada] = useState(""), [grupos, setGrupos] = useState<Record<string, DadosGrupo | "erro">>({}), [geral, setGeral] = useState<ItemGeral[] | null>(null), [achadas, setAchadas] = useState<ItemGeral[] | null>(null)
  const [noArquivo, setNoArquivo] = useState(0), [lido, setLido] = useState<string | null>(null), [verAntigas, setVerAntigas] = useState(false)
  const [procura, setProcura] = useState<string | null>(null), [resultados, setResultados] = useState<Msg[] | null>(null), convsRef = useRef<Conv[]>([])
  const atual = useRef<string | null>(null), qual = useRef<Filtro>("todas"), caixa = useRef<HTMLDivElement>(null), colado = useRef(true), manter = useRef<number | null>(null), msgsRef = useRef<Msg[] | null>(null)
  msgsRef.current = msgs

  const listar = useCallback(async () => {
    const f = qual.current
    if (GERAIS.includes(f)) { const r = await authFetch(`/api/conversations?geral=${f}`).catch(() => null), d = r?.ok ? await r.json() : null; if (qual.current === f && d) setGeral(d.itens || []); return }
    const r = await authFetch(`/api/conversations${f === "arquivadas" ? "?arquivadas=1" : ""}`).catch(() => null)
    if (qual.current !== f) return
    if (r?.ok) { const d = await r.json(); if (qual.current !== f) return; setConvs(d.conversations || []); setLido(d.aparelho_lido || null); if (f !== "arquivadas") setNoArquivo(d.arquivadas || 0); setFalhou(false) } else setFalhou(true)
  }, [])
  const { numeros, andamento, sincronizar } = useSincronia(listar)
  // os subitens do menu abrem a tela já filtrada
  const filtroPedido = params.get("filtro")
  useEffect(() => { if (["novas", "favoritas", "arquivadas"].includes(filtroPedido || "")) setFiltro(filtroPedido as Filtro) }, [filtroPedido])
  useEffect(() => { const antes = qual.current; qual.current = filtro; setGeral(null); if ((antes === "arquivadas") !== (filtro === "arquivadas")) setConvs(null); listar() }, [filtro, listar])
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) listar() }, 10000); return () => clearInterval(t) }, [listar])

  // o que foi apagado, arquivado ou bloqueado no celular aparece aqui sem precisar pedir
  const ligado = numeros?.find((x) => x.status === "connected")?.id
  useEffect(() => {
    if (!ligado) return
    let vale = true
    const conferir = async () => { if (document.hidden) return; const d = await mandarJson("/api/whatsapp/aparelho", { id: ligado, acao: "conferir" }, "PATCH").catch(() => null); if (vale && d?.leu) listar() }
    conferir(); const t = setInterval(conferir, 180000)
    return () => { vale = false; clearInterval(t) }
  }, [ligado, listar])

  convsRef.current = convs || []
  // com texto na busca, procura também dentro das mensagens
  useEffect(() => {
    const t = q.trim(); setAchadas(null)
    if (t.length < 3) return
    const e = setTimeout(async () => { const r = await authFetch(`/api/conversations?geral=busca&q=${encodeURIComponent(t)}`).catch(() => null); setAchadas(r?.ok ? (await r.json()).itens || [] : []) }, 400)
    return () => clearTimeout(e)
  }, [q])
  useEffect(() => {
    const t = (procura || "").trim(); setResultados(null)
    if (!aberta || t.length < 2) return
    const e = setTimeout(async () => { const r = await authFetch(`/api/conversations?id=${aberta}&busca=${encodeURIComponent(t)}`).catch(() => null); setResultados(r?.ok ? (await r.json()).messages || [] : []) }, 350)
    return () => clearTimeout(e)
  }, [procura, aberta])

  const ler = useCallback(async (id: string, silencioso = false) => {
    const r = await authFetch(`/api/conversations?id=${id}${document.hidden ? "&espiar=1" : ""}`).catch(() => null)
    if (atual.current !== id) return // a pessoa já abriu outra
    if (!r?.ok) { if (!silencioso) { setMsgs([]); toast.error("Não foi possível abrir a conversa.") } return }
    const d = await r.json(), novas: Msg[] = d.messages || []
    setDet((x) => ({ contato: d.contato, bloqueado: !!d.bloqueado, status: d.status, typing: d.typing, lead: d.lead, grupo: !!d.grupo, pref: d.pref || { fixa: false, muda: false, favorita: false }, tem_mais: x && silencioso ? x.tem_mais : d.tem_mais }))
    // o que já foi carregado de antes continua; o que está saindo também
    setMsgs((ms) => { const ids = new Set(novas.map((m) => m.id)), de = novas[0]?.created_at || ""; return [...(ms || []).filter((m) => !ids.has(m.id) && !m.id.startsWith("tmp") && de && m.created_at < de), ...novas, ...(ms || []).filter((m) => m.id.startsWith("tmp"))] })
    if (!document.hidden) { setConvs((cs) => cs?.map((c) => (c.id === id && c.unread ? { ...c, unread: 0 } : c)) || cs); limparAvisos(id) }
  }, [])
  const abrir = useCallback((id: string) => {
    atual.current = id; colado.current = true
    setAberta(id); setMsgs(null); setDet(null); setEditando(null); setCitada(null); setMenu(null); setArquivo(null); setLonge(false); setProcura(null); setAchada("")
    ler(id)
  }, [ler])
  const fechar = useCallback(() => { atual.current = null; setAberta(null); setFicha(false); router.replace("/inbox") }, [router])

  // endereço com ?c=<conversa> ou ?contato=<contato> abre direto
  useEffect(() => {
    if (contato) authFetch("/api/conversations", { method: "POST", body: JSON.stringify({ contact_id: contato }) }).then((r) => r.json()).then((d) => { if (!d.id) throw 0; listar(); router.replace(`/inbox?c=${d.id}`) }).catch(() => { toast.error("Não foi possível abrir a conversa."); router.replace("/inbox") })
    else if (pedida && pedida !== atual.current) abrir(pedida)
    else if (!pedida && atual.current) { atual.current = null; setAberta(null) }
  }, [pedida, contato, abrir, listar, router])
  const lerGrupo = useCallback(async (id: string) => { const r = await authFetch(`/api/whatsapp/grupo?conversa=${id}`).catch(() => null), d = r?.ok ? await r.json() : null; setGrupos((g) => ({ ...g, [id]: d?.grupo || "erro" })) }, [])
  const ehGrupo = !!det?.grupo
  useEffect(() => { if (aberta && ehGrupo) lerGrupo(aberta) }, [aberta, ehGrupo, lerGrupo])
  useEffect(() => {
    if (!aberta) return
    const f = () => { if (!document.hidden) ler(aberta, true) }, t = setInterval(f, 4000)
    document.addEventListener("visibilitychange", f)
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", f) }
  }, [aberta, ler])

  // fica no fim quando chega mensagem, sem puxar quem está lendo as antigas
  useLayoutEffect(() => {
    const el = caixa.current
    if (!el || !msgs) return
    if (manter.current !== null) { el.scrollTop += el.scrollHeight - manter.current; manter.current = null }
    else if (colado.current) el.scrollTop = el.scrollHeight
  }, [msgs, det?.typing])
  // imagem que termina de carregar aumenta a altura
  useEffect(() => {
    const el = caixa.current, dentro = el?.firstElementChild
    if (!el || !dentro) return
    const o = new ResizeObserver(() => { if (colado.current) el.scrollTop = el.scrollHeight })
    o.observe(dentro)
    return () => o.disconnect()
  }, [aberta, msgs === null]) // eslint-disable-line react-hooks/exhaustive-deps

  const antigas = useCallback(async () => {
    const id = atual.current, primeira = msgs?.find((m) => !m.id.startsWith("tmp"))
    if (!id || !primeira || subindo) return
    setSubindo(true)
    const r = await authFetch(`/api/conversations?id=${id}&antes=${encodeURIComponent(primeira.created_at)}`).catch(() => null), d = r?.ok ? await r.json() : null
    setSubindo(false)
    if (atual.current !== id) return
    if (!d) return toast.error("Não foi possível carregar as mensagens antigas.")
    manter.current = caixa.current?.scrollHeight ?? null
    setMsgs((ms) => { const ids = new Set((ms || []).map((m) => m.id)); return [...d.messages.filter((m: Msg) => !ids.has(m.id)), ...(ms || [])] })
    setDet((x) => x && { ...x, tem_mais: d.tem_mais })
  }, [msgs, subindo])
  /** Vai até uma mensagem; se ela ainda não está na tela, carrega tudo desde ela. */
  const ate = useCallback(async (alvo: { id?: string; wa?: string; desde?: string }) => {
    const id = atual.current
    if (!id) return
    const pronta = msgsRef.current?.find((m) => (alvo.id ? m.id === alvo.id : m.wa_message_id === alvo.wa))
    let onde = pronta?.id
    if (!onde) {
      const r = await authFetch(`/api/conversations?id=${id}&${alvo.desde ? `desde=${encodeURIComponent(alvo.desde)}` : `citada=${encodeURIComponent(alvo.wa || "")}`}`).catch(() => null), d = await r?.json().catch(() => null)
      if (atual.current !== id) return
      if (!r?.ok) return toast.error(d?.error || "Não foi possível ir até a mensagem.")
      const l: Msg[] = d.messages || []
      onde = l.find((m) => (alvo.id ? m.id === alvo.id : m.wa_message_id === alvo.wa))?.id
      if (!onde) return toast.error("Esta mensagem é muito antiga. Use Mensagens antigas para chegar até ela.")
      colado.current = false; setMsgs(l); setDet((x) => x && { ...x, tem_mais: true })
    }
    colado.current = false; setAchada("")
    setTimeout(() => { document.getElementById(`m-${onde}`)?.scrollIntoView({ block: "center" }); setAchada(onde!) }, 60)
  }, [])
  function rolou() {
    const el = caixa.current!, falta = el.scrollHeight - el.scrollTop - el.clientHeight
    colado.current = falta < 120; setLonge(falta > 500)
    if (el.scrollTop < 60 && det?.tem_mais && !subindo) antigas()
  }

  async function enviar(texto: string, arq: File | null, marcados: string[] = []): Promise<boolean> {
    const id = aberta!
    if (editando) {
      const m = editando, r = await authFetch("/api/whatsapp/message", { method: "PATCH", body: JSON.stringify({ id: m.id, body: texto }) }).catch(() => null)
      if (!r?.ok) { toast.error((await r?.json().catch(() => null))?.error || "Não foi possível editar."); return false }
      setEditando(null); setMsgs((ms) => ms?.map((x) => (x.id === m.id ? { ...x, body: texto, edited_at: new Date().toISOString() } : x)) || ms)
      return true
    }
    const tmp = `tmp${Date.now()}`, tipo = !arq ? "" : arq.type.startsWith("image/") ? "[imagem] " : arq.type.startsWith("audio/") ? "[áudio]" : arq.type.startsWith("video/") ? "[vídeo] " : "[documento] "
    colado.current = true
    setMsgs((ms) => [...(ms || []), { id: tmp, direction: "out", body: `${tipo}${texto || (tipo === "[documento] " ? arq!.name : "")}`.trim(), status: "sending", created_at: new Date().toISOString(), extra: citada ? { q: { id: citada.wa_message_id || "", t: citada.body, n: citada.direction === "out" ? "Você" : citada.extra?.n } } : {} }])
    const cita = citada?.id
    setCitada(null)
    let corpo: any = JSON.stringify({ conversation_id: id, body: texto, citada: cita, marcados })
    if (arq) { corpo = new FormData(); corpo.append("conversation_id", id); corpo.append("body", texto); corpo.append("arquivo", arq); if (cita) corpo.append("citada", cita); if (marcados.length) corpo.append("marcados", marcados.join(",")) }
    const r = await authFetch("/api/whatsapp/send", { method: "POST", body: corpo }).catch(() => null), d = await r?.json().catch(() => ({}))
    setMsgs((ms) => ms?.filter((m) => m.id !== tmp) || ms)
    if (!r?.ok) { toast.error(d?.error || "Sem conexão. A mensagem não foi enviada."); return false }
    if (d.warning) toast.error(d.warning)
    setArquivo(null); await ler(id, true); listar()
    return true
  }
  async function apagar(m: Msg) {
    setMenu(null)
    if (!confirm(m.direction === "out" ? "Apagar esta mensagem para todos?" : "Apagar esta mensagem só aqui? No celular ela continua.")) return
    const r = await authFetch(`/api/whatsapp/message?id=${m.id}`, { method: "DELETE" }).catch(() => null)
    if (r?.ok) setMsgs((ms) => ms?.map((x) => (x.id === m.id ? { ...x, deleted: true, body: "" } : x)) || ms); else toast.error((await r?.json().catch(() => null))?.error || "Não foi possível apagar.")
  }
  async function especial(corpo: Record<string, unknown> | FormData): Promise<boolean> {
    const id = aberta!
    if (corpo instanceof FormData) corpo.append("conversation_id", id)
    colado.current = true
    const r = await authFetch("/api/whatsapp/send", { method: "POST", body: corpo instanceof FormData ? corpo : JSON.stringify({ ...corpo, conversation_id: id }) }).catch(() => null), d = await r?.json().catch(() => ({}))
    if (!r?.ok) { toast.error(d?.error || "Sem conexão. Nada foi enviado."); return false }
    await ler(id, true); listar()
    return true
  }
  async function marcar(m: Msg, muda: { reacao?: string; estrela?: boolean }) {
    setMenu(null)
    const antes = m.extra
    setMsgs((ms) => ms?.map((x) => (x.id !== m.id ? x : { ...x, extra: { ...x.extra, ...("reacao" in muda ? { r: [...(x.extra?.r || []).filter((k) => k.de !== "eu"), ...(muda.reacao ? [{ e: muda.reacao, de: "eu" }] : [])] } : { e: muda.estrela ? 1 : undefined }) } })) || ms)
    try { await mandarJson("/api/whatsapp/message", { id: m.id, ...muda }, "PATCH") } catch (e: any) { toast.error(e.message); setMsgs((ms) => ms?.map((x) => (x.id === m.id ? { ...x, extra: antes } : x)) || ms) }
  }
  const conversarCom = useCallback(async (fone: string) => { try { router.push(`/inbox?contato=${(await mandarJson("/api/whatsapp/novo", { numero: fone })).contact_id}`) } catch (e: any) { toast.error(e.message) } }, [router])
  const acoes = useMemo<AcoesBalao>(() => ({ editar: (m) => { setCitada(null); setEditando(m) }, menu: (m, r) => setMenu({ qual: "mensagem", m, r }), reagir: (m, r) => setMenu({ qual: "reagir", m, r }), encaminhar: setEncaminhar, ampliar: setAmpliada, ir: (wa) => { ate({ wa }) }, conversar: conversarCom }), [ate, conversarCom])

  const FEITO: Record<string, string> = { arquivar: "Conversa arquivada aqui e no celular.", reabrir: "Conversa de volta à lista, aqui e no celular.", nao_lida: "Marcada como não lida.", limpar: "Conversa limpa aqui. No celular ela continua.", silenciar: "Conversa silenciada.", ouvir: "Avisos ligados de novo." }
  async function mudarConversa(id: string, acao: string) {
    setMenu(null)
    if (acao === "limpar" && !confirm("Limpar as mensagens desta conversa aqui no painel? No celular elas continuam.")) return
    const r = await authFetch("/api/conversations", { method: "PATCH", body: JSON.stringify({ id, acao }) }).catch(() => null)
    if (!r?.ok) return toast.error("Não foi possível mudar a conversa.")
    const soAqui = ["arquivar", "reabrir"].includes(acao) && (await r.json().catch(() => null))?.celular === false
    if (soAqui) toast.message(acao === "arquivar" ? "Conversa arquivada aqui." : "Conversa de volta à lista aqui.", { description: "O celular não aceitou a mudança agora; lá ela continua como estava." })
    else if (FEITO[acao]) toast.success(FEITO[acao])
    if (id === aberta) { if (["arquivar", "reabrir", "nao_lida"].includes(acao)) fechar(); else { if (acao === "limpar") setMsgs([]); ler(id, true) } }
    listar()
  }
  async function tudoLido() { setMenu(null); const r = await authFetch("/api/conversations", { method: "PATCH", body: "{}" }).catch(() => null); if (r?.ok) { toast.success("Tudo marcado como lido aqui no painel."); listar() } else toast.error("Não foi possível marcar.") }
  const irPara = (c: string) => { if (c !== aberta) { abrir(c); window.history.pushState(null, "", `/inbox?c=${c}`) } }
  function abrirItem(i: ItemGeral) { irPara(i.conversation_id); const espera = setInterval(() => { if (atual.current !== i.conversation_id) return clearInterval(espera); if (msgsRef.current) { clearInterval(espera); ate({ id: i.id, desde: i.created_at }) } }, 150); setTimeout(() => clearInterval(espera), 8000) }

  const novas = convs?.filter((c) => c.unread > 0).length || 0
  const etiquetas = useMemo(() => { const n = new Map<string, number>(); for (const c of convs || []) for (const t of c.contact?.tags || []) n.set(t, (n.get(t) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t]) => t) }, [convs])
  const lista = useMemo(() => {
    const s = simples(q.trim()), n = q.replace(/\D/g, ""), cabe = (c: Conv) => filtro === "novas" ? c.unread > 0 : filtro === "favoritas" ? c.favorita : filtro === "grupos" ? c.grupo : filtro === "bloqueados" ? c.bloqueado : filtro === "arquivadas" ? !c.antiga || verAntigas : filtro[0] === "#" ? c.contact?.tags?.includes(filtro.slice(1)) : true
    return (convs || []).filter((c) => cabe(c) && (!s || simples(c.contact?.name || "").includes(s) || (n.length > 2 && (c.contact?.phone || "").includes(n)))).sort((a, b) => Number(!!b.fixa) - Number(!!a.fixa))
  }, [convs, q, filtro, verAntigas])
  const antigasFora = filtro === "arquivadas" ? (convs || []).filter((c) => c.antiga).length : 0
  async function conferirCelular() {
    const n = numeros?.find((x) => x.status === "connected")
    if (!n) return toast.error("Nenhum número conectado.")
    try { const d = await mandarJson("/api/whatsapp/aparelho", { id: n.id, acao: "conferir" }, "PATCH"); if (d.leu) toast.success("Arquivadas, apagadas e bloqueados conferidos no celular."); else toast.message("O servidor do WhatsApp ainda não entrega as arquivadas do celular.", { description: "Arquive por aqui: a mudança vale nos dois." }); listar() } catch (e: any) { toast.error(e.message) }
  }
  const dadosGrupo = aberta ? grupos[aberta] : undefined, membros = dadosGrupo && dadosGrupo !== "erro" ? dadosGrupo.participantes : undefined
  const nomes = useMemo(() => { if (!ehGrupo) return undefined; const n = new Map<string, string>(); for (const m of msgs || []) if (m.extra?.p && m.extra.n) n.set(m.extra.p.split("@")[0], m.extra.n); for (const p of membros || []) { const v = p.eu ? "Você" : p.nome; if (v) { n.set(p.id.split("@")[0], v); if (p.fone) n.set(p.fone, v) } } return n }, [ehGrupo, msgs, membros])
  const marcaveis = useMemo(() => membros?.filter((p) => !p.eu && (p.nome || p.fone)).map((p) => ({ id: p.id, fone: p.fone, nome: p.nome || p.fone })), [membros])
  const pessoa = det?.contato || convs?.find((c) => c.id === aberta)?.contact, conectado = !numeros || numeros.some((n) => n.status === "connected"), botaoTopo = "grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"

  return (
    <div className="relative flex h-full overflow-hidden border-border bg-card md:border-t">
      <div className={cn("w-full shrink-0 flex-col border-border md:flex md:w-[300px] md:border-r lg:w-[340px]", aberta ? "hidden" : "flex")}>
        <div className="space-y-3 p-4 pb-3">
          <div className="flex items-center gap-1">
            <h2 className="flex-1 truncate text-[19px] font-semibold tracking-tight">{filtro === "arquivadas" ? "Arquivadas" : filtro === "ligacoes" ? "Ligações" : filtro === "estrelas" ? "Com estrela" : "Conversas"}</h2>
            <button onClick={() => setNova("status")} aria-label="Publicar no status" title="Publicar no status" className={botaoTopo}><CircleDashed className="size-5" /></button>
            <button onClick={() => setNova("conversa")} aria-label="Nova conversa" title="Nova conversa" className={botaoTopo}><MessageSquarePlus className="size-5" /></button>
            <button onClick={(e) => setMenu({ qual: "geral", r: e.currentTarget.getBoundingClientRect() })} aria-label="Mais opções" title="Mais opções" className={botaoTopo}>{andamento ? <RefreshCw className="size-5 animate-spin" /> : <MoreVertical className="size-5" />}</button>
          </div>
          <label className="relative block"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar conversas" placeholder="Pesquisar conversas e mensagens" className="h-10 w-full rounded-full border border-border bg-background pl-10 pr-3 text-base outline-none focus:border-primary sm:text-[13px]" /></label>
          <div role="group" aria-label="Filtrar conversas" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">{([["todas", "Tudo"], ["novas", novas ? `Não lidas ${novas}` : "Não lidas"], ["favoritas", "Favoritas"], ["grupos", "Grupos"], ["ligacoes", "Ligações"], ["bloqueados", "Bloqueados"], ...etiquetas.map((t) => [`#${t}`, t])] as [Filtro, string][]).map(([id, nome]) => <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(filtro === id ? "todas" : id)} className={cn("shrink-0 rounded-full border px-3 py-1.5 text-[12.5px] transition-colors", filtro === id ? "border-transparent bg-primary/20 font-medium text-primary" : "border-border text-muted-foreground hover:text-foreground")}>{nome}</button>)}</div>
        </div>
        {andamento && <div role="status" className="border-y border-border px-4 py-2.5 text-[12px] text-muted-foreground"><div className="flex justify-between gap-2"><span>Trazendo as conversas do aparelho</span><span className="font-mono">{andamento.total ? `${andamento.feitas}/${andamento.total}` : ""}</span></div><div className="mt-2 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${andamento.total ? (andamento.feitas / andamento.total) * 100 : 5}%` }} /></div></div>}
        {!conectado && <Link href="/conectar" className="mx-3 mb-2 flex items-center gap-2.5 rounded-2xl bg-amber-400/10 px-3 py-2.5 text-[12px] text-amber-200 hover:bg-amber-400/15"><WifiOff className="size-4 shrink-0" /><span>Nenhum número conectado: nada chega nem sai. <b className="font-semibold underline">Conectar</b></span></Link>}
        <div className="flex-1 overflow-y-auto px-2 pb-2">
          {filtro === "todas" && !q && !!convs && <button type="button" onClick={() => setFiltro("arquivadas")} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left text-[14px] text-muted-foreground hover:bg-muted/50"><span className="grid w-11 place-items-center"><Archive className="size-[18px]" /></span><span className="flex-1">Arquivadas</span>{noArquivo > 0 && <span className="pr-2 font-mono text-[12px] text-primary">{noArquivo}</span>}</button>}
          {["arquivadas", "estrelas"].includes(filtro) && <button type="button" onClick={() => setFiltro("todas")} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left text-[13px] text-muted-foreground hover:bg-muted/50"><span className="grid w-11 place-items-center"><ArrowLeft className="size-[18px]" /></span>Voltar para as conversas</button>}
          {filtro === "arquivadas" && !!convs && <div className="mx-2 mb-2 rounded-2xl bg-muted/50 p-3 text-[12px] leading-relaxed text-muted-foreground">{lido ? `Conferido no celular: ${quando(lido)}.` : "O que você arquiva aqui também é arquivado no celular. O que já estava arquivado lá antes ainda não aparece."} <button type="button" onClick={conferirCelular} className="font-medium text-foreground underline underline-offset-2">Conferir no celular</button></div>}
          {GERAIS.includes(filtro) ? <ListaGeral itens={geral} onAbrir={abrirItem} vazio={filtro === "ligacoes" ? "As ligações recebidas aparecem aqui a partir de agora. Para ligar, use o celular." : "Abra as opções de uma mensagem e escolha Pôr estrela."} /> : !convs ? (falhou ? <Vazio titulo="Não foi possível carregar."><button onClick={listar} className="mt-2 underline">Tentar de novo</button></Vazio> : <div className="space-y-1">{Array.from({ length: 8 }, (_, i) => <div key={i} className="flex animate-pulse items-center gap-3 p-2"><span className="size-11 rounded-full bg-muted" /><span className="flex-1 space-y-2"><span className="block h-3 w-2/5 rounded bg-muted" /><span className="block h-2.5 w-4/5 rounded bg-muted/60" /></span></div>)}</div>)
            : !lista.length && !achadas?.length ? <Vazio icone={MessageCircle} titulo={q ? "Nada encontrado" : filtro === "novas" ? "Tudo lido" : filtro === "favoritas" ? "Nenhuma favorita" : filtro === "grupos" ? "Nenhum grupo" : filtro === "arquivadas" ? "Nada arquivado" : filtro === "bloqueados" ? "Ninguém bloqueado" : "Nenhuma conversa ainda"}>{!q && filtro === "todas" && (conectado ? "Em Mais opções, escolha Atualizar para trazer as conversas do aparelho." : "Conecte o WhatsApp para trazer as suas.")}</Vazio>
            : <>{lista.map((c) => (
              <div key={c.id} onContextMenu={(e) => { e.preventDefault(); setMenu({ qual: "lista", c, r: new DOMRect(e.clientX, e.clientY, 0, 0) }) }} className={cn("group/c relative rounded-2xl transition-colors", aberta === c.id ? "bg-muted" : "hover:bg-muted/50")}>
                <button onClick={() => irPara(c.id)} aria-current={aberta === c.id} className="flex w-full items-center gap-3 p-2 text-left">
                  <Foto id={c.contact?.id} nome={c.contact?.name} url={c.contact?.avatar_url} tamanho={46} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2"><span className={cn("truncate text-[14.5px]", c.unread ? "font-semibold" : "font-medium")}>{nomeDe(c.contact)}</span><span className={cn("shrink-0 font-mono text-[10px]", c.unread ? "text-primary" : "text-muted-foreground")}>{quando(c.last_message_at)}</span></span>
                    <span className="mt-0.5 flex items-center gap-1.5"><span className={cn("flex min-w-0 flex-1 items-center gap-1 text-[12.5px]", c.digitando ? "text-primary" : c.unread ? "text-foreground" : "text-muted-foreground")}>{!c.digitando && c.recibo && c.last_message && <Recibo status={c.recibo} />}<span className="truncate">{c.digitando ? "digitando" : c.last_message ? <Resumo texto={c.last_message} /> : "Conversa vazia"}</span></span>
                      {c.muda && <BellOff className="size-3.5 shrink-0 text-muted-foreground" aria-label="Silenciada" />}{c.fixa && <Pin className="size-3.5 shrink-0 rotate-45 text-muted-foreground" aria-label="Fixada" />}{c.unread > 0 && <span className={cn("min-w-[18px] shrink-0 rounded-full px-1 text-center font-mono text-[10px] font-bold leading-[18px] text-primary-foreground", c.muda ? "bg-muted-foreground" : "bg-primary")}>{c.unread}</span>}</span>
                  </span>
                </button>
                <button type="button" aria-label={`Opções de ${nomeDe(c.contact)}`} onClick={(e) => setMenu({ qual: "lista", c, r: e.currentTarget.getBoundingClientRect() })} className="absolute bottom-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-muted opacity-0 focus-visible:opacity-100 group-hover/c:opacity-100 pointer-coarse:hidden"><ChevronDown className="size-4" /></button>
              </div>
            ))}{!!achadas?.length && <><p className="px-3 pb-1 pt-4 text-[12px] font-medium text-muted-foreground">Mensagens</p><ListaGeral itens={achadas} vazio="" onAbrir={abrirItem} /></>}</>}
          {antigasFora > 0 && <button type="button" onClick={() => setVerAntigas((v) => !v)} className="mt-2 w-full rounded-2xl border border-border px-3 py-2.5 text-left text-[12.5px] text-muted-foreground hover:text-foreground">{verAntigas ? "Esconder" : "Mostrar"} {antigasFora} {antigasFora === 1 ? "conversa antiga" : "conversas antigas"}<span className="block text-[11px] opacity-80">De conexões anteriores, que não estão mais no aparelho.</span></button>}
        </div>
      </div>

      <div className={cn("papel relative min-w-0 flex-1 flex-col md:flex", aberta ? "flex" : "hidden")}
        onDragOver={(e) => { if (aberta && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setSobre(true) } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSobre(false) }}
        onDrop={(e) => { if (!aberta) return; e.preventDefault(); setSobre(false); const f = e.dataTransfer.files[0]; if (f && f.size > 4 * 1024 * 1024) toast.error("O arquivo passa de 4 MB."); else if (f) setArquivo(f) }}>
        {!aberta ? <div className="grid h-full place-items-center p-6"><div className="flex flex-wrap justify-center gap-3">{([[MessageSquarePlus, "Nova conversa", () => setNova("conversa")], [UsersRound, "Novo grupo", () => setNova("grupo")], [CircleDashed, "Publicar status", () => setNova("status")]] as const).map(([I, nome, f]) => <button key={nome} type="button" onClick={f} className="flex w-32 flex-col items-center gap-3 rounded-2xl bg-[var(--wa-entra)] px-3 py-5 text-[13px] text-muted-foreground transition hover:text-foreground"><I className="size-6" />{nome}</button>)}</div></div> : (
          <>
            <div className="flex items-center gap-2 bg-[var(--wa-barra)] px-3 py-2.5 md:px-4">
              <button onClick={fechar} aria-label="Voltar para a lista" className={cn(botaoTopo, "md:hidden")}><ArrowLeft className="size-5" /></button>
              <button onClick={() => setFicha((v) => !v)} aria-expanded={ficha} title={ehGrupo ? "Ver os dados do grupo" : "Ver os dados do contato"} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl text-left"><Foto id={pessoa?.id} nome={pessoa?.name} url={pessoa?.avatar_url} tamanho={40} /><span className="min-w-0"><span className="flex items-center gap-1.5 text-[14px] font-semibold"><span className="truncate">{pessoa?.name || "Carregando"}</span>{det?.bloqueado && <Ban className="size-3.5 shrink-0 text-destructive" aria-label="Bloqueado" />}</span><span className={cn("block truncate text-[12px]", det?.typing ? "text-primary" : "text-muted-foreground")}>{det?.typing ? "digitando" : ehGrupo ? membros?.map((m) => (m.eu ? "Você" : m.nome || telefone(m.fone))).filter(Boolean).join(", ") || "Grupo" : pessoa ? contatoDe(pessoa) : ""}</span></span></button>
              {!ehGrupo && pessoa?.phone && <a href={`https://wa.me/${pessoa.phone}`} target="_blank" rel="noopener noreferrer" aria-label="Ligar pelo aplicativo do WhatsApp" title="Ligar pelo aplicativo do WhatsApp" className={cn(botaoTopo, "hidden sm:grid")}><Phone className="size-[18px]" /></a>}
              <button onClick={() => setProcura((v) => (v === null ? "" : null))} aria-label="Buscar nesta conversa" title="Buscar nesta conversa" aria-pressed={procura !== null} className={botaoTopo}><Search className="size-[18px]" /></button>
              <button onClick={(e) => setMenu({ qual: "conversa", r: e.currentTarget.getBoundingClientRect() })} aria-label="Opções da conversa" title="Opções da conversa" className={botaoTopo}><MoreVertical className="size-[18px]" /></button>
            </div>
            {procura !== null && <div className="absolute inset-x-0 top-[60px] z-10 border-t border-foreground/5 bg-[var(--wa-barra)] p-3 shadow-xl"><label className="relative block"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input autoFocus value={procura} onChange={(e) => setProcura(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setProcura(null) }} aria-label="Buscar nesta conversa" placeholder="Buscar nesta conversa" className="h-10 w-full rounded-full bg-[var(--wa-cava)] pl-10 pr-10 text-base outline-none sm:text-sm" /><button type="button" onClick={() => setProcura(null)} aria-label="Fechar a busca" className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full hover:bg-foreground/10"><X className="size-4" /></button></label>
              {procura.trim().length > 1 && <div className="mt-2 max-h-64 overflow-y-auto">{!resultados ? <div className="grid h-14 place-items-center"><Girando /></div> : !resultados.length ? <p className="py-3 text-center text-[13px] text-muted-foreground">Nada encontrado nas mensagens que estão aqui.</p> : resultados.map((m) => <button key={m.id} type="button" onClick={() => { setProcura(null); ate({ id: m.id, desde: m.created_at }) }} className="flex w-full items-baseline gap-3 rounded-xl px-3 py-2 text-left text-[13px] hover:bg-foreground/5"><span className="shrink-0 font-mono text-[11px] text-muted-foreground">{dia(m.created_at)}</span><span className="min-w-0 truncate">{m.direction === "out" ? "Você: " : m.extra?.n ? `${m.extra.n}: ` : ""}<Resumo texto={m.body} /></span></button>)}</div>}</div>}
            <div className="papel-desenho relative flex min-h-0 flex-1 flex-col">
            <div ref={caixa} onScroll={rolou} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3 sm:px-[5%]">
              {!msgs ? <div className="grid h-full place-items-center"><Girando className="size-5 text-muted-foreground" /></div> : (
                <div className="space-y-0.5" role="log" aria-label="Mensagens">
                  {det?.tem_mais && <div className="pb-2 text-center"><button onClick={antigas} disabled={subindo} className="inline-flex items-center gap-2 rounded-full bg-[var(--wa-entra)] px-3.5 py-1.5 text-[12px] text-muted-foreground hover:text-foreground">{subindo && <Girando className="size-3.5" />} Mensagens antigas</button></div>}
                  {!msgs.length && <p className="mx-auto mt-10 w-fit rounded-lg bg-[var(--wa-entra)] px-4 py-2 text-[13px] text-muted-foreground">Nenhuma mensagem aqui. Escreva a primeira.</p>}
                  {msgs.map((m, i) => (
                    <Fragment key={m.id}>
                      {(!i || dia(m.created_at) !== dia(msgs[i - 1].created_at)) && <p className="sticky top-1 z-[2] py-2 text-center"><span className="rounded-lg bg-[var(--wa-entra)] px-3 py-1.5 text-[12px] text-foreground/70 shadow">{dia(m.created_at)}</span></p>}
                      <Balao m={m} grupo={ehGrupo} achada={achada === m.id} nomes={nomes} acoes={acoes} primeira={!i || msgs[i - 1].direction !== m.direction || msgs[i - 1].extra?.p !== m.extra?.p || dia(m.created_at) !== dia(msgs[i - 1].created_at) || +new Date(m.created_at) - +new Date(msgs[i - 1].created_at) > JUNTO} />
                    </Fragment>
                  ))}
                  {det?.typing && <div className="flex w-fit gap-1 rounded-lg bg-[var(--wa-entra)] px-4 py-3" aria-label="digitando">{[0, 150, 300].map((d) => <span key={d} className="size-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${d}ms` }} />)}</div>}
                </div>
              )}
            </div>
            {longe && <button onClick={() => { colado.current = true; caixa.current?.scrollTo({ top: caixa.current.scrollHeight, behavior: "smooth" }) }} aria-label="Ir para o fim" className="absolute bottom-24 right-5 grid size-10 place-items-center rounded-full bg-[var(--wa-entra)] shadow-xl"><ArrowDown className="size-4" /></button>}
            {det?.bloqueado ? <p className="flex items-center justify-center gap-2 bg-[var(--wa-barra)] px-4 py-4 text-center text-[13px] text-muted-foreground"><Ban className="size-4 shrink-0" /> Você bloqueou este contato. Para voltar a conversar, desbloqueie nos dados do contato.</p> : <Escrever onEditarUltima={() => { const m = [...(msgs || [])].reverse().find((x) => x.direction === "out" && !x.deleted); if (m && editavel(m) && noPrazo(m)) { setCitada(null); setEditando(m) } else toast.message("Só dá para editar o seu último texto até 15 minutos depois do envio.") }} conversa={aberta} editando={editando} citada={citada} onCancelar={() => { setEditando(null); setCitada(null) }} onEnviar={enviar} onEspecial={especial} participantes={marcaveis} arquivo={arquivo} setArquivo={setArquivo} />}
            </div>
            {sobre && <div className="pointer-events-none absolute inset-3 z-10 grid place-items-center rounded-2xl border-2 border-dashed border-primary bg-background/85 text-sm font-medium">Solte para anexar</div>}
          </>
        )}
      </div>
      {aberta && ficha && det && <Ficha contato={det.contato} lead={det.lead} conversa={aberta} grupo={ehGrupo} onAmpliar={setAmpliada} onClose={() => setFicha(false)} onMudou={() => { ler(aberta, true); listar() }}>
        {ehGrupo && <PainelGrupo key={aberta} conversa={aberta} grupo={dadosGrupo || null} onMudou={() => { lerGrupo(aberta); ler(aberta, true); listar() }} onSaiu={() => { fechar(); listar() }} onConversar={conversarCom} />}
        <Galeria conversa={aberta} onAmpliar={setAmpliada} onIr={(m) => { if (innerWidth < 1024) setFicha(false); ate({ id: m.id, desde: m.created_at }) }} />
        {!ehGrupo && <Bloqueio contato={det.contato.id} nome={nomeDe(det.contato)} bloqueado={det.bloqueado} onMudou={() => { ler(aberta, true); listar() }} />}
      </Ficha>}
      {menu && <Flutua key={menu.qual} ancora={menu.r} onClose={() => setMenu(null)} rotulo="Opções" className={menu.qual === "emoji" ? "" : "min-w-52"}>
        {menu.qual === "geral" && <>
          <ItemMenu icone={UsersRound} onClick={() => { setMenu(null); setNova("grupo") }}>Novo grupo</ItemMenu>
          <ItemMenu icone={Star} onClick={() => { setMenu(null); setFiltro("estrelas") }}>Mensagens com estrela</ItemMenu>
          <ItemMenu icone={MailOpen} onClick={tudoLido}>Marcar tudo como lido</ItemMenu>
          <ItemMenu icone={RefreshCw} onClick={() => { setMenu(null); if (conectado && !andamento) sincronizar(); else if (!conectado) toast.error("Nenhum número conectado.") }}>Atualizar pelo aparelho</ItemMenu>
        </>}
        {(menu.qual === "lista" || menu.qual === "conversa") && (() => {
          const id = menu.c?.id || aberta!, p = menu.c || det?.pref, arquivada = (menu.c?.status || det?.status) === "archived", f = (a: string) => () => mudarConversa(id, a)
          return <>
            {menu.qual === "conversa" && <><ItemMenu icone={PanelRight} onClick={() => { setMenu(null); setFicha(true) }}>{ehGrupo ? "Dados do grupo" : "Dados do contato"}</ItemMenu>{!ehGrupo && <ItemMenu icone={KanbanSquare} onClick={() => { setMenu(null); setFicha(true) }}>Ver no funil</ItemMenu>}</>}
            <ItemMenu icone={p?.fixa ? PinOff : Pin} onClick={f(p?.fixa ? "soltar" : "fixar")}>{p?.fixa ? "Soltar do topo" : "Fixar no topo"}</ItemMenu>
            <ItemMenu icone={p?.favorita ? HeartOff : Heart} onClick={f(p?.favorita ? "desfavoritar" : "favoritar")}>{p?.favorita ? "Tirar das favoritas" : "Pôr nas favoritas"}</ItemMenu>
            <ItemMenu icone={p?.muda ? BellRing : BellOff} onClick={f(p?.muda ? "ouvir" : "silenciar")}>{p?.muda ? "Voltar a avisar" : "Silenciar avisos"}</ItemMenu>
            {menu.c?.unread ? <ItemMenu icone={MailOpen} onClick={f("lida")}>Marcar como lida</ItemMenu> : <ItemMenu icone={Mail} onClick={f("nao_lida")}>Marcar como não lida</ItemMenu>}
            <ItemMenu icone={arquivada ? ArchiveRestore : Archive} onClick={f(arquivada ? "reabrir" : "arquivar")}>{arquivada ? "Tirar do arquivo" : "Arquivar conversa"}</ItemMenu>
            <ItemMenu icone={Eraser} perigo onClick={f("limpar")}>Limpar conversa</ItemMenu>
          </>
        })()}
        {menu.qual === "mensagem" && menu.m?.direction === "out" && !menu.m.deleted && menu.m.status !== "failed" && <p className="flex items-center gap-3 border-b border-border px-3 pb-2 pt-1.5 text-[12px] text-muted-foreground"><Recibo status={menu.m.status} />{menu.m.status === "read" ? "Recebida e lida" : menu.m.status === "delivered" ? "Recebida, ainda não lida" : "Enviada, ainda não recebida"}</p>}
        {menu.qual === "mensagem" && menu.m && (() => {
          const m = menu.m, marca = MARCA.exec(m.body || "")?.[1], sai = m.direction === "out", fecha = (f: () => void) => () => { setMenu(null); f() }
          return <>
            {m.wa_message_id && <>{!doCanal(m) && <Rapidas m={m} onReagir={(e) => marcar(m, { reacao: e })} onMais={() => setMenu({ ...menu, qual: "emoji" })} />}<ItemMenu icone={Reply} onClick={fecha(() => { setEditando(null); setCitada(m) })}>Responder</ItemMenu></>}
            {m.body.replace(MARCA, "") && <ItemMenu icone={Copy} onClick={fecha(() => navigator.clipboard?.writeText(m.body.replace(MARCA, "")).then(() => toast.success("Copiado.")))}>Copiar</ItemMenu>}
            {!m.antiga && !["enquete", "ligação"].includes(marca || "") && <ItemMenu icone={Forward} onClick={fecha(() => setEncaminhar(m))}>Encaminhar</ItemMenu>}
            <ItemMenu icone={m.extra?.e ? StarOff : Star} onClick={() => marcar(m, { estrela: !m.extra?.e })}>{m.extra?.e ? "Tirar a estrela" : "Pôr estrela"}</ItemMenu>
            {editavel(m) && (noPrazo(m) ? <ItemMenu icone={Pencil} onClick={fecha(() => { setCitada(null); setEditando(m) })}>Editar</ItemMenu> : <p className="flex items-center gap-3 px-3 py-2 text-[12px] text-muted-foreground"><Pencil className="size-4 opacity-60" />Editar: só até 15 min do envio</p>)}
            <ItemMenu icone={sai ? Trash2 : Ban} perigo onClick={() => apagar(m)}>{sai ? "Apagar para todos" : "Apagar só aqui"}</ItemMenu>
          </>
        })()}
        {menu.qual === "reagir" && menu.m && <Rapidas m={menu.m} onReagir={(e) => marcar(menu.m!, { reacao: e })} onMais={() => setMenu({ ...menu, qual: "emoji" })} />}
        {menu.qual === "emoji" && menu.m && <Emojis onEscolher={(e) => marcar(menu.m!, { reacao: e })} />}
      </Flutua>}
      {(nova === "conversa" || nova === "grupo") && <NovaConversa grupo={nova === "grupo"} onClose={() => setNova("")} onAbrir={(c) => { setNova(""); listar(); irPara(c) }} onContato={(c) => { setNova(""); router.push(`/inbox?contato=${c}`) }} />}
      {nova === "status" && <NovoStatus onClose={() => setNova("")} />}
      {encaminhar && <Encaminhar mensagem={encaminhar.id} conversas={convsRef.current} onClose={() => setEncaminhar(null)} onFoi={() => { setEncaminhar(null); listar(); if (aberta) ler(aberta, true) }} />}
      {ampliada && <Ampliada url={ampliada} onClose={() => setAmpliada("")} />}
    </div>
  )
}

function Rapidas({ m, onReagir, onMais }: { m: Msg; onReagir: (e: string) => void; onMais: () => void }) {
  const minha = m.extra?.r?.find((r) => r.de === "eu")?.e, quem = (m.extra?.r || []).length
  return <div className="flex items-center gap-0.5 p-0.5" role="group" aria-label={`Reagir${quem ? `, ${quem} reações` : ""}`}>{REACOES.map((e) => <button key={e} type="button" aria-label={minha === e ? `Tirar ${e}` : `Reagir com ${e}`} aria-pressed={minha === e} onClick={() => onReagir(minha === e ? "" : e)} className={cn("grid size-9 place-items-center rounded-full text-xl hover:bg-muted", minha === e && "bg-muted")}>{e}</button>)}<button type="button" aria-label="Outras reações" onClick={onMais} className="grid size-9 place-items-center rounded-full bg-muted/60 text-lg hover:bg-muted">+</button></div>
}

function Ampliada({ url, onClose }: { url: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} aria-label="Imagem" onCancel={(e) => { e.preventDefault(); onClose() }} onClick={onClose} className="m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-4 backdrop:bg-black/90">
      <button aria-label="Fechar" className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white/15 text-white"><X className="size-5" /></button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" className="mx-auto h-full object-contain" />
    </dialog>
  )
}
