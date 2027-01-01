"use client"

// Lado direito das conversas quando nenhuma está aberta: o dia em números e quem espera resposta.
import { useState } from "react"
import { CircleDashed, MessageSquarePlus, UsersRound } from "lucide-react"
import { Delta, Linha, Numero, Risco, Selo, Tile, Vazio } from "@/components/ui/bento"
import { useAvisos } from "@/hooks/use-avisos"
import { usePainel } from "@/hooks/use-painel"
import { quando } from "@/lib/datas"
import { duracao, nomeDe, numero } from "@/lib/formato"
import { datasDe } from "@/lib/periodos"
import { Foto } from "./foto"
import { botao, botaoLeve } from "./janela"
import { Faixa, FaixaVazia } from "./topo"

export function SemConversa({ onNova }: { onNova: (q: "conversa" | "grupo" | "status") => void }) {
  const [[de, ate]] = useState(() => datasDe("7")), { d, erro } = usePainel({ de, ate, comparar: "periodo", canal: "" }), { itens, conversas, nao_lidas } = useAvisos(), a = d?.agora, p = d?.passado
  return (
    <div className="h-full overflow-y-auto p-5 lg:p-6">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-[15px] font-semibold tracking-tight">Últimos 7 dias</h2>
          <button type="button" onClick={() => onNova("status")} className={botaoLeve}><CircleDashed className="size-4" /> Publicar status</button>
          <button type="button" onClick={() => onNova("grupo")} className={botaoLeve}><UsersRound className="size-4" /> Novo grupo</button>
          <button type="button" onClick={() => onNova("conversa")} className={botao}><MessageSquarePlus className="size-4" /> Nova conversa</button>
        </div>
        {!d || !a ? !erro && <FaixaVazia /> : <Faixa className="lg:grid-cols-2 xl:grid-cols-4">
          <Numero rotulo="Conversas" valor={numero(a.conversas)} delta={<Delta agora={a.conversas} antes={p?.conversas} />} dica="Conversas com pelo menos uma mensagem nos últimos 7 dias. Grupos ficam de fora." />
          <Numero rotulo="Recebidas" valor={numero(a.recebidas)} delta={<Delta agora={a.recebidas} antes={p?.recebidas} />} dica="Mensagens que as pessoas mandaram para você." />
          <Numero rotulo="Enviadas" valor={numero(a.enviadas)} delta={<Delta agora={a.enviadas} antes={p?.enviadas} />} dica="Mensagens que saíram daqui ou do seu celular." />
          <Numero rotulo="Tempo até responder" valor={a.resposta === null ? <Risco /> : duracao(a.resposta)} delta={a.resposta !== null && <Delta agora={a.resposta} antes={p?.resposta} menorMelhor />} dica="Da primeira mensagem sem resposta até a sua seguinte. Metade das respostas saiu antes desse tempo." />
        </Faixa>}
        <Tile titulo="Esperando resposta" dica="Conversas com mensagem que você ainda não leu, da mais nova para a mais antiga." acao={<Selo tom={conversas ? "ambar" : "verde"}>{conversas ? `${numero(nao_lidas)} não ${nao_lidas === 1 ? "lida" : "lidas"}` : "em dia"}</Selo>}>
          {!itens.length ? <Vazio titulo="Tudo respondido">Quando alguém escrever, aparece aqui.</Vazio> : <div className="-mx-2">{itens.slice(0, 6).map((x) => <Linha key={x.id} href={`/inbox?c=${x.id}`} inicio={<Foto id={x.contact?.id} nome={x.contact?.name} url={x.contact?.avatar_url} tamanho={36} />} titulo={nomeDe(x.contact)} nota={x.last_message || "Mensagem nova"} fim={<span className="flex shrink-0 items-center gap-2 text-[12px] text-muted-foreground">{quando(x.last_message_at)}{x.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-verde px-1.5 text-[11px] font-semibold text-white">{x.unread}</span>}</span>} />)}</div>}
        </Tile>
      </div>
    </div>
  )
}
