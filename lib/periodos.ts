// Períodos prontos do painel e dos relatórios, na data do aparelho.
export const iso = (d: Date) => d.toLocaleDateString("en-CA")
export const PERIODOS = [
  { id: "hoje", nome: "Hoje" }, { id: "ontem", nome: "Ontem" }, { id: "7", nome: "Últimos 7 dias" }, { id: "30", nome: "Últimos 30 dias" }, { id: "90", nome: "Últimos 90 dias" },
  { id: "mes", nome: "Este mês" }, { id: "passado", nome: "Mês passado" }, { id: "ano", nome: "Este ano" }, { id: "12", nome: "Últimos 12 meses" },
] as const
export type Periodo = (typeof PERIODOS)[number]["id"] | "livre"
export function datasDe(p: Periodo): [string, string] {
  const h = new Date(), y = h.getFullYear(), m = h.getMonth(), d = h.getDate(), menos = (n: number) => iso(new Date(y, m, d - n))
  if (p === "hoje") return [iso(h), iso(h)]
  if (p === "ontem") return [menos(1), menos(1)]
  if (p === "mes") return [iso(new Date(y, m, 1)), iso(h)]
  if (p === "passado") return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))]
  if (p === "ano") return [iso(new Date(y, 0, 1)), iso(h)]
  if (p === "12") return [menos(364), iso(h)]
  return [menos((Number(p) || 7) - 1), iso(h)]
}
/** "31 de dez. de 2026", ou o intervalo sem repetir o ano. */
export function intervalo(de: string, ate: string) {
  const f = (s: string, ano: boolean) => new Date(`${s}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...(ano && { year: "numeric" }) }).replace(/ de /g, " ").replace(".", "")
  return de === ate ? f(de, true) : `${f(de, de.slice(0, 4) !== ate.slice(0, 4))} a ${f(ate, true)}`
}
