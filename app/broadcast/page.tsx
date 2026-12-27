import { AppShell } from "@/components/crm/app-shell"
import { PlanGate } from "@/components/crm/plan-gate"
import { BroadcastManager } from "@/components/crm/broadcast-manager"

export default function BroadcastPage() {
  return (
    <AppShell title="Campanhas" subtitle="A mesma mensagem para um grupo de contatos">
      <PlanGate
        feature="automations"
        title="Campanhas"
        description="Envie mensagens em massa segmentadas por etiqueta e acompanhe envios e falhas. Disponível a partir do plano Pro."
      >
        <BroadcastManager />
      </PlanGate>
    </AppShell>
  )
}
