// Etapas do funil, com nome e cor. Os números do painel vêm de use-painel.ts.
export const ETAPAS = [
  { id: "novo", nome: "Novo", cor: "#94a3b8" },
  { id: "em_conversa", nome: "Em conversa", cor: "#38bdf8" },
  { id: "qualificado", nome: "Qualificado", cor: "#a78bfa" },
  { id: "proposta", nome: "Proposta", cor: "#fbbf24" },
  { id: "ganho", nome: "Ganho", cor: "#34d399" },
  { id: "perdido", nome: "Perdido", cor: "#f87171" },
] as const
export const etapa = (id: string) => ETAPAS.find((e) => e.id === id) || ETAPAS[0]
