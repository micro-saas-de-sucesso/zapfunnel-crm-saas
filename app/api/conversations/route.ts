import { after, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { sessaoAtiva } from "@/lib/motor"
import { evoArquivar, evoMarkRead, findMessages } from "@/lib/evolution"
import { canalDe, ehGrupo, separar } from "@/lib/wa-contatos"
import { conferirRecibos, mudarPref, prefsDe, type Pref } from "@/lib/aparelho"
import { getProfileSettings } from "@/lib/integrations"
import { gravarMensagens } from "@/lib/wa-sync"
import { apagadaNoCelular } from "@/lib/unir"

export const dynamic = "force-dynamic"
export const maxDuration = 45

const CONTATO = "contact:contacts(id,name,phone,wa_id,avatar_url,tags,notes)"
const PAGINA = 80
const negado = () => NextResponse.json({ error: "unauthorized" }, { status: 401 })

const estaMuda = (p?: Pref) => !!p?.muda && new Date(p.muda) > new Date()

/** A linha do banco como a tela usa. Aviso interno do formato antigo não aparece. */
const abrir = ({ body, ...m }: any) => { const { texto, extra, antiga } = separar(body); return { ...m, body: texto, extra, ...(antiga ? { antiga } : {}) } }
const visivel = (m: any) => m.deleted || m.body

/** Mensagens da mais antiga para a mais nova, sem repetir o mesmo aviso gravado duas vezes. */
async function pagina(db: any, userId: string, id: string, antes?: string | null, limpa?: string) {
  let q = db.from("messages").select("*").eq("conversation_id", id).eq("user_id", userId).order("created_at", { ascending: false }).limit(PAGINA)
  if (antes) q = q.lt("created_at", antes)
  if (limpa) q = q.gt("created_at", limpa)
  const { data } = await q, vistos = new Set<string>()
  const mensagens = (data || []).filter((m: any) => !m.wa_message_id || (!vistos.has(m.wa_message_id) && vistos.add(m.wa_message_id)))
  return { mensagens: mensagens.reverse().map(abrir), lidas: data?.length || 0 }
}

/** Passou do que já foi trazido: busca mais uma página no aparelho. */
async function trazerMais(db: any, userId: string, conv: any): Promise<boolean> {
  const wa = conv.contact?.wa_id, s = wa && !canalDe(wa) ? await sessaoAtiva(db, userId, conv.connection_id) : null
  if (!s) return false
  const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", conv.id).not("wa_message_id", "is", null)
  const r = await findMessages(s.creds, s.instance, wa, Math.floor((count || 0) / 150) + 1, 150)
  return !!r?.mensagens.length && (await gravarMensagens(db, userId, conv.id, r.mensagens)) > 0
}

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return negado()
  const db = createAdminClient(), p = new URL(req.url).searchParams, id = p.get("id"), antes = p.get("antes")

  // número do sino e do menu: uma consulta pequena, no lugar da lista inteira
  if (p.get("resumo")) {
    const [{ data: todas }, { data: ligacoes }, prefs] = await Promise.all([
      db.from("conversations").select("id,last_message,last_message_at,unread,contact:contacts(id,name,phone,avatar_url,wa_id)").eq("user_id", user.id).neq("status", "archived").gt("unread", 0).order("last_message_at", { ascending: false }).limit(100),
      db.from("wa_connections").select("id,label,phone,status,session").eq("user_id", user.id).in("status", ["connected", "disconnected"]).order("connected_at", { ascending: false }), prefsDe(user.id),
    ])
    // o sino é para clientes: grupos e conversas silenciadas só mostram o número na lista
    const esperando = (todas || []).filter((c: any) => !ehGrupo(c.contact?.wa_id) && !estaMuda(prefs[c.id]) && !apagadaNoCelular(prefs[c.id], c.last_message_at))
    const numeros = (ligacoes || []).map(({ session, ...n }: any) => ({ ...n, nome: session?.aparelho?.nome || "", foto: session?.aparelho?.foto || "" }))
    return NextResponse.json({ nao_lidas: esperando.reduce((s: number, c: any) => s + c.unread, 0), conversas: esperando.length, itens: esperando.slice(0, 12).map((c: any) => ({ ...c, last_message: separar(c.last_message).texto })), caidas: numeros.filter((n) => n.status === "disconnected"), numeros })
  }

  // ligações, estrelas e busca em todas as conversas
  const geral = p.get("geral")
  if (geral) {
    const t = (p.get("q") || "").replace(/[%_\\,()"*]/g, " ").trim().slice(0, 80)
    if (geral === "busca" && t.length < 2) return NextResponse.json({ itens: [] })
    let q = db.from("messages").select(`*,conversation:conversations(id,${CONTATO})`).eq("user_id", user.id).eq("deleted", false)
    q = geral === "ligacoes" ? q.like("body", "[ligação]%") : geral === "estrelas" ? q.like("body", '%"e":1%') : q.ilike("body", `%${t}%`)
    const [{ data }, prefs] = await Promise.all([q.order("created_at", { ascending: false }).limit(60), prefsDe(user.id)])
    return NextResponse.json({ itens: (data || []).map(abrir).filter((m: any) => m.conversation && m.body && (prefs[m.conversation_id]?.limpa || "") < m.created_at && (geral !== "estrelas" || m.extra.e) && (geral !== "busca" || m.body.toLowerCase().includes(t.toLowerCase()))) })
  }

  if (id) {
    const { data: conv } = await db.from("conversations").select(`id,unread,status,typing_until,connection_id,contact_id,${CONTATO}`).eq("id", id).eq("user_id", user.id).maybeSingle()
    if (!conv) return NextResponse.json({ error: "Conversa não encontrada.", messages: [] }, { status: 404 })
    const { settings } = await getProfileSettings(user.id), pref: Pref = ((settings.conversas || {}) as Record<string, Pref>)[id] || {}, limpa = pref.limpa
    if (antes) {
      let r = await pagina(db, user.id, id, antes, limpa)
      if (!r.lidas && !limpa && (await trazerMais(db, user.id, conv))) r = await pagina(db, user.id, id, antes)
      return NextResponse.json({ messages: r.mensagens.filter(visivel), tem_mais: r.lidas > 0 })
    }
    // busca dentro da conversa, mídias, mensagens com estrela ou tudo desde uma data (para ir até uma mensagem antiga)
    const busca = (p.get("busca") || "").replace(/[%_\\,()"*]/g, " ").trim().slice(0, 80), tipo = p.get("ver")
    let desde = p.get("desde")
    if (p.get("citada")) {
      desde = (await db.from("messages").select("created_at").eq("conversation_id", id).eq("user_id", user.id).eq("wa_message_id", p.get("citada")).limit(1)).data?.[0]?.created_at
      if (!desde) return NextResponse.json({ error: "Esta mensagem é antiga e não está aqui." }, { status: 404 })
    }
    if (busca || tipo || desde) {
      let q = db.from("messages").select("*").eq("conversation_id", id).eq("user_id", user.id).eq("deleted", false)
      if (limpa) q = q.gt("created_at", limpa)
      if (busca) q = q.ilike("body", `%${busca}%`)
      else if (tipo === "midia") q = q.or('body.like."[imagem]*",body.like."[vídeo]*"')
      else if (tipo === "docs") q = q.like("body", "[documento]%")
      else if (tipo === "links") q = q.like("body", "%http%")
      else if (tipo === "estrelas") q = q.like("body", '%"e":1%')
      else if (desde && !isNaN(Date.parse(desde))) q = q.gte("created_at", new Date(desde).toISOString())
      const { data } = await q.order("created_at", { ascending: false }).limit(desde ? 1000 : 60), alvo = busca.toLowerCase()
      const achadas = (data || []).map(abrir).filter((m: any) => visivel(m) && (!busca || m.body.toLowerCase().includes(alvo)) && (tipo !== "estrelas" || m.extra.e) && (tipo !== "links" || /https?:\/\//.test(m.body)))
      return NextResponse.json({ messages: desde ? achadas.reverse() : achadas, cortou: desde ? (data?.length || 0) >= 1000 : undefined })
    }
    const [{ mensagens, lidas }, { data: lead }] = await Promise.all([
      pagina(db, user.id, id, null, limpa), db.from("leads").select("id,stage,value,name").eq("user_id", user.id).eq("contact_id", conv.contact_id).limit(1),
    ])
    // quem só está recarregando a tela em segundo plano não marca como lida
    if (conv.unread > 0 && !p.get("espiar")) {
      await db.from("conversations").update({ unread: 0 }).eq("id", id).eq("user_id", user.id)
      const wa = (conv.contact as any)?.wa_id, ids = mensagens.filter((m: any) => m.direction === "in" && m.wa_message_id).slice(-Math.min(20, conv.unread)).map((m: any) => ({ id: m.wa_message_id, ...(ehGrupo(wa) && m.extra.p ? { participant: m.extra.p } : {}) }))
      if (wa && !canalDe(wa) && ids.length) after(async () => { const s = await sessaoAtiva(db, user.id, conv.connection_id); if (s) await evoMarkRead(s.creds, s.instance, wa, ids) })
    }
    // uma marca, duas marcas ou duas azuis: confere no aparelho o que ainda não consta como lido
    if (!p.get("espiar") && mensagens.some((m: any) => m.direction === "out" && m.wa_message_id && ["sent", "delivered"].includes(m.status))) after(async () => { await conferirRecibos(db, user.id, id, (conv.contact as any)?.wa_id || "", await sessaoAtiva(db, user.id, conv.connection_id)) })
    return NextResponse.json({ messages: mensagens.filter(visivel), bloqueado: ((settings.bloqueados as string[]) || []).includes(conv.contact_id), grupo: ehGrupo((conv.contact as any)?.wa_id), pref: { fixa: !!pref.fixa, muda: estaMuda(pref), favorita: !!pref.favorita }, typing: !!conv.typing_until && new Date(conv.typing_until) > new Date(), contato: conv.contact, status: conv.status, lead: lead?.[0] || null, tem_mais: lidas >= 30 })
  }

  let q = db.from("conversations").select(`id,last_message,last_message_at,unread,status,typing_until,${CONTATO}`).eq("user_id", user.id).order("last_message_at", { ascending: false }).limit(400)
  q = p.get("arquivadas") ? q.eq("status", "archived") : q.neq("status", "archived")
  const [{ data, error }, { settings }] = await Promise.all([q, getProfileSettings(user.id)]), prefs = (settings.conversas || {}) as Record<string, Pref>, bloqueados = new Set((settings.bloqueados as string[]) || [])
  if (error) return NextResponse.json({ error: "Não foi possível carregar as conversas." }, { status: 500 })
  // o recibo da última mensagem: ela tem a mesma hora da conversa
  const recibos = new Map<string, string>(), horas = [...new Set((data || []).slice(0, 160).map((c: any) => c.last_message_at).filter(Boolean))]
  await Promise.all([0, 80].map(async (i) => {
    const lote = horas.slice(i, i + 80)
    if (lote.length) for (const m of (await db.from("messages").select("conversation_id,status").eq("user_id", user.id).eq("direction", "out").in("created_at", lote)).data || []) recibos.set(m.conversation_id, m.status)
  }))
  // arquivada de propósito é diferente da que saiu da lista por ser de uma conexão antiga
  const deProposito = Object.entries(prefs).filter(([, v]) => v.arq && !v.apagada).map(([k]) => k)
  const { count } = deProposito.length && !p.get("arquivadas") ? await db.from("conversations").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "archived").in("id", deProposito.slice(0, 200)) : { count: 0 }
  return NextResponse.json({ arquivadas: count || 0, aparelho_lido: settings.aparelho_lido || null, conversations: (data || []).filter((c: any) => !apagadaNoCelular(prefs[c.id], c.last_message_at)).map(({ typing_until, ...c }: any) => ({ ...c, bloqueado: bloqueados.has(c.contact?.id), antiga: c.status === "archived" && !prefs[c.id]?.arq, last_message: (prefs[c.id]?.limpa || "") >= c.last_message_at ? "" : separar(c.last_message).texto, grupo: ehGrupo(c.contact?.wa_id), recibo: recibos.get(c.id) || null,
    fixa: !!prefs[c.id]?.fixa, muda: estaMuda(prefs[c.id]), favorita: !!prefs[c.id]?.favorita, digitando: !!typing_until && new Date(typing_until) > new Date() })) })
}

// Abre a conversa de um contato; se ainda não existe, cria vazia.
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return negado()
  const { contact_id } = await req.json().catch(() => ({}))
  const db = createAdminClient()
  const { data: contato } = await db.from("contacts").select("id").eq("id", String(contact_id || "")).eq("user_id", user.id).maybeSingle()
  if (!contato) return NextResponse.json({ error: "Contato não encontrado." }, { status: 404 })
  const { data: ja } = await db.from("conversations").select("id").eq("user_id", user.id).eq("contact_id", contato.id).order("last_message_at", { ascending: false }).limit(1)
  if (ja?.length) return NextResponse.json({ id: ja[0].id })
  const { data, error } = await db.from("conversations").insert({ user_id: user.id, contact_id: contato.id, last_message: "", last_message_at: new Date().toISOString(), unread: 0, status: "open" }).select("id").single()
  return error ? NextResponse.json({ error: "Não foi possível abrir a conversa." }, { status: 400 }) : NextResponse.json({ id: data.id })
}

// Sem id: marca tudo como lido. Com id: lida, não lida, arquivar ou reabrir.
export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return negado()
  const { id, acao = "lida" } = await req.json().catch(() => ({}))
  const agora = new Date().toISOString(), pref = ({ fixar: { fixa: agora }, soltar: { fixa: undefined }, silenciar: { muda: "2999-01-01T00:00:00.000Z" }, ouvir: { muda: undefined }, favoritar: { favorita: 1 }, desfavoritar: { favorita: undefined }, limpar: { limpa: agora } } as Record<string, Pref>)[acao]
  if (pref && /^[0-9a-f-]{36}$/.test(String(id))) {
    const { data: minha } = await createAdminClient().from("conversations").select("id").eq("id", id).eq("user_id", user.id).maybeSingle()
    if (!minha) return NextResponse.json({ error: "Conversa não encontrada." }, { status: 404 })
    await mudarPref(user.id, String(id), pref)
    return NextResponse.json({ ok: true })
  }
  const muda = ({ lida: { unread: 0 }, nao_lida: { unread: 1 }, arquivar: { status: "archived", unread: 0 }, reabrir: { status: "open" } } as Record<string, any>)[acao]
  if (!muda || (!id && acao !== "lida")) return NextResponse.json({ error: "Ação inválida." }, { status: 400 })
  const db = createAdminClient()
  let q = db.from("conversations").update(muda).eq("user_id", user.id)
  q = id ? q.eq("id", String(id)) : q.gt("unread", 0)
  const { data: feita, error } = await q.select("id,connection_id,contact:contacts(wa_id)")
  if (error || (id && !feita?.length)) return NextResponse.json({ error: "Não foi possível mudar a conversa." }, { status: 400 })
  if (!["arquivar", "reabrir"].includes(acao)) return NextResponse.json({ ok: true })
  // arquivar vale também no celular; se ele não aceitar, a mudança fica só aqui e a tela avisa
  const sim = acao === "arquivar", s = await sessaoAtiva(db, user.id, feita[0].connection_id), wa = (feita[0].contact as any)?.wa_id
  await mudarPref(user.id, String(id), { arq: sim ? 1 : undefined })
  return NextResponse.json({ ok: true, celular: canalDe(wa) ? true : !!s && !!wa && (await evoArquivar(s.creds, s.instance, wa, sim)) })
}
