// Janela de aceite antes do pagamento. Resolve true só quando a pessoa marca a caixa e confirma.
export type Ciclo = "mensal" | "anual" | "unico";

const RENOVA: Record<Ciclo, string> = {
  mensal: "A assinatura renova sozinha todo mês, pelo valor mostrado na tela de pagamento, até você cancelar.",
  anual: "A assinatura renova sozinha uma vez por ano, pelo valor mostrado na tela de pagamento, até você cancelar.",
  unico: "É um pagamento único. Não há renovação.",
};

export function pedirAceite(ciclo: Ciclo): Promise<boolean> {
  return new Promise((resolver) => {
    const d = document.createElement("dialog");
    d.setAttribute("aria-labelledby", "aceite-titulo");
    d.style.cssText = "box-sizing:border-box;margin:auto;width:min(460px,calc(100vw - 32px));border:0;border-radius:16px;padding:24px;background:#fff;color:#1b1b1f;font:400 15px/1.55 system-ui,sans-serif;box-shadow:0 24px 70px rgba(0,0,0,.35)";
    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, texto = "", css = "") => {
      const e = document.createElement(tag);
      e.textContent = texto;
      e.style.cssText = css;
      return e;
    };
    const titulo = el("h2", "Antes de pagar", "margin:0 0 12px;font:650 20px/1.3 system-ui,sans-serif;color:#1b1b1f");
    titulo.id = "aceite-titulo";
    const lista = el("ul", "", "margin:0 0 16px;padding-left:20px;display:grid;gap:8px;list-style:disc");
    for (const t of [RENOVA[ciclo], "Você cancela quando quiser, na mesma tela dos planos, e usa até o fim do período pago.", "Desistiu em até 7 dias da compra? Devolvemos o valor inteiro.", "O preço da tela é o preço final, sem taxa escondida."])
      lista.append(el("li", t, "color:#1b1b1f"));
    const rotulo = el("label", "", "display:flex;gap:10px;align-items:flex-start;padding:12px;border:1px solid #cfd0d6;border-radius:10px;cursor:pointer;color:#1b1b1f");
    const caixa = el("input", "", "margin-top:4px;width:18px;height:18px;flex:none;accent-color:#1b1b1f");
    caixa.type = "checkbox";
    const frase = el("span", "Li e aceito os ", "color:#1b1b1f");
    const elo = (texto: string, para: string) => {
      const a = el("a", texto, "color:#1b1b1f;text-decoration:underline");
      a.href = para;
      a.target = "_blank";
      a.rel = "noopener";
      return a;
    };
    frase.append(elo("Termos de Uso", "/legal/termos"), " e a ", elo("Política de Privacidade", "/legal/privacidade"), ".");
    rotulo.append(caixa, frase);
    const botoes = el("div", "", "display:flex;gap:10px;justify-content:flex-end;margin-top:18px;flex-wrap:wrap");
    const base = "min-height:44px;padding:0 18px;border-radius:10px;font:600 15px system-ui,sans-serif;cursor:pointer;";
    const voltar = el("button", "Voltar", base + "background:#fff;color:#1b1b1f;border:1px solid #cfd0d6");
    const seguir = el("button", "Ir para o pagamento", base + "background:#1b1b1f;color:#fff;border:1px solid #1b1b1f;opacity:.45");
    voltar.type = seguir.type = "button";
    seguir.disabled = true;
    caixa.onchange = () => { seguir.disabled = !caixa.checked; seguir.style.opacity = caixa.checked ? "1" : ".45"; };
    let resposta = false;
    seguir.onclick = () => { resposta = true; d.close(); };
    voltar.onclick = () => d.close();
    d.onclose = () => { d.remove(); resolver(resposta); };
    botoes.append(voltar, seguir);
    d.append(titulo, lista, rotulo, botoes);
    document.body.append(d);
    d.showModal();
  });
}
