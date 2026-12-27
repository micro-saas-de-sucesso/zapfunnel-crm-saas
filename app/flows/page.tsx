import { AppShell } from "@/components/crm/app-shell"
import { PlanGate } from "@/components/crm/plan-gate"
import { FlowsManager } from "@/components/crm/flows-manager"

export default function FlowsPage() {
  return (
    <AppShell title="Fluxos" subtitle="Conversas guiadas que respondem sozinhas" noPadding>
      <PlanGate
        feature="automations"
        title="Fluxos de conversa"
        description="Mensagens, perguntas, condições e ações, em sequência. Disponível a partir do plano Pro."
      >
        <FlowsManager />
      </PlanGate>
    </AppShell>
  )
}
