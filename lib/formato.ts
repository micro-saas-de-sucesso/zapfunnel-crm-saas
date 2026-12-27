/** Centavos em reais; sem ",00" quando o valor é redondo. */
export const reais = (centavos: number) => ((centavos || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: centavos % 100 ? 2 : 0, maximumFractionDigits: centavos % 100 ? 2 : 0 })
export const numero = (v: number) => Math.round(v || 0).toLocaleString("pt-BR")
/** "1.234,50" e "1234.50" viram centavos. */
export const centavos = (v: string) => Math.round((parseFloat(v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v) || 0) * 100)
/** 554899999000 vira +55 48 9999-9000. */
export function telefone(v?: string | null): string {
  const n = String(v || "").replace(/\D/g, ""), br = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(n)
  return br ? `+55 ${br[1]} ${br[2]}-${br[3]}` : n ? `+${n}` : ""
}
/** Telefone, ou o canal de quem não tem telefone. */
export const contatoDe = (c?: { phone?: string | null; wa_id?: string | null } | null, sem = "número oculto pelo WhatsApp") => telefone(c?.phone) || (/@telegram$/.test(c?.wa_id || "") ? "Telegram" : /@instagram$/.test(c?.wa_id || "") ? "Instagram" : sem)
/** O nome da pessoa; quando ela não tem nome, o telefone em formato de leitura. */
export const nomeDe = (c?: { name?: string | null; phone?: string | null } | null) => (c?.name && !/^\+?\d{8,}$/.test(c.name) ? c.name : telefone(c?.phone || c?.name) || "Sem nome")
export const iniciais = (nome?: string | null) => /^\+?[\d\s-]{4,}$/.test(String(nome || "")) ? String(nome).slice(-2) : String(nome || "?").trim().split(/\s+/).slice(0, 2).map((p) => [...p][0]).join("").toUpperCase() || "?"
/** Duração curta: 45 min, 2 h 10, 3 dias. */
export const duracao = (min: number) => (min < 1 ? "menos de 1 min" : min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ""}` : `${Math.round(min / 1440)} dias`)

/** Baixa uma planilha. Texto que começa com = + @ ou - ganha um apóstrofo: a planilha não deve executá-lo. */
export function baixarCsv(nome: string, linhas: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    let s = String(v ?? "")
    if (/^[=+@\-\t\r]/.test(s) && isNaN(Number(s.replace(",", ".")))) s = `'${s}`
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  baixar(nome, new Blob(["\ufeff" + linhas.map((l) => l.map(esc).join(";")).join("\n")], { type: "text/csv;charset=utf-8" }))
}
export function baixar(nome: string, conteudo: Blob) {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(conteudo); a.download = nome; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
