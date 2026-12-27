import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { newId } from "@/lib/integrations"
import { rateLimit } from "@/lib/rate-limit"
import { EVENTOS, servico, type Ligada } from "@/lib/integracoes/catalogo"
import { abrir, avisoDe, enderecoDoCanal, fechar, gravarLigadas, lerLigadas, verificador, type Guardada } from "@/lib/integracoes/disparar"
import { ACOES, api, type Dados } from "@/lib/integracoes/servicos"

export const dynamic = "force-dynamic"
export const maxDuration = 45

const erro = (t: string, status = 400) => NextResponse.json({ error: t }, { status })
/** O que a tela pode ver: a chave nunca volta. */
const semChave = ({ dados, renovado, ...l }: Guardada, dono: string): Ligada => ({ ...l, ...(["telegram", "instagram"].includes(l.servico) ? { endereco: enderecoDoCanal(l.servico, dono), ...(l.servico === "instagram" ? { codigo: verificador("instagram", dono) } : {}) } : {}) })

/** Liga o canal: diz ao Telegram ou ao Instagram para onde mandar as mensagens. */
async function ligarCanal(id: string, d: Dados, dono: string): Promise<string> {
  if (id === "telegram") {
    if (!/^\d{5,15}:[\w-]{20,60}$/.test(d.token)) throw new Error("O token do bot tem outro formato: números, dois-pontos e letras.")
    const eu = (await api(`https://api.telegram.org/bot${d.token}/getMe`)).result
    await api(`https://api.telegram.org/bot${d.token}/setWebhook`, { corpo: { url: enderecoDoCanal(id, dono), secret_token: verificador(id, dono), allowed_updates: ["message", "edited_message"], max_connections: 10 } })
    return `@${eu.username}`
  }
  const cab = { Authorization: `Bearer ${d.token}` }, eu = await api("https://graph.instagram.com/v23.0/me?fields=user_id,username", { cab })
  await api("https://graph.instagram.com/v23.0/me/subscribed_apps?subscribed_fields=messages,messaging_seen", { metodo: "POST", cab })
  return `@${eu.username}`
}
const desligarCanal = async (l: Guardada) => { try { const d = abrir(l); if (l.servico === "telegram") await api(`https://api.telegram.org/bot${d.token}/deleteWebhook`, { corpo: {} }) } catch { /* a chave pode já não valer */ } }

export async function GET(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return erro("unauthorized", 401)
  return NextResponse.json({ ligadas: (await lerLigadas(createAdminClient(), user.id)).map((l) => semChave(l, user.id)) })
}

