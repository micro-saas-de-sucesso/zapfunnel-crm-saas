import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase"
import { getUserFromRequest } from "@/lib/saas"
import { enviar, registrarEnvio, sessaoAtiva } from "@/lib/motor"
import { canalDe, digitos, separar, type Extra } from "@/lib/wa-contatos"
import { evoSendContact, evoSendLocation, evoSendPoll, evoSendSticker, type Midia } from "@/lib/evolution"
import { tipoReal } from "@/lib/imagem"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const DOCUMENTOS = /\.(docx?|xlsx?|pptx?|zip|csv|txt|pdf)$/i

/** Anexo do Inbox: o tipo vem do conteúdo, nunca do que o navegador disse. */
async function lerAnexo(arq: File): Promise<Midia | { erro: string }> {
  if (!arq.size) return { erro: "O arquivo está vazio." }
  if (arq.size > 4 * 1024 * 1024) return { erro: "O arquivo passa de 4 MB. Envie pelo celular ou mande um link." }
  const b = Buffer.from(await arq.arrayBuffer()), nome = String(arq.name || "arquivo").replace(/[\r\n\/\\]/g, "_").slice(-100), real = tipoReal(b), dados = b.toString("base64")
  if (real?.startsWith("audio/") || (/^audio\//.test(arq.type) && (real === "video/webm" || real === "video/mp4"))) return { tipo: "audio", dados, nome }
  if (real && /^image\/(jpeg|png|webp)$/.test(real)) return { tipo: "image", dados, nome, mime: real }
  if (real === "video/mp4") return { tipo: "video", dados, nome, mime: real }
  const office = b[0] === 0xd0 && b[1] === 0xcf, puro = /\.(csv|txt)$/i.test(nome) && !b.subarray(0, 4096).includes(0)
  if (DOCUMENTOS.test(nome) && (real === "application/pdf" || real === "application/zip" || office || puro)) return { tipo: "document", dados, nome, mime: puro ? "text/plain" : real || "application/octet-stream" }
  return { erro: "Este tipo de arquivo não pode ser enviado. Use foto, vídeo MP4, áudio, PDF, Word, Excel, CSV ou ZIP." }
}

/** Figurinha, localização, contato e enquete: cada um tem um formato próprio no WhatsApp. */
async function enviarEspecial(db: any, a: { userId: string; contactId: string; convId: string }, f: any, midia?: Midia) {
  let faz: ((s: any, para: string) => Promise<string>) | null = null, visivel = "", extra: Extra | undefined
  if (f.tipo === "figurinha" && midia?.tipo === "image") { visivel = "[figurinha]"; faz = (s, p) => evoSendSticker(s.creds, s.instance, p, midia.dados) }
  else if (f.tipo === "localizacao") {
    const lat = Number(f.lat), lng = Number(f.lng), nome = String(f.nome || "").trim().slice(0, 100)
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat || lng)) { visivel = `[localização] ${nome}`.trim(); extra = { g: [lat, lng] }; faz = (s, p) => evoSendLocation(s.creds, s.instance, p, { lat, lng, nome, endereco: "" }) }
  } else if (f.tipo === "contato") {
    const { data: c } = await db.from("contacts").select("name,phone").eq("id", String(f.contato || "")).eq("user_id", a.userId).maybeSingle(), fone = digitos(c?.phone)
    if (fone) { visivel = `[contato] ${c.name || fone}`; extra = { c: fone }; faz = (s, p) => evoSendContact(s.creds, s.instance, p, c.name || fone, fone) }
  } else if (f.tipo === "enquete") {
    const pergunta = String(f.pergunta || "").trim().slice(0, 250), opcoes = [...new Set((Array.isArray(f.opcoes) ? f.opcoes : []).map((o: any) => String(o).trim().slice(0, 100)).filter(Boolean))].slice(0, 10) as string[]
    if (pergunta && opcoes.length > 1) { visivel = `[enquete] ${pergunta}`; extra = { o: opcoes }; faz = (s, p) => evoSendPoll(s.creds, s.instance, p, pergunta, opcoes, !!f.varias) }
  }
  if (!faz) return NextResponse.json({ error: "Faltou alguma informação para enviar." }, { status: 400 })
  const [{ data: conv }, { data: contato }] = await Promise.all([db.from("conversations").select("connection_id").eq("id", a.convId).maybeSingle(), db.from("contacts").select("wa_id,phone").eq("id", a.contactId).maybeSingle()])
  if (canalDe(contato?.wa_id)) return NextResponse.json({ error: "Este tipo de mensagem só existe no WhatsApp." }, { status: 400 })
  const s = await sessaoAtiva(db, a.userId, conv?.connection_id)
  if (!s) return NextResponse.json({ error: "Nenhum WhatsApp conectado. Conecte um número para enviar." }, { status: 409 })
  try { return NextResponse.json({ message: await registrarEnvio(db, a, visivel, await faz(s, contato?.wa_id || contato?.phone || ""), true, extra) }) }
  catch (e: any) { return NextResponse.json({ error: String(e?.message || "O WhatsApp recusou o envio.").slice(0, 200) }, { status: 409 }) }
}

export async function POST(req: Request) {
  const user = await getUserFromRequest(req)
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const formulario = (req.headers.get("content-type") || "").includes("multipart")
  const f: any = formulario ? Object.fromEntries((await req.formData().catch(() => new FormData())).entries()) : await req.json().catch(() => ({}))
  const conversation_id = String(f.conversation_id || ""), texto = String(f.body || "").trim().slice(0, 4000)
  let midia: Midia | undefined
  if (f.arquivo instanceof Blob) {
    const r = await lerAnexo(f.arquivo as File)
    if ("erro" in r) return NextResponse.json({ error: r.erro }, { status: 400 })
    midia = r
  }
  if (!conversation_id || (!texto && !midia && !f.tipo)) return NextResponse.json({ error: "Escreva a mensagem." }, { status: 400 })

  const db = createAdminClient()
  const { data: conv } = await db.from("conversations").select("id,contact_id").eq("id", conversation_id).eq("user_id", user.id).maybeSingle()
  if (!conv) return NextResponse.json({ error: "Conversa não encontrada" }, { status: 404 })
  const alvo = { userId: user.id, contactId: conv.contact_id, convId: conv.id }
  if (f.tipo) return enviarEspecial(db, alvo, f, midia)
  const op: any = {}
  if (f.citada) {
    const { data: q } = await db.from("messages").select("body,direction,wa_message_id").eq("id", String(f.citada)).eq("conversation_id", conv.id).eq("user_id", user.id).maybeSingle()
    if (q?.wa_message_id) { const x = separar(q.body); op.citada = q.wa_message_id; op.extra = { q: { id: q.wa_message_id, t: x.texto.slice(0, 180), n: q.direction === "out" ? "Você" : x.extra.n } } }
  }
  const marcados = (Array.isArray(f.marcados) ? f.marcados : String(f.marcados || "").split(",").filter(Boolean)).map(String).filter((m: string) => /^\d{8,20}(@lid)?$/.test(m)).slice(0, 50)
  if (marcados.length) op.marcados = marcados
  const r = await enviar(db, alvo, texto, midia, op)
  await db.from("conversations").update({ unread: 0 }).eq("id", conv.id)
  return NextResponse.json({ message: r.mensagem, warning: r.erro })
}
