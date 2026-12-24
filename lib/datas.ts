const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString()
export const hora = (iso: string) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "")
/** Hoje, "Ontem" ou a data. */
export function dia(iso: string) {
  const d = new Date(iso), hoje = new Date()
  if (mesmoDia(d, hoje)) return "Hoje"
  hoje.setDate(hoje.getDate() - 1)
  return mesmoDia(d, hoje) ? "Ontem" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: d.getFullYear() === new Date().getFullYear() ? undefined : "2-digit" })
}
export const quando = (iso: string) => { if (!iso) return ""; const x = dia(iso); return x === "Hoje" ? hora(iso) : x }
