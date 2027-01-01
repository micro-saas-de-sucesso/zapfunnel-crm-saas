"use client"

import { useCallback, useEffect, useState } from "react"
import { Copy, ExternalLink, Plus, RefreshCw, Search, Settings2, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { cartao, Falhou, Girando, Numero, Pills, Risco, Selo, Vazio } from "@/components/ui/bento"
import { CODIGO_PLANILHA, EVENTOS, GRUPOS, servico, SERVICOS, type Grupo, type Ligada, type Servico } from "@/lib/integracoes/catalogo"
import { quando } from "@/lib/datas"
import { cn } from "@/lib/utils"
import { Chave } from "./chave"
import { Faixa, FaixaVazia } from "./topo"
import { botao, botaoLeve, campo, Janela, Rotulo } from "./janela"
import { mandarJson } from "./janelas-conversa"

type Destino = { id: string; nome: string }
const copiar = (t: string) => navigator.clipboard?.writeText(t).then(() => toast.success("Copiado."))
export const Placa = ({ s, tamanho = 44 }: { s: Servico; tamanho?: number }) => <span aria-hidden className="grid shrink-0 place-items-center rounded-2xl font-semibold text-white" style={{ background: s.cor, width: tamanho, height: tamanho, fontSize: tamanho * 0.42 }}>{s.nome[0].toUpperCase()}</span>

export function Ligacoes({ chaves, enderecos }: { chaves: { n: number; limite: number }; enderecos: { n: number; limite: number; ligados: number } }) {
  const [ligadas, setLigadas] = useState<Ligada[] | null>(null), [erro, setErro] = useState(false), [grupo, setGrupo] = useState<Grupo | "todas" | "ligadas">("todas"), [busca, setBusca] = useState("")
  const [novo, setNovo] = useState<Servico | null>(null), [abrir, setAbrir] = useState<{ l: Ligada; destinos?: Destino[] } | null>(null)
  const ler = useCallback(async () => { setErro(false); const r = await authFetch("/api/integracoes").catch(() => null); if (r?.ok) setLigadas((await r.json()).ligadas); else setErro(true) }, [])
  useEffect(() => { ler() }, [ler])
  if (erro) return <Falhou onTentar={ler} />
  const de = (id: string) => (ligadas || []).filter((l) => l.servico === id), b = busca.trim().toLowerCase()
  const lista = SERVICOS.filter((s) => (grupo === "todas" || (grupo === "ligadas" ? de(s.id).length : s.grupo === grupo)) && (!b || `${s.nome} ${s.resumo}`.toLowerCase().includes(b)))
  const comErro = (ligadas || []).filter((l) => l.ativa && l.ultimo?.ok === false), ultima = (ligadas || []).filter((l) => l.ultimo?.ok).sort((x, y) => y.ultimo!.em.localeCompare(x.ultimo!.em))[0], teto = (n: number, l: number) => <>{n}{l > 0 && <span className="text-muted-foreground"> de {l}</span>}</>
  return (
    <section aria-label="Ferramentas" className="space-y-4">
      {!ligadas ? <FaixaVazia /> : <Faixa>
        <Numero rotulo="Ferramentas ligadas" valor={ligadas.filter((l) => l.ativa).length} nota={`${SERVICOS.length} disponíveis`} dica="Canais, quadros de tarefas, avisos e planilhas que recebem os eventos da conta." />
        <Numero rotulo="Com problema" valor={comErro.length} tom={comErro.length ? "ambar" : undefined} nota={comErro.length ? comErro.map((l) => servico(l.servico)?.nome).join(", ") : "tudo entregando"} dica="Ferramentas que recusaram o último envio. Abra a ferramenta para ver o motivo." />
        <Numero rotulo="Última entrega" valor={ultima ? quando(ultima.ultimo!.em) : <Risco texto="Nenhuma entrega" />} nota={ultima ? servico(ultima.servico)?.nome : "nada enviado ainda"} dica="A entrega mais recente que deu certo em uma das ferramentas." />
        <Numero rotulo="Chaves e webhooks" valor={<>{teto(chaves.n, chaves.limite)} <span className="text-muted-foreground">e</span> {teto(enderecos.n, enderecos.limite)}</>} nota={chaves.limite === 0 && enderecos.limite === 0 ? "não incluídos no seu plano" : `${enderecos.ligados} ${enderecos.ligados === 1 ? "endereço ligado" : "endereços ligados"}`} dica="Chaves de API e endereços criados, para quem programa. Ficam no fim desta tela." />
      </Faixa>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pills rotulo="Tipo de ferramenta" valor={grupo} onChange={setGrupo} opcoes={[{ id: "todas", nome: "Todas" }, { id: "ligadas", nome: "Ligadas", n: ligadas?.length || 0 }, { id: "canais", nome: "Canais" }, { id: "tarefas", nome: "Kanban e tarefas" }, { id: "avisos", nome: "Avisos" }, { id: "vendas", nome: "Vendas" }, { id: "planilha", nome: "Planilha" }] as const} />
        <label className="relative w-full sm:w-60"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input type="search" aria-label="Procurar ferramenta" placeholder="Procurar" value={busca} onChange={(e) => setBusca(e.target.value)} className={cn(campo, "rounded-full pl-9")} /></label>
      </div>
      {!lista.length && <Vazio titulo={grupo === "ligadas" ? "Nada ligado ainda" : "Nenhuma ferramenta com esse nome"} />}
      {(Object.keys(GRUPOS) as Grupo[]).map((g) => { const itens = lista.filter((s) => s.grupo === g); return !!itens.length && (
        <div key={g}><h2 className="text-[13px] font-semibold">{GRUPOS[g].nome}</h2><p className="mb-2.5 mt-0.5 text-[12px] text-muted-foreground">{GRUPOS[g].nota}</p>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{itens.map((s) => (
            <li key={s.id} className={cn(cartao, "flex flex-col p-4")}>
              <div className="flex items-start gap-3"><Placa s={s} /><div className="min-w-0 flex-1"><p className="text-[13px] font-semibold">{s.nome}</p><p className="text-[12px] leading-snug text-muted-foreground">{s.resumo}</p></div></div>
              {de(s.id).map((l) => <button key={l.id} onClick={() => setAbrir({ l })} className="mt-3 flex items-center gap-2.5 rounded-xl bg-muted/60 px-3 py-2.5 text-left hover:bg-muted"><span className={cn("size-2 shrink-0 rounded-full", !l.ativa ? "bg-muted-foreground" : l.ultimo?.ok === false ? "bg-destructive" : "bg-primary")} /><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{l.conta}</span><span className="block truncate text-[11.5px] text-muted-foreground">{s.destino && !l.destino ? `falta escolher: ${s.destino.toLowerCase()}` : l.destino?.nome || (l.ativa ? "ligada" : "pausada")}</span></span><Settings2 className="size-4 text-muted-foreground" /></button>)}
              {!(s.grupo === "canais" && de(s.id).length) && <button disabled={!ligadas} onClick={() => setNovo(s)} className={cn(de(s.id).length ? "mt-3 inline-flex items-center gap-1.5 self-start text-[12.5px] text-muted-foreground hover:text-foreground" : `${botaoLeve} mt-auto translate-y-0 self-start`)} style={de(s.id).length ? undefined : { marginTop: 16 }}><Plus className="size-4" /> {de(s.id).length ? "Ligar outra conta" : "Conectar"}</button>}
            </li>))}</ul></div>) })}
      {novo && <Conectar s={novo} onClose={() => setNovo(null)} onLigou={(l, destinos) => { setNovo(null); ler(); if (l.endereco || servico(l.servico)?.destino) setAbrir({ l, destinos }); else toast.success(`${novo.nome} conectado.`) }} />}
      {abrir && <Gerir l={abrir.l} iniciais={abrir.destinos} onClose={() => setAbrir(null)} onMudou={ler} />}
    </section>
  )
}

function Conectar({ s, onClose, onLigou }: { s: Servico; onClose: () => void; onLigou: (l: Ligada, d: Destino[]) => void }) {
  const [f, setF] = useState<Record<string, string>>({}), [indo, setIndo] = useState(false), [erro, setErro] = useState("")
  async function ligar(e: React.FormEvent) {
    e.preventDefault(); setIndo(true); setErro("")
    try { const r = await mandarJson("/api/integracoes", { servico: s.id, dados: f }); onLigou(r.ligada, r.destinos) } catch (e: any) { setErro(e.message) } finally { setIndo(false) }
  }
  return (
    <Janela titulo={`Conectar ${s.nome}`} onClose={onClose}>
      <ol className="space-y-2.5">{s.passos.map((p, i) => <li key={p} className="flex gap-3 text-[13px] leading-relaxed text-muted-foreground"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted font-mono text-[11px] text-foreground">{i + 1}</span>{p}</li>)}</ol>
      {s.id === "sheets" && <div className="mt-4 rounded-2xl bg-muted/50 p-3.5"><pre className="overflow-x-auto font-mono text-[11px] leading-relaxed">{CODIGO_PLANILHA}</pre><button type="button" onClick={() => copiar(CODIGO_PLANILHA)} className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"><Copy className="size-3.5" /> Copiar o código</button></div>}
      {s.ajuda && <a href={s.ajuda} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] text-elo hover:underline"><ExternalLink className="size-3.5" /> Abrir a página de {s.nome}</a>}
      <form onSubmit={ligar} className="mt-5 space-y-4">
        {s.campos.map((c, i) => <label key={c.k} className="block"><Rotulo>{c.nome}</Rotulo><input autoFocus={!i} required={!c.opcional} type={c.segredo ? "password" : "text"} autoComplete="off" spellCheck={false} placeholder={c.dica} className={campo} value={f[c.k] || ""} onChange={(e) => setF({ ...f, [c.k]: e.target.value })} /></label>)}
        {erro && <p role="alert" className="text-[13px] text-destructive">{erro}</p>}
        <div className="flex items-center justify-between gap-4"><p className="text-[12px] text-muted-foreground">A chave é guardada cifrada e não aparece de novo.</p><button disabled={indo} className={botao}>{indo && <Girando />} Conectar</button></div>
      </form>
    </Janela>
  )
}

function Gerir({ l: inicio, iniciais, onClose, onMudou }: { l: Ligada; iniciais?: Destino[]; onClose: () => void; onMudou: () => void }) {
  const [l, setL] = useState(inicio), [destinos, setDestinos] = useState<Destino[] | null>(iniciais || null), [indo, setIndo] = useState(""), s = servico(l.servico)!, canal = s.grupo === "canais"
  const buscar = useCallback(async () => { setIndo("destinos"); try { setDestinos((await mandarJson("/api/integracoes", { id: inicio.id, acao: "destinos" }, "PATCH")).destinos) } catch (e: any) { toast.error(e.message); setDestinos([]) } finally { setIndo("") } }, [inicio.id])
  useEffect(() => { if (s.destino && !iniciais) buscar() }, [s.destino, iniciais, buscar])
  async function mudar(o: Record<string, unknown>) { setIndo("mudar"); try { const r = await mandarJson("/api/integracoes", { id: l.id, ...o }, "PATCH"); setL(r.ligada); onMudou() } catch (e: any) { toast.error(e.message) } finally { setIndo("") } }
  async function testar() {
    setIndo("testar")
    try { const r = await mandarJson("/api/integracoes", { id: l.id, acao: "testar" }, "PATCH"); toast.success(canal ? "A conexão está funcionando." : "Teste enviado.", r.url ? { action: { label: "Ver", onClick: () => window.open(r.url, "_blank", "noopener") } } : undefined); setL({ ...l, ultimo: { em: new Date().toISOString(), ok: true } }) } catch (e: any) { toast.error(e.message); setL({ ...l, ultimo: { em: new Date().toISOString(), ok: false, erro: e.message } }) } finally { setIndo(""); onMudou() }
  }
  async function tirar() {
    if (!confirm(canal ? `Desconectar o ${s.nome}? As conversas ficam, mas mensagens novas param de chegar.` : `Desconectar o ${s.nome}? O que já foi criado lá continua lá.`)) return
    setIndo("tirar"); const r = await authFetch(`/api/integracoes?id=${l.id}`, { method: "DELETE" }).catch(() => null); setIndo("")
    if (r?.ok) { toast.success(`${s.nome} desconectado.`); onMudou(); onClose() } else toast.error("Não foi possível desconectar.")
  }
  const lista = destinos && l.destino && !destinos.some((d) => d.id === l.destino!.id) ? [l.destino, ...destinos] : destinos
  return (
    <Janela titulo={s.nome} onClose={onClose}>
      <div className="flex items-center gap-3"><Placa s={s} /><div className="min-w-0 flex-1"><p className="truncate text-[15px] font-semibold">{l.conta}</p><p className="text-[12px] text-muted-foreground">Conectada em {new Date(l.criada).toLocaleDateString("pt-BR")}</p></div><Chave ligada={l.ativa} disabled={!!indo || (!!s.destino && !l.destino)} rotulo={`Ligar ${s.nome}`} onChange={(v) => mudar({ ativa: v })} /></div>
      {l.ultimo && <p className={cn("mt-4 rounded-2xl px-4 py-2.5 text-[12.5px]", l.ultimo.ok ? "bg-verde/10 text-verde" : "bg-destructive/10 text-destructive")}>{l.ultimo.ok ? `Último envio deu certo, ${quando(l.ultimo.em)}.` : `Último envio falhou: ${l.ultimo.erro}`}</p>}
      {s.destino && <div className="mt-5"><Rotulo>{s.destino}</Rotulo><div className="flex gap-2"><select aria-label={s.destino} className={campo} disabled={!lista || !!indo} value={l.destino?.id || ""} onChange={(e) => e.target.value && mudar({ destino: e.target.value })}><option value="">{lista ? "Escolha" : "Buscando"}</option>{(lista || []).map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}</select><button type="button" onClick={buscar} disabled={!!indo} aria-label="Atualizar a lista" className={botaoLeve}>{indo === "destinos" ? <Girando /> : <RefreshCw className="size-4" />}</button></div>
        {destinos && !destinos.length && <p className="mt-2 text-[12.5px] text-amber-300">{s.id === "telegram_avisos" ? "O bot ainda não viu nenhuma conversa. Mande uma mensagem para ele e atualize a lista." : s.id === "notion" ? "Nenhum quadro liberado. No Notion, adicione a integração em Conexões e atualize." : "Nada encontrado nesta conta."}</p>}</div>}
      {!canal && <fieldset className="mt-5"><legend className="mb-2 text-sm font-medium">Quando avisar</legend><div className="flex flex-wrap gap-2">{Object.entries(EVENTOS).map(([k, nome]) => { const tem = l.eventos.includes(k); return <button key={k} type="button" aria-pressed={tem} disabled={!!indo} onClick={() => mudar({ eventos: tem ? l.eventos.filter((e) => e !== k) : [...l.eventos, k] })} className={cn("rounded-full border px-3 py-1.5 text-[12.5px]", tem ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground")}>{nome}</button> })}</div>{l.eventos.includes("message.received") && s.grupo !== "avisos" && <p className="mt-2 text-[12px] text-amber-300">Cada mensagem recebida cria um item novo. Pode ser muita coisa.</p>}</fieldset>}
      {s.id === "instagram" && l.endereco && <div className="mt-5 space-y-3 rounded-2xl bg-muted/50 p-4">{([["Endereço de callback", l.endereco], ["Código de verificação", l.codigo!]] as const).map(([a, v]) => <div key={a}><p className="text-[11.5px] text-muted-foreground">{a}</p><div className="flex items-center gap-2"><code className="min-w-0 flex-1 truncate font-mono text-[12px]">{v}</code><button onClick={() => copiar(v)} aria-label={`Copiar ${a.toLowerCase()}`} className="grid size-8 place-items-center rounded-full hover:bg-muted"><Copy className="size-4" /></button></div></div>)}<p className="text-[12px] text-muted-foreground">Cole os dois em Webhooks, no aplicativo da Meta, e assine o campo messages. O Instagram só deixa responder até 24 horas depois da última mensagem da pessoa.</p></div>}
      {s.id === "telegram" && <p className="mt-5 rounded-2xl bg-muted/50 px-4 py-3 text-[12.5px] text-muted-foreground">Quem escrever para <a href={`https://t.me/${l.conta.slice(1)}`} target="_blank" rel="noopener noreferrer" className="text-foreground underline underline-offset-2">{l.conta}</a> aparece em Conversas. No Telegram, a pessoa precisa escrever primeiro, e ele não informa se a mensagem foi lida.</p>}
      <div className="mt-6 flex items-center justify-between gap-2"><button onClick={tirar} disabled={!!indo} className="inline-flex items-center gap-1.5 text-[13px] text-destructive hover:underline"><Trash2 className="size-4" /> Desconectar</button><button onClick={testar} disabled={!!indo || (!!s.destino && !l.destino)} className={botao}>{indo === "testar" && <Girando />} Testar</button></div>
    </Janela>
  )
}

/** Na ficha do contato: cria um cartão na ferramenta de tarefas ligada. */
export function CriarTarefa({ contato, nome }: { contato: string; nome: string }) {
  const [ligadas, setLigadas] = useState<Ligada[]>([]), [aberta, setAberta] = useState(false), [indo, setIndo] = useState(false), [f, setF] = useState({ id: "", titulo: "", nota: "" })
  useEffect(() => { authFetch("/api/integracoes").then((r) => (r.ok ? r.json() : null)).then((d) => setLigadas((d?.ligadas || []).filter((l: Ligada) => l.ativa && servico(l.servico)?.tarefa))).catch(() => {}) }, [])
  if (!ligadas.length) return null
  async function criar(e: React.FormEvent) {
    e.preventDefault(); setIndo(true)
    try { const r = await mandarJson("/api/integracoes", { ...f, id: f.id || ligadas[0].id, acao: "tarefa", contato }, "PATCH"); setAberta(false); toast.success("Tarefa criada.", r.url ? { action: { label: "Abrir", onClick: () => window.open(r.url, "_blank", "noopener") } } : undefined) } catch (e: any) { toast.error(e.message) } finally { setIndo(false) }
  }
  return <>
    <button type="button" onClick={() => { setF({ id: ligadas[0].id, titulo: `Falar com ${nome}`, nota: "" }); setAberta(true) }} className={cn(botaoLeve, "mt-2 w-full")}><Plus className="size-4" /> Criar tarefa</button>
    {aberta && <Janela titulo="Criar tarefa" onClose={() => setAberta(false)}><form onSubmit={criar} className="space-y-4">
      <label className="block"><Rotulo>Onde</Rotulo><select className={campo} value={f.id} onChange={(e) => setF({ ...f, id: e.target.value })}>{ligadas.map((l) => <option key={l.id} value={l.id}>{servico(l.servico)!.nome}: {l.destino?.nome || l.conta}</option>)}</select></label>
      <label className="block"><Rotulo>O que fazer</Rotulo><input autoFocus required maxLength={200} className={campo} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></label>
      <label className="block"><Rotulo nota="opcional">Detalhes</Rotulo><textarea rows={3} maxLength={900} className={campo} value={f.nota} onChange={(e) => setF({ ...f, nota: e.target.value })} /></label>
      <button disabled={indo} className={`${botao} w-full`}>{indo && <Girando />} Criar</button></form></Janela>}
  </>
}
