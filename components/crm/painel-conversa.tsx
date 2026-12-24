"use client"

import { useCallback, useEffect, useState } from "react"
import { Ban, Copy, LogOut, Pencil, Plus, ShieldCheck, ShieldOff, Star, UserMinus, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { Girando, Pills } from "@/components/ui/bento"
import { dia } from "@/lib/datas"
import { telefone } from "@/lib/formato"
import { MARCA } from "@/lib/wa-contatos"
import { cn } from "@/lib/utils"
import { EscolherContato } from "./escolher-contato"
import { Flutua, ItemMenu } from "./flutua"
import { Foto } from "./foto"
import { botao, campo, Janela } from "./janela"
import { mandarJson } from "./janelas-conversa"
import { Midia, Resumo, Texto, type Msg } from "./mensagem"

type Aba = "midia" | "docs" | "links" | "estrelas"
/** Fotos e vídeos, documentos, links e mensagens com estrela da conversa. */
export function Galeria({ conversa, onAmpliar, onIr }: { conversa: string; onAmpliar: (u: string) => void; onIr: (m: Msg) => void }) {
  const [aba, setAba] = useState<Aba>("midia"), [l, setL] = useState<Msg[] | null>(null)
  useEffect(() => { let vale = true; setL(null); authFetch(`/api/conversations?id=${conversa}&ver=${aba}`).then((r) => r.json()).then((d) => { if (vale) setL(d.messages || []) }).catch(() => { if (vale) setL([]) }); return () => { vale = false } }, [conversa, aba])
  return (
    <section className="px-5 pt-5" aria-label="Arquivos da conversa">
      <Pills rotulo="Arquivos da conversa" valor={aba} onChange={setAba} opcoes={[{ id: "midia", nome: "Mídia" }, { id: "docs", nome: "Docs" }, { id: "links", nome: "Links" }, { id: "estrelas", nome: "Estrelas" }] as const} />
      <div className="mt-3 max-h-80 overflow-y-auto">
        {!l ? <div className="grid h-20 place-items-center"><Girando /></div> : !l.length ? <p className="py-5 text-center text-[13px] text-muted-foreground">{aba === "estrelas" ? "Nenhuma mensagem com estrela." : "Nada por aqui."}</p>
          : aba === "midia" ? <div className="grid grid-cols-3 gap-1">{l.map((m) => <Midia key={m.id} m={m} tipo={MARCA.exec(m.body)?.[1] || "imagem"} legenda="" quadrada onAmpliar={onAmpliar} />)}</div>
          : <div className="space-y-1">{l.map((m) => aba === "docs" ? <Midia key={m.id} m={m} tipo="documento" legenda={m.body.replace(MARCA, "")} onAmpliar={onAmpliar} />
            : <div key={m.id} className="rounded-xl border border-border p-2.5 text-[13px]"><div className="line-clamp-3 [overflow-wrap:anywhere]">{aba === "links" ? <Texto>{m.body}</Texto> : <Resumo texto={m.body} />}</div><button type="button" onClick={() => onIr(m)} className="mt-1 font-mono text-[11px] text-muted-foreground hover:text-foreground">{dia(m.created_at)}, ver na conversa</button></div>)}</div>}
      </div>
    </section>
  )
}

export type Membro = { id: string; fone: string; admin: boolean; nome: string; eu: boolean }
export type DadosGrupo = { nome: string; descricao: string; participantes: Membro[]; souAdmin: boolean }

/** Descrição, participantes, convite e saída do grupo. */
export function PainelGrupo({ conversa, grupo, onMudou, onSaiu, onConversar }: { conversa: string; grupo: DadosGrupo | null | "erro"; onMudou: () => void; onSaiu: () => void; onConversar: (fone: string) => void }) {
  const [edita, setEdita] = useState<"nome" | "descricao" | null>(null), [texto, setTexto] = useState(""), [indo, setIndo] = useState(false), [menu, setMenu] = useState<{ m: Membro; r: DOMRect } | null>(null), [pondo, setPondo] = useState(false)
  const mudar = useCallback(async (acao: string, mais: Record<string, unknown>, certo: string) => {
    setIndo(true)
    try { const r = await mandarJson("/api/whatsapp/grupo", { conversa, acao, ...mais }); if (certo) toast.success(certo); onMudou(); return r } catch (e: any) { toast.error(e.message) } finally { setIndo(false) }
  }, [conversa, onMudou])
  if (grupo === "erro") return <p className="px-5 pt-5 text-[13px] text-muted-foreground">O WhatsApp não entregou os dados deste grupo. O número pode ter saído dele ou estar desconectado.</p>
  if (!grupo) return <div className="grid h-24 place-items-center"><Girando /></div>
  const alvo = (m: Membro) => [m.fone || m.id.split("@")[0]], nomeDe = (m: Membro) => (m.eu ? "Você" : m.nome || telefone(m.fone) || `Participante ${m.id.replace(/\D/g, "").slice(-4)}`)
  return (
    <section className="space-y-4 px-5 pt-1" aria-label="Dados do grupo">
      {edita ? <form onSubmit={async (e) => { e.preventDefault(); if (await mudar(edita, { texto }, "Grupo atualizado.")) setEdita(null) }} className="space-y-2">{edita === "nome" ? <input autoFocus aria-label="Nome do grupo" className={campo} maxLength={100} value={texto} onChange={(e) => setTexto(e.target.value)} /> : <textarea autoFocus aria-label="Descrição do grupo" rows={4} className={campo} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} />}<div className="flex justify-end gap-2"><button type="button" onClick={() => setEdita(null)} className="px-3 text-sm text-muted-foreground">Cancelar</button><button disabled={indo} className={botao}>Salvar</button></div></form>
        : <div className="rounded-2xl border border-border p-3 text-[13px]"><p className="whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">{grupo.descricao || "Sem descrição."}</p>{grupo.souAdmin && <p className="mt-2 flex gap-4 text-[12px]"><button type="button" onClick={() => { setTexto(grupo.nome); setEdita("nome") }} className="flex items-center gap-1 hover:underline"><Pencil className="size-3" /> Nome</button><button type="button" onClick={() => { setTexto(grupo.descricao); setEdita("descricao") }} className="flex items-center gap-1 hover:underline"><Pencil className="size-3" /> Descrição</button></p>}</div>}
      <div>
        <h3 className="mb-1 flex items-center justify-between text-[13px] font-medium"><span>{grupo.participantes.length} participantes</span>{grupo.souAdmin && <button type="button" onClick={() => setPondo(true)} className="flex items-center gap-1 text-primary hover:underline"><UserPlus className="size-4" /> Adicionar</button>}</h3>
        <ul className="max-h-72 overflow-y-auto">{grupo.participantes.map((m) => (
          <li key={m.id}><button type="button" disabled={m.eu} onClick={(e) => setMenu({ m, r: e.currentTarget.getBoundingClientRect() })} className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left enabled:hover:bg-muted/60"><Foto nome={nomeDe(m)} url="" tamanho={34} /><span className="min-w-0 flex-1"><span className="block truncate text-[13px]">{nomeDe(m)}</span>{m.nome && m.fone && !m.eu && <span className="block font-mono text-[10px] text-muted-foreground">{telefone(m.fone)}</span>}</span>{m.admin && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] text-primary">admin</span>}</button></li>
        ))}</ul>
      </div>
      <div className="space-y-1">
        {grupo.souAdmin && <ItemMenu icone={Copy} onClick={async () => { const r = await mudar("convite", {}, ""); if (r?.link) navigator.clipboard?.writeText(r.link).then(() => toast.success("Link do convite copiado."), () => toast.message(r.link)) }}>Copiar o link do convite</ItemMenu>}
        <ItemMenu icone={LogOut} perigo onClick={async () => { if (confirm("Sair deste grupo no WhatsApp? Para voltar, alguém precisa convidar você.") && (await mudar("sair", {}, "Você saiu do grupo."))) onSaiu() }}>Sair do grupo</ItemMenu>
      </div>
      {menu && <Flutua ancora={menu.r} onClose={() => setMenu(null)} rotulo={nomeDe(menu.m)}>
        {menu.m.fone && <ItemMenu icone={Plus} onClick={() => { setMenu(null); onConversar(menu.m.fone) }}>Conversar</ItemMenu>}
        {grupo.souAdmin && <><ItemMenu icone={menu.m.admin ? ShieldOff : ShieldCheck} onClick={() => { const m = menu.m; setMenu(null); mudar(m.admin ? "demote" : "promote", { numeros: alvo(m) }, "Grupo atualizado.") }}>{menu.m.admin ? "Tirar de admin" : "Tornar admin"}</ItemMenu>
          <ItemMenu icone={UserMinus} perigo onClick={() => { const m = menu.m; setMenu(null); if (confirm(`Remover ${nomeDe(m)} do grupo?`)) mudar("remove", { numeros: alvo(m) }, "Pessoa removida.") }}>Remover do grupo</ItemMenu></>}
        {!menu.m.fone && !grupo.souAdmin && <p className="px-3 py-2 text-[12px] text-muted-foreground">O WhatsApp esconde o número desta pessoa.</p>}
      </Flutua>}
      {pondo && <Janela titulo="Adicionar ao grupo" onClose={() => setPondo(false)}><EscolherContato onEscolher={async (p) => { if (!p.phone) return toast.error("Este contato não tem número."); setPondo(false); await mudar("add", { numeros: [p.phone] }, "Convite enviado ao WhatsApp.") }} /></Janela>}
    </section>
  )
}

