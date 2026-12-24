import { Suspense } from "react"
import { AppShell } from "@/components/crm/app-shell"
import { Inbox } from "@/components/crm/inbox"

export default function InboxPage() {
  return <AppShell title="Conversas" subtitle="Tudo o que chega para você" noPadding><div className="h-full md:px-5 md:pb-5"><Suspense fallback={null}><Inbox /></Suspense></div></AppShell>
}
