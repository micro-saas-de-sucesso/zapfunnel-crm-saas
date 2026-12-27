import { AppShell } from "@/components/crm/app-shell"
import { PainelInicial } from "@/components/crm/painel-inicial"

export default function DashboardPage() {
  return <AppShell title="Visão geral" subtitle="Suas vendas pelo WhatsApp"><PainelInicial /></AppShell>
}
