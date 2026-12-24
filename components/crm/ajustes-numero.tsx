"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { BadgeCheck, Camera, Copy, ExternalLink, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { Falhou, Girando, Pills } from "@/components/ui/bento"
import { telefone } from "@/lib/formato"
import type { Numero } from "@/hooks/use-sincronia"
import type { Comportamento, Privacidade } from "@/lib/evolution"
import { Chave } from "./chave"
import { Foto } from "./foto"
import { botao, botaoLeve, campo, Janela, Rotulo } from "./janela"
import { mandarJson } from "./janelas-conversa"

type Dados = { nome: string; foto: string; recado: string; comercial: boolean; email: string; site: string; descricao: string; privacidade: Privacidade | null; comportamento: Comportamento | null }
const QUEM = [["all", "Todos"], ["contacts", "Meus contatos"], ["contact_blacklist", "Contatos, menos os que escolhi no celular"], ["none", "Ninguém"]]
const PRIVACIDADE: [keyof Privacidade, string, string[][]][] = [
  ["last", "Visto por último", QUEM], ["online", "Online", [["all", "Todos"], ["match_last_seen", "Igual a visto por último"]]], ["profile", "Foto do perfil", QUEM], ["status", "Recado", QUEM], ["groupadd", "Quem pode me pôr em grupos", QUEM],
  ["readreceipts", "Confirmação de leitura", [["all", "Ligada"], ["none", "Desligada"]]],
]

/** Reduz a foto para um quadrado de 640 px antes de enviar. */
async function quadrado(f: File): Promise<string> {
  const b = await createImageBitmap(f), lado = Math.min(b.width, b.height), c = document.createElement("canvas")
  c.width = c.height = Math.min(640, lado)
  c.getContext("2d")!.drawImage(b, (b.width - lado) / 2, (b.height - lado) / 2, lado, lado, 0, 0, c.width, c.height)
  return c.toDataURL("image/jpeg", 0.9)
}

