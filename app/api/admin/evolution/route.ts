import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { requireAdmin, logAudit } from "@/lib/saas"
import { soltarNumero } from "@/lib/motor"
import { urlDoWebhook } from "@/lib/wa-webhook"
import { aparelhoDe, avisoDe, envEvolution, listarInstancias, reiniciarInstancia, servidorEvo, setWebhook } from "@/lib/evolution"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const casa = (u: string) => { try { return new URL(u).host } catch { return u ? "endereço desconhecido" : "" } }
/** Que cartão de "Meus números" usa cada instância. */
async function donos(db: ReturnType<typeof createAdminClient>) {
  const { data } = await db.from("wa_connections").select("id,user_id,label,status,session").limit(1000)
  return new Map((data || []).filter((c) => c.session?.instance).map((c) => [String(c.session.instance), c]))
}

/** O servidor da Evolution inteiro: versão, instâncias e de quem é cada uma. A chave da API nunca sai daqui. */
export async function GET(req: Request) {
  const a = await requireAdmin(req)
  if (!a.ok) return NextResponse.json({ error: "forbidden" }, { status: a.status })
  const evo = envEvolution()
  if (!evo) return NextResponse.json({ ligado: false, servidor: null, instancias: [] })
  const db = createAdminClient(), manager = `${evo.url}/manager`
  const [servidor, lista, usadas] = await Promise.all([servidorEvo(evo), listarInstancias(evo), donos(db)])
  if (!lista) return NextResponse.json({ ligado: true, manager, endereco: casa(evo.url), servidor, instancias: [], semLista: true })
  const ids = [...new Set([...usadas.values()].map((c) => c.user_id))]
  const { data: gente } = ids.length ? await db.from("profiles").select("id,email,full_name").in("id", ids) : { data: [] as any[] }
  const instancias = await Promise.all(lista.map(async (i) => {
    const c = usadas.get(i.nome), url = await avisoDe(evo, i.nome), p = c && (gente || []).find((g) => g.id === c.user_id)
    return {
      ...i, aviso: url === null ? "sem-resposta" : !url ? "nenhum" : url === urlDoWebhook(i.nome) ? "certo" : "outro", avisoPara: url ? casa(url) : "",
      dono: c ? { rotulo: c.label || "WhatsApp", conta: p?.email || "conta apagada", nome: p?.full_name || "", status: c.status, adotada: !!c.session?.adotada, minha: c.user_id === a.user!.id } : null,
    }
  }))
  // números que o ZapFunnel acha que tem e o servidor não conhece mais
  const nomes = new Set(lista.map((i) => i.nome))
  const perdidas = [...usadas.entries()].filter(([n, c]) => !nomes.has(n) && c.status === "connected" && c.session?.mode === "managed").map(([n, c]) => ({ nome: n, rotulo: c.label || "WhatsApp", conta: (gente || []).find((g) => g.id === c.user_id)?.email || "" }))
  return NextResponse.json({ ligado: true, manager, endereco: casa(evo.url), servidor, instancias, perdidas })
}

export async function POST(req: Request) {
  const a = await requireAdmin(req)
  if (!a.ok) return NextResponse.json({ error: "forbidden" }, { status: a.status })
  const erro = (error: string, status = 400, mais = {}) => NextResponse.json({ error, ...mais }, { status })
  const evo = envEvolution()
  if (!evo) return erro("A Evolution API não está configurada.")
  const b = await req.json().catch(() => ({})), nome = String(b.nome || ""), db = createAdminClient()
  const [lista, usadas] = await Promise.all([listarInstancias(evo), donos(db)])
  if (!lista) return erro("O servidor do WhatsApp não respondeu.", 502)
  const inst = lista.find((i) => i.nome === nome), dono = usadas.get(nome)
  if (!inst) return erro("Esta instância não existe mais no servidor.", 404)
  const registra = (action: string, detail = {}) => logAudit({ actor: a.user!.email, actor_id: a.user!.id, action, target: nome, detail })

  if (b.acao === "reiniciar") {
    if (!(await reiniciarInstancia(evo, nome))) return erro("O servidor não aceitou reiniciar agora.", 502)
    await registra("evolution_reiniciar")
    return NextResponse.json({ ok: true })
  }
  if (b.acao === "avisos") {
    if (!dono) return erro("Traga a instância para o ZapFunnel antes de ligar os avisos.")
    if (!(await setWebhook(evo, nome, urlDoWebhook(nome)))) return erro("O servidor não aceitou o endereço dos avisos.", 502)
    await registra("evolution_avisos")
    return NextResponse.json({ ok: true })
  }
  if (b.acao === "adotar") {
    if (dono) return erro("Esta instância já está ligada a um número do ZapFunnel.", 409)
    if (inst.estado !== "open") return erro("Conecte a instância no Manager antes de trazer.")
    // só existe um endereço de avisos por instância: trocar tira o que estava lá
    const atual = await avisoDe(evo, nome)
    if (atual === null) return erro("Não foi possível conferir os avisos desta instância. Tente de novo.", 502)
    if (atual && atual !== urlDoWebhook(nome) && !b.trocar) return erro(`Esta instância já avisa ${casa(atual)}.`, 409, { avisoPara: casa(atual) })
    const agora = new Date().toISOString(), ap = await aparelhoDe(evo, nome)
    const { data, error } = await db.from("wa_connections").insert({
      user_id: a.user!.id, label: String(b.rotulo || inst.perfil || nome).trim().slice(0, 60), channel: "qr", status: "connected", phone: ap?.phone || inst.fone || null, qr_token: nome, connected_at: agora,
      session: { provider: "evolution", mode: "managed", instance: nome, adotada: true, aparelho: { nome: ap?.nome || inst.perfil, foto: ap?.foto || "", em: agora } },
    }).select("id").single()
    if (error) return erro("Não foi possível guardar o número.")
    if (!(await setWebhook(evo, nome, urlDoWebhook(nome)))) {
      await db.from("wa_connections").delete().eq("id", data.id)
      return erro("O servidor não aceitou o endereço dos avisos. Nada foi mudado.", 502)
    }
    await registra("evolution_adotar", { trocou: atual ? casa(atual) : "" })
    return NextResponse.json({ ok: true, id: data.id })
  }
  if (b.acao === "devolver") {
    if (!dono?.session?.adotada) return erro("Só dá para devolver o que veio do Manager.")
    await soltarNumero(dono)
    await db.from("wa_connections").update({ status: "disconnected", session: { aparelho: dono.session.aparelho }, updated_at: new Date().toISOString() }).eq("id", dono.id)
    await registra("evolution_devolver")
    return NextResponse.json({ ok: true })
  }
  return erro("Ação desconhecida.")
}
