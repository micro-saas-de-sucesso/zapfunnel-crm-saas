import { AppShell } from "@/components/crm/app-shell"
import { WhatsappConnect } from "@/components/crm/whatsapp-connect"

export default function ConectarPage() {
  return <AppShell title="Conectar WhatsApp" subtitle="Seus números, o estado de cada um e as conversas trazidas"><WhatsappConnect /></AppShell>
}
