"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Check, CheckCircle2, Copy, Crown, MessageCircle, Pencil, Plus, QrCode, RefreshCw, RotateCw, Settings2, Smartphone, Trash2, Unplug, Wifi, WifiOff } from "lucide-react"
import { toast } from "sonner"
import { authFetch } from "@/contexts/auth-context"
import { Carregando, Contar, Falhou, Girando, Grade, Linha, Icone, Numero as Dado, Selo, Tile, Vazio } from "@/components/ui/bento"
import { useSincronia, type Numero } from "@/hooks/use-sincronia"
import { quando } from "@/lib/datas"
import { telefone } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { AjustesNumero } from "./ajustes-numero"
import { Foto } from "./foto"
import { botao, botaoLeve, campo, Janela, Rotulo } from "./janela"

const PASSOS = ["Abra o WhatsApp no celular.", "No iPhone, toque em Configurações. No Android, toque nos três pontos.", "Toque em Dispositivos conectados e em Conectar dispositivo.", "Aponte a câmera para o código ao lado."]
const DUVIDAS = [
  ["O que vem do aparelho", "As conversas com pessoas e grupos que estão no aparelho, com nome, foto e as últimas mensagens. As mais antigas são buscadas quando você sobe a conversa."],
  ["Preciso deixar o celular ligado?", "Não o tempo todo. O WhatsApp desliga os aparelhos conectados se o celular passar cerca de 14 dias sem internet."],
  ["Alguém aparece com o número oculto", "O WhatsApp esconde o telefone de algumas pessoas. Dá para conversar normalmente; só o número não aparece."],
  ["O que significam as marcas da mensagem", "Uma marca: saiu daqui e ainda não chegou. Duas marcas: chegou e não foi lida. Duas azuis: foi lida. Quem desliga a confirmação de leitura nunca mostra as azuis."],
  ["Corro risco de perder o número?", "O WhatsApp bloqueia quem envia em massa para quem não pediu. Responda quem escreveu, use campanhas só com clientes e evite mandar muitas mensagens iguais em pouco tempo."],
  ["O código não funciona", "Atualize o WhatsApp do celular, confira a internet e gere outro código. O WhatsApp aceita até quatro aparelhos além do celular."],
]

