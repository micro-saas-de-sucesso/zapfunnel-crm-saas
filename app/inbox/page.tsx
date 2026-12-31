import { Suspense } from "react"
import { AppShell } from "@/components/crm/app-shell"
import { Inbox } from "@/components/crm/inbox"

export default function InboxPage() {
  return <AppShell title="Conversas" subtitle="Tudo o que chega para você" noPadding><div className="conversas h-full"><Suspense fallback={null}><Inbox /></Suspense></div></AppShell>
}
