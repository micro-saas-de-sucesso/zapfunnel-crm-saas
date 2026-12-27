import { Suspense } from "react"
import { AppShell } from "@/components/crm/app-shell"
import { KanbanBoard } from "@/components/crm/kanban-board"

export default function FunilPage() {
  return <AppShell title="Funil de vendas" subtitle="Arraste o cartão para mudar de etapa ou de ordem" noPadding><Suspense fallback={null}><KanbanBoard /></Suspense></AppShell>
}
