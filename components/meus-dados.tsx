"use client";

import { useState } from "react";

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

  const botao = { minHeight: 44, padding: "0 16px", borderRadius: 10, border: "1px solid color-mix(in srgb, currentColor 30%, transparent)", background: "transparent", color: "inherit", fontWeight: 600, fontSize: 14, cursor: "pointer" } as const;
  return (
    <section aria-labelledby="meus-dados-titulo" style={{ marginTop: 32, padding: 24, borderRadius: 16, border: "1px solid color-mix(in srgb, currentColor 16%, transparent)" }}>
      <h2 id="meus-dados-titulo" style={{ fontSize: 18, fontWeight: 650, margin: 0 }}>Seus dados e seus direitos</h2>
      <p style={{ margin: "6px 0 16px", fontSize: 14, opacity: 0.8, maxWidth: 640 }}>
        Veja tudo o que guardamos da sua conta, corrija ou peça para apagar. Os detalhes estão na <a href="/legal/privacidade" style={{ textDecoration: "underline" }}>Política de Privacidade</a>.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button type="button" onClick={baixar} disabled={ocupado} style={botao}>Baixar meus dados</button>
        {(Object.keys(TEXTO) as Acao[]).filter((a) => a !== "reembolso" || reembolso).map((a) => (
          <button key={a} type="button" aria-expanded={acao === a} onClick={() => { setAcao(acao === a ? null : a); setAviso(""); }} style={botao}>{TEXTO[a].botao}</button>
        ))}
      </div>
      {acao && (
        <form onSubmit={enviar} style={{ marginTop: 16, maxWidth: 560 }}>
          <p style={{ fontSize: 14, margin: "0 0 10px" }}>{TEXTO[acao].ajuda}</p>
          <label style={{ display: "block", fontSize: 14, fontWeight: 600 }}>
            {acao === "duvida" ? "O que você precisa?" : "Quer contar o motivo? (opcional)"}
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} required={acao === "duvida"} maxLength={1500} rows={3}
              style={{ display: "block", width: "100%", marginTop: 6, padding: 12, borderRadius: 10, border: "1px solid color-mix(in srgb, currentColor 30%, transparent)", background: "transparent", color: "inherit", fontWeight: 400 }} />
          </label>
          <button type="submit" disabled={ocupado} style={{ ...botao, marginTop: 10 }}>{ocupado ? "Enviando" : "Confirmar pedido"}</button>
        </form>
      )}
      {aviso && <p role="status" style={{ marginTop: 14, fontSize: 14 }}>{aviso}</p>}
    </section>
  );
}