/** Bloquear ou liberar, no fim da ficha da pessoa. */
export function Bloqueio({ contato, nome, bloqueado, onMudou }: { contato: string; nome: string; bloqueado: boolean; onMudou: () => void }) {
  const mudar = async (bloquear: boolean) => { if (bloquear && !confirm(`Bloquear ${nome} no seu WhatsApp? A pessoa não consegue mais mandar mensagens.`)) return; try { await mandarJson("/api/whatsapp/novo", { contato, bloquear }, "PATCH"); toast.success(bloquear ? "Contato bloqueado." : "Contato liberado."); onMudou() } catch (e: any) { toast.error(e.message) } }
  return <div className="px-3 pb-6">{bloqueado ? <ItemMenu icone={ShieldCheck} onClick={() => mudar(false)}>Desbloquear {nome.split(" ")[0]}</ItemMenu> : <ItemMenu icone={Ban} perigo onClick={() => mudar(true)}>Bloquear no WhatsApp</ItemMenu>}</div>
}

export type ItemGeral = Msg & { conversation_id: string; conversation: { id: string; contact: { id: string; name: string | null; phone: string | null; avatar_url: string | null } } }
/** Ligações, estrelas e resultados da busca em todas as conversas. */
export function ListaGeral({ itens, vazio, onAbrir }: { itens: ItemGeral[] | null; vazio: string; onAbrir: (i: ItemGeral) => void }) {
  if (!itens) return <div className="grid h-24 place-items-center"><Girando /></div>
  if (!itens.length) return <p className="px-6 py-8 text-center text-[13px] text-muted-foreground">{vazio}</p>
  return <>{itens.map((i) => { const c = i.conversation.contact, perdida = /^\[ligação\].*perdida/.test(i.body); return (
    <button key={i.id} type="button" onClick={() => onAbrir(i)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-muted/50"><Foto id={c?.id} nome={c?.name} url={c?.avatar_url} tamanho={40} /><span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-2"><span className={cn("truncate text-[14px] font-medium", perdida && "text-red-400")}>{c?.name || telefone(c?.phone)}</span><span className="shrink-0 font-mono text-[10px] text-muted-foreground">{dia(i.created_at)}</span></span><span className="block truncate text-[12px] text-muted-foreground">{i.extra?.e ? <Star className="mr-1 inline size-3 fill-current" aria-hidden /> : null}<Resumo texto={i.body} /></span></span></button>
  ) })}</>
}
