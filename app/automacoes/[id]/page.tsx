"use client"

import { use } from "react"
import dynamic from "next/dynamic"
import { AppShell } from "@/components/crm/app-shell"
import { PlanGate } from "@/components/crm/plan-gate"

const Editor = dynamic(() => import("@/components/automacao/editor").then((m) => m.Editor), { ssr: false })

export default function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  return <AppShell title="Automações" subtitle="Monte os passos e teste antes de ligar" noPadding><div className="h-full md:px-5 md:pb-5"><PlanGate feature="automations" title="Automações"><Editor key={id} id={id} /></PlanGate></div></AppShell>
}