export function WhatsappConnect() {
  const { numeros, limite, habilitado, falhou, andamento, carregar, sincronizar } = useSincronia()
  const [codigo, setCodigo] = useState<{ religar?: string } | null>(null), [renomear, setRenomear] = useState<Numero | null>(null), [tirar, setTirar] = useState<Numero | null>(null), [ocupado, setOcupado] = useState(""), [ajustes, setAjustes] = useState<Numero | null>(null)
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) carregar() }, 20000); return () => clearInterval(t) }, [carregar])

  const ligados = numeros?.filter((n) => n.status === "connected") || [], semTeto = limite >= 999, cabe = semTeto || ligados.length < limite, ultima = (numeros || []).map((n) => n.ultima).filter(Boolean).sort().at(-1)
  async function reiniciar(n: Numero) {
    setOcupado(n.id)
    const r = await authFetch("/api/whatsapp/connection", { method: "PATCH", body: JSON.stringify({ id: n.id, acao: "reiniciar" }) }).catch(() => null)
    setOcupado("")
    if (r?.ok) toast.success("Ligação reiniciada. Em alguns segundos as mensagens voltam."); else toast.error((await r?.json().catch(() => null))?.error || "Não foi possível reiniciar.")
    setTimeout(carregar, 4000)
  }
  async function remover(n: Numero, manter: boolean) {
    setTirar(null); setOcupado(n.id)
    const r = await authFetch(`/api/whatsapp/connection?id=${n.id}${manter ? "&manter=1" : ""}`, { method: "DELETE" }).catch(() => null)
    setOcupado("")
    if (r?.ok) toast.success(manter ? "Número desconectado." : "Número removido."); else toast.error("Não foi possível desconectar.")
    carregar()
  }

  if (falhou && !numeros) return <Tile><Falhou onTentar={carregar} /></Tile>
  if (!numeros) return <Grade><Carregando /><Carregando /><Carregando /><Carregando /></Grade>
  return (
    <div className="space-y-3">
      <Grade>
        <Dado rotulo="Números conectados" dica="Números ligados agora e quantos o seu plano permite." valor={<><Contar valor={ligados.length} />{!semTeto && <span className="text-muted-foreground"> de {limite}</span>}</>} nota={semTeto ? "sem limite no seu plano" : cabe ? "ainda cabe mais no seu plano" : "seu plano está completo"} tom={ligados.length ? "verde" : "ambar"} />
        <Dado rotulo="Conversas ativas" dica="Soma das conversas de todos os números ligados à conta." valor={<Contar valor={numeros.reduce((s, n) => s + n.conversas, 0)} />} nota="fora as arquivadas" href="/inbox" />
        <Dado className="max-sm:!col-span-2" rotulo="Última mensagem" dica="A mais recente entre todos os números. Se estiver velha demais, confira a conexão." valor={ultima ? quando(ultima) : "Nenhuma"} nota={ultima ? "recebida ou enviada" : "ainda não chegou nada"} />
        <section className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--sombra)]">
          <div><h2 className="text-[13px] font-semibold">{cabe ? "Mais um número" : "Limite do plano"}</h2><p className="mt-1 text-[13px] leading-snug">{!habilitado ? "A conexão ainda não foi habilitada pelo administrador." : cabe ? "Leva menos de um minuto, com o celular na mão." : "Mude de plano para ligar outro número."}</p></div>
          {cabe ? <button disabled={!habilitado} onClick={() => setCodigo({})} className="inline-flex w-fit items-center gap-2 rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground disabled:opacity-50"><Plus className="size-4" /> Conectar número</button> : <Link href="/gerenciar-plano" className="inline-flex w-fit items-center gap-2 rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground"><Crown className="size-4" /> Ver planos</Link>}
        </section>
      </Grade>

      {codigo && <Codigo religar={codigo.religar} onClose={() => { setCodigo(null); carregar() }} onLigou={(id) => { carregar(); sincronizar(id, 4) }} />}

      {!numeros.length && !codigo && <Tile><Vazio icone={QrCode} titulo="Nenhum número conectado">Conecte o WhatsApp para receber e responder as conversas por aqui.{habilitado && <span className="mt-4 block"><button onClick={() => setCodigo({})} className={botao}><QrCode className="size-4" /> Mostrar o código</button></span>}</Vazio></Tile>}
      <div className="grid gap-3 lg:grid-cols-2">
        {numeros.map((n) => {
          const ligado = n.status === "connected", trazendo = andamento?.id === n.id ? andamento : null
          return (
            <Tile key={n.id}>
              <div className="flex items-start gap-4">
                <span className="relative"><Foto nome={n.nome || n.label} url={n.foto} tamanho={84} /><span className={cn("absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full border-[3px] border-card", ligado ? "bg-verde text-white" : "bg-amber-400 text-black")}>{ligado ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}</span></span>
                <div className="min-w-0 flex-1">
                  <button onClick={() => setRenomear(n)} className="group flex max-w-full items-center gap-1.5 text-left"><span className="truncate text-[15px] font-semibold tracking-tight">{n.label || "WhatsApp"}</span><Pencil className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="sr-only">Mudar o nome</span></button>
                  <p className="truncate text-[13px] text-muted-foreground">{[n.nome, telefone(n.phone)].filter(Boolean).join(", ") || "número ainda não lido"}</p>
                </div>
                <Selo tom={n.servidor === "fora" ? "ambar" : ligado ? "verde" : "ambar"}>{n.servidor === "fora" ? "servidor sem resposta" : ligado ? "conectado" : "desconectado"}</Selo>
              </div>
              <dl className="mt-5 grid grid-cols-3 gap-2 text-[11px] text-muted-foreground">
                {[["Conversas", n.conversas.toLocaleString("pt-BR")], ["Última mensagem", n.ultima ? quando(n.ultima) : "nenhuma"], ["Sincronizado", n.sync?.fim ? quando(n.sync.fim) : "ainda não"]].map(([a, b]) => <div key={a} className="min-w-0 rounded-xl bg-muted/60 px-3 py-2.5"><dt className="truncate">{a}</dt><dd className="mt-0.5 truncate text-[13px] font-semibold tabular-nums text-foreground">{b}</dd></div>)}
              </dl>
              {trazendo && <div role="status" className="mt-4 text-[12px] text-muted-foreground"><div className="flex justify-between"><span>Trazendo as conversas, com {trazendo.mensagens.toLocaleString("pt-BR")} mensagens</span><span className="font-mono">{trazendo.feitas}/{trazendo.total}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${trazendo.total ? (trazendo.feitas / trazendo.total) * 100 : 4}%` }} /></div></div>}
              <div className="mt-5 flex flex-wrap gap-2">
                {ligado ? <>
                  <button onClick={() => sincronizar(n.id)} disabled={!!andamento} className={botao}><RefreshCw className={cn("size-4", trazendo && "animate-spin")} /> {trazendo ? "Trazendo" : "Trazer conversas"}</button>
                  <button onClick={() => reiniciar(n)} disabled={ocupado === n.id} className={botaoLeve}>{ocupado === n.id ? <Girando /> : <RotateCw className="size-4" />} Reiniciar</button>
                  <button onClick={() => setAjustes(n)} className={botaoLeve}><Settings2 className="size-4" /> Ajustes</button>
                  <button onClick={() => setTirar(n)} disabled={ocupado === n.id} className={cn(botaoLeve, "text-muted-foreground")}><Unplug className="size-4" /> Desconectar</button>
                </> : <>
                  <button onClick={() => setCodigo({ religar: n.id })} disabled={!cabe || !habilitado} className={botao}><QrCode className="size-4" /> Reconectar</button>
                  <button onClick={() => setTirar(n)} className={cn(botaoLeve, "text-destructive")}><Trash2 className="size-4" /> Remover</button>
                </>}
              </div>
            </Tile>
          )
        })}
      </div>

      <Tile titulo="Dúvidas comuns"><div className="grid gap-x-8 md:grid-cols-2">{DUVIDAS.map(([p, r]) => <details key={p} className="group border-t border-border py-3 md:[&:nth-child(-n+2)]:border-t-0 max-md:first:border-t-0"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-medium [&::-webkit-details-marker]:hidden">{p}<Plus className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-45" /></summary><p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{r}</p></details>)}</div></Tile>

      {ajustes && <AjustesNumero n={ajustes} onClose={() => setAjustes(null)} onMudou={carregar} />}
      {renomear && <Renomear n={renomear} onClose={() => setRenomear(null)} onSalvou={() => { setRenomear(null); carregar() }} />}
      {tirar && (
        <Janela titulo={tirar.status === "connected" ? "Desconectar este número?" : "Remover este número?"} onClose={() => setTirar(null)}>
          <p className="text-sm text-muted-foreground">{tirar.status === "connected" ? "As mensagens param de chegar aqui e as automações deste número param. No celular nada muda, e as conversas já trazidas continuam salvas." : "O cartão sai da tela. As conversas já trazidas continuam salvas."}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2"><button onClick={() => setTirar(null)} className={botaoLeve}>Voltar</button>{tirar.status === "connected" && <button onClick={() => remover(tirar, true)} className={botaoLeve}><Unplug className="size-4" /> Só desconectar</button>}<button onClick={() => remover(tirar, false)} className={cn(botao, "bg-destructive text-white")}><Trash2 className="size-4" /> {tirar.status === "connected" ? "Desconectar e remover" : "Remover"}</button></div>
        </Janela>
      )}
    </div>
  )
}

function Renomear({ n, onClose, onSalvou }: { n: Numero; onClose: () => void; onSalvou: () => void }) {
  const [label, setLabel] = useState(n.label || "")
  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    const r = await authFetch("/api/whatsapp/connection", { method: "PATCH", body: JSON.stringify({ id: n.id, label }) }).catch(() => null)
    if (r?.ok) { toast.success("Nome salvo."); onSalvou() } else toast.error("Não foi possível salvar.")
  }
  return <Janela titulo="Nome do número" onClose={onClose}><form onSubmit={salvar} className="space-y-4"><label className="block"><Rotulo nota="só você vê">Nome</Rotulo><input autoFocus required maxLength={60} className={campo} placeholder="Vendas, Suporte" value={label} onChange={(e) => setLabel(e.target.value)} /></label>
    {n.phone && <button type="button" onClick={() => navigator.clipboard?.writeText(`https://wa.me/${n.phone}`).then(() => toast.success("Link copiado."))} className="flex items-center gap-2 text-[13px] text-muted-foreground hover:text-foreground"><Copy className="size-4" /> Copiar o link wa.me deste número</button>}
    <div className="flex justify-end"><button className={botao}>Salvar</button></div></form></Janela>
}

/** Mostra o código, renova sozinho e avisa quando o celular o lê. */
function Codigo({ religar, onClose, onLigou }: { religar?: string; onClose: () => void; onLigou: (id: string) => void }) {
  const [estado, setEstado] = useState<"gerando" | "lendo" | "ligado" | "erro">("gerando"), [qr, setQr] = useState(""), [erro, setErro] = useState(""), [id, setId] = useState(religar), [nome, setNome] = useState(""), [foto, setFoto] = useState(""), [modo, setModo] = useState<"qr" | "numero">("qr"), [fone, setFone] = useState(""), [letras, setLetras] = useState("")
  const ligou = useRef(onLigou), comecou = useRef(false), cartao = useRef<HTMLDivElement>(null)
  ligou.current = onLigou
  const gerar = useCallback(async (qual?: string, numero?: string) => {
    setEstado("gerando"); setErro(""); setLetras("")
    const r = await authFetch("/api/whatsapp/connection", { method: "POST", body: JSON.stringify({ id: qual, numero }) }).catch(() => null), d = await r?.json().catch(() => null)
    if (!r?.ok || !d?.qr) { setErro(d?.error || "Sem conexão com o servidor."); return setEstado("erro") }
    setQr(d.qr); setLetras(d.codigo || ""); setId(d.connection.id); setEstado("lendo")
  }, [])
  useEffect(() => { if (comecou.current) return; comecou.current = true; gerar(religar); cartao.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }) }, [gerar, religar])
  useEffect(() => {
    if (estado !== "lendo" || !id) return
    let vivo = true, n = 0
    const t = setInterval(async () => {
      if (document.hidden) return
      if (++n > 80) { setErro("O código ficou muito tempo na tela e venceu."); return setEstado("erro") }
      const r = await authFetch(`/api/whatsapp/qr-status?id=${id}`).catch(() => null), d = r?.ok ? await r.json().catch(() => null) : null
      if (!vivo || !d) return
      if (d.status === "connected") { vivo = false; setNome([d.nome, telefone(d.phone)].filter(Boolean).join(", ")); setFoto(d.foto || ""); setEstado("ligado"); ligou.current(id) } else { if (d.qr) setQr(d.qr); if (d.codigo) setLetras(d.codigo) }
    }, 2500)
    return () => { vivo = false; clearInterval(t) }
  }, [estado, id])

  return (
    <div ref={cartao}><Tile titulo={estado === "ligado" ? "Número conectado" : "Conectar um número"} acao={<button onClick={onClose} className={botaoLeve}>{estado === "ligado" ? "Concluir" : "Cancelar"}</button>}>
      {estado === "ligado" ? (
        <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-center"><span className="relative"><Foto nome={nome} url={foto} tamanho={84} /><CheckCircle2 className="absolute -bottom-1 -right-1 size-7 rounded-full bg-card text-verde" /></span><div><p className="text-lg font-semibold tracking-tight">{nome || "Pronto"}</p><p className="text-[13px] text-muted-foreground">As conversas estão chegando. Você já pode sair desta tela: o que faltar continua sozinho.</p><Link href="/inbox" className={cn(botao, "mt-4")}><MessageCircle className="size-4" /> Ver as conversas</Link></div></div>
      ) : modo === "numero" ? (
        <div className="grid items-center gap-6 md:grid-cols-2 md:gap-10">
          <div className="space-y-4">
            <form onSubmit={(e) => { e.preventDefault(); gerar(id, fone) }}><label><Rotulo nota="com DDD">Número do WhatsApp</Rotulo><span className="flex gap-2"><input autoFocus inputMode="tel" required className={campo} placeholder="48 99999-0000" value={fone} onChange={(e) => setFone(e.target.value)} /><button disabled={estado === "gerando"} className={botao}>{estado === "gerando" && <Girando />} Gerar</button></span></label></form>
            {letras ? <div className="rounded-2xl bg-muted/50 p-5 text-center"><p className="text-[12px] text-muted-foreground">Digite no celular</p><p className="mt-2 font-mono text-[28px] font-semibold tracking-[0.12em] sm:text-[34px]">{letras.slice(0, 4)}-{letras.slice(4)}</p><button onClick={() => navigator.clipboard?.writeText(letras).then(() => toast.success("Código copiado."))} className={cn(botaoLeve, "mt-3")}><Copy className="size-4" /> Copiar</button></div>
              : erro ? <p role="alert" className="text-[13px] text-destructive">{erro}</p> : <p role="status" className="text-[13px] text-muted-foreground">{estado === "gerando" ? "Pedindo o código ao WhatsApp" : qr && fone ? "Esperando o código do WhatsApp." : "O WhatsApp dá um código de oito letras para digitar no celular, sem usar a câmera."}</p>}
            <button onClick={() => { setModo("qr"); if (estado !== "lendo") gerar(id) }} className="text-[13px] text-muted-foreground underline underline-offset-2 hover:text-foreground">Usar o código QR</button>
          </div>
          <ol className="space-y-1">{["No celular, abra Dispositivos conectados.", "Toque em Conectar dispositivo.", "Embaixo da câmera, toque em Conectar com número de telefone.", "Digite o código de oito letras."].map((p, i) => <li key={p}><Linha inicio={<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted font-mono text-[13px] font-semibold">{i + 1}</span>} titulo={<span className="whitespace-normal font-normal leading-snug">{p}</span>} /></li>)}</ol>
        </div>
      ) : (
        <div className="grid items-center gap-6 md:grid-cols-[auto_1fr] md:gap-10">
          <div className="mx-auto w-[260px] sm:w-[280px]">
            <div className="relative grid aspect-square place-items-center overflow-hidden rounded-2xl bg-white p-3">
              {qr && /* eslint-disable-next-line @next/next/no-img-element */ <img src={qr.startsWith("data:") ? qr : `data:image/png;base64,${qr}`} alt="Código QR para conectar o WhatsApp" className={cn("size-full transition", estado !== "lendo" && "opacity-10 blur-sm")} />}
              {estado === "gerando" && <Girando className="absolute size-8 text-neutral-500" />}
              {estado === "erro" && <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-3 px-6 text-center"><p className="text-sm font-medium text-neutral-900">{erro}</p><button onClick={() => gerar(id)} className={botao}><RefreshCw className="size-4" /> Gerar outro</button></div>}
            </div>
            <p role="status" className="mt-3 text-center text-[12px] text-muted-foreground">{estado === "gerando" ? "Gerando o código" : estado === "lendo" ? "Esperando o celular. O código se renova sozinho." : ""}</p>
            <button onClick={() => { setModo("numero"); setErro("") }} className="mx-auto mt-2 flex items-center gap-1.5 text-[12.5px] text-muted-foreground underline underline-offset-2 hover:text-foreground"><Smartphone className="size-3.5" /> Conectar com o número de telefone</button>
          </div>
          <ol className="space-y-1">{PASSOS.map((p, i) => <li key={p}><Linha inicio={<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted font-mono text-[13px] font-semibold">{i + 1}</span>} titulo={<span className="whitespace-normal font-normal leading-snug">{p}</span>} /></li>)}<li><Linha inicio={<Icone de={Check} tom="verde" />} titulo={<span className="whitespace-normal font-normal leading-snug text-muted-foreground">O celular continua funcionando normalmente.</span>} /></li></ol>
        </div>
      )}
    </Tile></div>
  )
}
