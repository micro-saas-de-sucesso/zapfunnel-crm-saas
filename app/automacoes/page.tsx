import { AppShell } from "@/components/crm/app-shell"
import { PlanGate } from "@/components/crm/plan-gate"
import { Automacoes } from "@/components/automacao/lista"

export default function AutomacoesPage() {
  return (
    <AppShell title="Automações" subtitle="Tarefas que o sistema faz por você">
      <PlanGate
        feature="automations"
        title="Automações de funil"
        description="Crie ações automáticas: boas-vindas, retomada, mudança de etapa e etiqueta. Disponível a partir do plano Pro."
      >
        <Automacoes />
      </PlanGate>
    </AppShell>
  )
}
