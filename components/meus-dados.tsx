"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { botao, botaoLeve, campo, Rotulo } from "@/components/crm/janela";
import { Tile } from "@/components/ui/bento";
import { cn } from "@/lib/utils";

type Acao = "exclusao" | "reembolso" | "duvida";
const TEXTO: Record<Acao, { botao: string; ajuda: string }> = {
  exclusao: { botao: "Pedir a exclusão da conta", ajuda: "Apagamos seus dados em até 15 dias. Só fica o que a lei manda guardar, como o registro de pagamento." },
  reembolso: { botao: "Pedir reembolso", ajuda: "Até 7 dias depois da compra, sem precisar explicar o motivo." },
  duvida: { botao: "Falar sobre meus dados", ajuda: "Corrigir um dado, saber onde ele é usado ou retirar uma autorização." },
};

/** Direitos do cliente: baixar o que está guardado, corrigir, pedir reembolso e pedir a exclusão. */
export function MeusDados({ token, reembolso = true }: { token?: () => Promise<string | undefined | null>; reembolso?: boolean }) {
  const [acao, setAcao] = useState<Acao | null>(null);
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function chamar(init: RequestInit = {}) {
    const t = token ? await token() : null;
    return fetch("/api/meus-dados", { ...init, headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) } });
  }
  async function baixar() {
    setOcupado(true); setAviso("");
    try {
      const r = await chamar();
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error);
      const u = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = u; a.download = "meus-dados.json"; a.click();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
      setAviso("Arquivo baixado.");
    } catch (e) { setAviso((e as Error).message || "Não foi possível baixar agora."); } finally { setOcupado(false); }
  }
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setOcupado(true); setAviso("");
    try {
      const r = await chamar({ method: "POST", body: JSON.stringify({ acao, texto }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error);
      setAviso("Pedido registrado. A resposta vai para o e-mail da sua conta."); setAcao(null); setTexto("");
    } catch (err) { setAviso((err as Error).message || "Não foi possível enviar agora."); } finally { setOcupado(false); }
  }

  return (
    <Tile titulo="Seus dados e seus direitos" nota={<>Veja tudo o que guardamos da sua conta, corrija ou peça para apagar. Os detalhes estão na <a href="/legal/privacidade" className="text-elo hover:underline">Política de Privacidade</a>.</>}>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={baixar} disabled={ocupado} className={botaoLeve}><Download className="size-4" /> Baixar meus dados</button>
        {(Object.keys(TEXTO) as Acao[]).filter((a) => a !== "reembolso" || reembolso).map((a) => (
          <button key={a} type="button" aria-expanded={acao === a} onClick={() => { setAcao(acao === a ? null : a); setAviso(""); }} className={cn(botaoLeve, acao === a && "bg-secondary")}>{TEXTO[a].botao}</button>
        ))}
      </div>
      {acao && (
        <form onSubmit={enviar} className="mt-4 max-w-xl space-y-3 rounded-xl bg-muted/60 p-4">
          <p className="text-[13px]">{TEXTO[acao].ajuda}</p>
          <label className="block"><Rotulo nota={acao === "duvida" ? undefined : "opcional"}>{acao === "duvida" ? "O que você precisa?" : "Quer contar o motivo?"}</Rotulo><textarea value={texto} onChange={(e) => setTexto(e.target.value)} required={acao === "duvida"} maxLength={1500} rows={3} className={campo} /></label>
          <button type="submit" disabled={ocupado} className={botao}>{ocupado ? "Enviando" : "Confirmar pedido"}</button>
        </form>
      )}
      {aviso && <p role="status" className="mt-3 text-[13px]">{aviso}</p>}
    </Tile>
  );
}