export function AjustesNumero({ n, onClose, onMudou }: { n: Numero; onClose: () => void; onMudou: () => void }) {
  const [aba, setAba] = useState<"perfil" | "privacidade" | "comportamento" | "link">("perfil"), [d, setD] = useState<Dados | null>(null), [erro, setErro] = useState(false), [indo, setIndo] = useState(""), [msg, setMsg] = useState("")
  const arquivo = useRef<HTMLInputElement>(null)
  const ler = useCallback(async () => { setErro(false); const r = await authFetch(`/api/whatsapp/aparelho?id=${n.id}`).catch(() => null); if (r?.ok) setD(await r.json()); else setErro(true) }, [n.id])
  useEffect(() => { ler() }, [ler])
  async function mudar(acao: string, valor: unknown, certo: string) {
    setIndo(acao)
    try { await mandarJson("/api/whatsapp/aparelho", { id: n.id, acao, valor }, "PATCH"); toast.success(certo); if (["nome", "foto"].includes(acao)) { onMudou(); await ler() } return true } catch (e: any) { toast.error(e.message); return false } finally { setIndo("") }
  }
  const link = `https://wa.me/${n.phone}${msg.trim() ? `?text=${encodeURIComponent(msg.trim())}` : ""}`
  return (
    <Janela larga titulo={`Ajustes de ${n.label || "WhatsApp"}`} onClose={onClose}>
      <Pills rotulo="Ajustes" valor={aba} onChange={setAba} className="mb-5" opcoes={[{ id: "perfil", nome: "Perfil" }, { id: "privacidade", nome: "Privacidade" }, { id: "comportamento", nome: "Comportamento" }, { id: "link", nome: "Link de conversa" }] as const} />
      {aba === "link" ? (
        <div className="space-y-4">
          <label className="block"><Rotulo nota="opcional">Mensagem que já vem escrita</Rotulo><textarea rows={3} maxLength={500} className={campo} placeholder="Oi, vim pelo site e quero saber mais." value={msg} onChange={(e) => setMsg(e.target.value)} /></label>
          <p className="rounded-2xl bg-muted/50 px-4 py-3 font-mono text-[12px] [overflow-wrap:anywhere]">{link}</p>
          <div className="flex flex-wrap gap-2"><button onClick={() => navigator.clipboard?.writeText(link).then(() => toast.success("Link copiado."))} className={botao}><Copy className="size-4" /> Copiar o link</button><a href={link} target="_blank" rel="noopener noreferrer" className={botaoLeve}><ExternalLink className="size-4" /> Testar</a></div>
          <p className="text-[12px] text-muted-foreground">Ponha no site, no Instagram ou no cartão. Quem toca abre uma conversa com este número.</p>
        </div>
      ) : erro ? <Falhou onTentar={ler} /> : !d ? <div className="grid h-48 place-items-center"><Girando className="size-6" /></div>
        : aba === "perfil" ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-5"><Foto nome={d.nome || n.label} url={d.foto} tamanho={104} /><div className="min-w-0 flex-1 space-y-2"><p className="flex items-center gap-1.5 text-[16px] font-semibold">{d.nome || "Sem nome"}{d.comercial && <BadgeCheck className="size-4 text-primary" aria-label="Conta comercial" />}</p><p className="font-mono text-[12px] text-muted-foreground">{telefone(n.phone)}</p>
              <div className="flex flex-wrap gap-2"><button disabled={!!indo} onClick={() => arquivo.current?.click()} className={botaoLeve}>{indo === "foto" ? <Girando /> : <Camera className="size-4" />} Trocar foto</button>{d.foto && <button disabled={!!indo} onClick={() => { if (confirm("Tirar a foto do seu WhatsApp?")) mudar("foto", "", "Foto retirada.") }} className={botaoLeve}><Trash2 className="size-4" /> Tirar</button>}</div>
              <input ref={arquivo} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { await mudar("foto", await quadrado(f), "Foto trocada no WhatsApp.") } catch { toast.error("Não foi possível ler esta imagem.") } }} /></div></div>
            {([["nome", "Nome", 25, d.nome, "Nome trocado no WhatsApp."], ["recado", "Recado", 139, d.recado, "Recado trocado no WhatsApp."]] as const).map(([k, rot, max, valor, certo]) => <form key={k} onSubmit={(e) => { e.preventDefault(); mudar(k, String(new FormData(e.currentTarget).get("v") || ""), certo) }}><label><Rotulo nota={`até ${max} letras`}>{rot}</Rotulo><span className="flex gap-2"><input name="v" key={valor} required maxLength={max} defaultValue={valor} className={campo} /><button disabled={!!indo} className={botao}>{indo === k && <Girando />} Salvar</button></span></label></form>)}
            {(d.descricao || d.email || d.site) && <div className="rounded-2xl bg-muted/50 p-4 text-[13px]"><p className="mb-1 text-[11px] text-muted-foreground">Dados da conta comercial, mudam no celular</p>{[d.descricao, d.email, d.site].filter(Boolean).map((x) => <p key={x} className="[overflow-wrap:anywhere]">{x}</p>)}</div>}
            <p className="text-[12px] text-muted-foreground">O que muda aqui vale no WhatsApp de verdade, para todos os seus contatos.</p>
          </div>
        ) : aba === "privacidade" ? (!d.privacidade ? <p className="py-8 text-center text-[13px] text-muted-foreground">O WhatsApp não entregou as escolhas de privacidade agora.</p> :
          <form onSubmit={(e) => { e.preventDefault(); mudar("privacidade", d.privacidade, "Privacidade salva no WhatsApp.") }} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">{PRIVACIDADE.map(([k, nome, op]) => <label key={k} className="block"><Rotulo>{nome}</Rotulo><select className={campo} value={d.privacidade![k]} onChange={(e) => setD({ ...d, privacidade: { ...d.privacidade!, [k]: e.target.value } })}>{op.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>)}</div>
            {d.privacidade.readreceipts === "none" && <p className="rounded-2xl bg-amber-400/10 px-4 py-3 text-[12.5px] text-amber-200">Com a confirmação de leitura desligada, você também deixa de ver as duas marcas azuis das suas mensagens.</p>}
            <div className="flex items-center justify-between gap-3"><p className="text-[12px] text-muted-foreground">Ao salvar, a ligação recomeça e as mensagens voltam em alguns segundos.</p><button disabled={!!indo} className={botao}>{indo && <Girando />} Salvar</button></div>
          </form>
        ) : !d.comportamento ? <p className="py-8 text-center text-[13px] text-muted-foreground">O servidor não entregou os ajustes agora.</p> : (
          <div className="divide-y divide-border">
            {([["rejectCall", "Recusar ligações", "Quem ligar para este número recebe a recusa na hora."], ["alwaysOnline", "Aparecer sempre online", "Mostra o número online mesmo sem ninguém no painel."], ["readMessages", "Marcar tudo como lido", "Quem escreve vê as duas marcas azuis assim que a mensagem chega, mesmo sem ninguém ler."]] as const).map(([k, nome, nota]) => (
              <div key={k} className="flex items-center justify-between gap-4 py-4 first:pt-0"><span><span className="block text-[14px] font-medium">{nome}</span><span className="block text-[12.5px] text-muted-foreground">{nota}</span></span><Chave rotulo={nome} disabled={!!indo} ligada={d.comportamento![k]} onChange={async (v) => { if (await mudar("comportamento", { [k]: v }, "Ajuste salvo.")) setD({ ...d, comportamento: { ...d.comportamento!, [k]: v } }) }} /></div>))}
            {d.comportamento.rejectCall && <form className="pt-4" onSubmit={(e) => { e.preventDefault(); mudar("comportamento", { msgCall: String(new FormData(e.currentTarget).get("v") || "") }, "Mensagem salva.") }}><label><Rotulo nota="opcional">Mensagem para quem ligou</Rotulo><span className="flex gap-2"><input name="v" maxLength={500} defaultValue={d.comportamento.msgCall} placeholder="Não atendemos ligações. Escreva por aqui." className={campo} /><button disabled={!!indo} className={botao}>Salvar</button></span></label></form>}
          </div>
        )}
    </Janela>
  )
}