/** Conecta uma ferramenta. Só grava depois que a chave funciona. */
export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return erro("unauthorized", 401)
  if (!(await rateLimit(`integra:${user.id}`, 30, 600000)).ok) return erro("Muitas tentativas. Espere alguns minutos.", 429)
  const b = await req.json().catch(() => ({})), s = servico(String(b.servico || "")), db = createAdminClient()
  if (!s) return erro("Ferramenta desconhecida.")
  const d: Dados = {}
  for (const c of s.campos) { const v = String(b.dados?.[c.k] || "").trim().slice(0, 2000); if (!v && !c.opcional) return erro(`Preencha ${c.nome.toLowerCase()}.`); if (/[\r\n"]/.test(v)) return erro(`${c.nome}: tem um caractere que não pode ser usado.`); d[c.k] = v }
  const ligadas = await lerLigadas(db, user.id)
  if (ligadas.length >= 25) return erro("O limite é de 25 integrações.")
  if (s.grupo === "canais" && ligadas.some((l) => l.servico === s.id)) return erro("Este canal já está conectado. Desconecte antes de trocar a conta.")
  try {
    const conta = s.grupo === "canais" ? await ligarCanal(s.id, d, user.id) : await ACOES[s.id].testar(d)
    const destinos = s.destino ? await ACOES[s.id].destinos!(d) : []
    const nova: Guardada = { id: newId(), servico: s.id, conta: String(conta || s.nome).slice(0, 80), eventos: s.destino ? [] : s.eventos, ativa: !s.destino, criada: new Date().toISOString(), dados: fechar(d) }
    await gravarLigadas(db, user.id, (l) => [...l, nova])
    return NextResponse.json({ ligada: semChave(nova, user.id), destinos })
  } catch (e: any) { return erro(e.message || "Não foi possível conectar.", 409) }
}

export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return erro("unauthorized", 401)
  if (!(await rateLimit(`integra2:${user.id}`, 60, 600000)).ok) return erro("Muitas tentativas. Espere alguns minutos.", 429)
  const b = await req.json().catch(() => ({})), db = createAdminClient(), l = (await lerLigadas(db, user.id)).find((x) => x.id === b.id), s = l && servico(l.servico)
  if (!l || !s) return erro("Integração não encontrada.", 404)
  try {
    if (b.acao === "destinos") return NextResponse.json({ destinos: s.destino ? await ACOES[s.id].destinos!(abrir(l)) : [] })
    if (b.acao === "testar" || b.acao === "tarefa") {
      if (s.grupo === "canais") return NextResponse.json({ ok: true, conta: await ligarCanal(s.id, abrir(l), user.id) })
      if (s.destino && !l.destino) return erro(`Escolha antes: ${s.destino.toLowerCase()}.`)
      let a = { evento: "teste", titulo: "Teste do ZapFunnel", texto: "Se você está lendo isto, a integração funciona.", nome: "Teste do ZapFunnel", telefone: "", etapa: "", valor: "", link: "", quando: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) }
      if (b.acao === "tarefa") {
        const { data: c } = await db.from("contacts").select("id").eq("id", String(b.contato || "")).eq("user_id", user.id).maybeSingle(), titulo = String(b.titulo || "").trim().slice(0, 200)
        if (!c || !titulo || !s.tarefa) return erro("Escreva o que precisa ser feito.")
        a = { ...(await avisoDe(db, user.id, "tarefa", { contact_id: c.id, body: String(b.nota || "") })), titulo }
      } else if (["hubspot", "pipedrive"].includes(s.id)) { await ACOES[s.id].testar(abrir(l)); return NextResponse.json({ ok: true }) } // não cria um contato de mentira
      const url = await ACOES[s.id].mandar(abrir(l), l.destino?.id || "", a)
      await gravarLigadas(db, user.id, (t) => t.map((x) => (x.id === l.id ? { ...x, ultimo: { em: new Date().toISOString(), ok: true } } : x)))
      return NextResponse.json({ ok: true, url: typeof url === "string" && /^https:/.test(url) ? url : undefined })
    }
    const muda: Partial<Guardada> = {}
    if (Array.isArray(b.eventos) && s.grupo !== "canais") muda.eventos = b.eventos.filter((e: string) => e in EVENTOS)
    if (typeof b.ativa === "boolean") muda.ativa = b.ativa
    if (b.destino && s.destino) { const d = (await ACOES[s.id].destinos!(abrir(l))).find((x) => x.id === String(b.destino)); if (!d) return erro("Este destino não existe mais."); muda.destino = { id: d.id, nome: d.nome.slice(0, 120) }; if (!l.destino) { muda.ativa = true; muda.eventos ??= s.eventos } }
    if ((muda.ativa ?? l.ativa) && s.destino && !(muda.destino || l.destino)) return erro(`Escolha antes: ${s.destino.toLowerCase()}.`)
    await gravarLigadas(db, user.id, (t) => t.map((x) => (x.id === l.id ? { ...x, ...muda } : x)))
    return NextResponse.json({ ligada: semChave({ ...l, ...muda }, user.id) })
  } catch (e: any) {
    if (b.acao === "testar") await gravarLigadas(db, user.id, (t) => t.map((x) => (x.id === l.id ? { ...x, ultimo: { em: new Date().toISOString(), ok: false, erro: String(e.message).slice(0, 180) } } : x)))
    return erro(e.message || "Não deu certo.", 409)
  }
}

export async function DELETE(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return erro("unauthorized", 401)
  const id = new URL(req.url).searchParams.get("id"), db = createAdminClient(), l = (await lerLigadas(db, user.id)).find((x) => x.id === id)
  if (l) { await desligarCanal(l); await gravarLigadas(db, user.id, (t) => t.filter((x) => x.id !== id)) }
  return NextResponse.json({ ok: true })
}
