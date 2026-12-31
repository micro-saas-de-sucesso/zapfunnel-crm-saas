"use client"

import { Suspense } from "react"
import { AppShell } from "@/components/crm/app-shell"
import { PlanGate } from "@/components/crm/plan-gate"
import { Relatorio } from "@/components/relatorios/relatorio"

export default function RelatoriosPage() {
  return <AppShell title="Relatórios" subtitle="Atendimento, vendas, contatos e campanhas em números"><PlanGate feature="realTimeMetrics" title="Relatórios" description="Atendimento, vendas, contatos e campanhas, com período livre e comparação. Disponível a partir do plano Pro."><Suspense fallback={null}><Relatorio /></Suspense></PlanGate></AppShell>
}
