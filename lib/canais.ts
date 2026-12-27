// Telegram e Instagram como canais de atendimento. O contato fica com o endereço "123@telegram" ou
// "123@instagram": o resto do sistema (conversas, funil, robôs) trata como qualquer outra pessoa.
import { api } from "@/lib/integracoes/servicos"
import { abrir, lerLigadas } from "@/lib/integracoes/disparar"
import type { Midia } from "@/lib/evolution"
import { canalDe, type Extra } from "@/lib/wa-contatos"

type Db = any
const GRAPH = "https://graph.instagram.com/v23.0"
export const idNoCanal = (wa: string) => wa.split("@")[0]

export async function chaveDoCanal(db: Db, userId: string, canal: string) {
  const l = (await lerLigadas(db, userId)).find((x) => x.servico === canal && x.ativa)
  if (!l) throw new Error(`${canal === "telegram" ? "O Telegram" : "O Instagram"} não está conectado. Veja em Integrações.`)
  return abrir(l)
}
const tg = (token: string, m: string) => `https://api.telegram.org/bot${token}/${m}`

/** Envia pelo canal e devolve o identificador da mensagem. */
export async function enviarNoCanal(db: Db, userId: string, wa: string, texto: string, midia?: Midia, citada?: string): Promise<string> {
  const canal = canalDe(wa)!, d = await chaveDoCanal(db, userId, canal), para = idNoCanal(wa)
  if (canal === "instagram") {
    if (midia && !/^https:/.test(midia.dados)) throw new Error("No Instagram dá para mandar texto por aqui. Fotos e áudios, pelo aplicativo.")
    const message = midia ? { attachment: { type: midia.tipo === "document" ? "file" : midia.tipo, payload: { url: midia.dados } } } : { text: texto.slice(0, 1000) }
    return `ig_${(await api(`${GRAPH}/me/messages`, { cab: { Authorization: `Bearer ${d.token}` }, corpo: { recipient: { id: para }, message } })).message_id}`
  }
  const comum = { chat_id: para, ...(citada?.startsWith("tg_") ? { reply_parameters: { message_id: Number(citada.split("_")[2]) } } : {}) }
  let r: any
  if (!midia) r = await api(tg(d.token, "sendMessage"), { corpo: { ...comum, text: texto.slice(0, 4096) } })
  else {
    const [rota, nome] = midia.tipo === "image" ? ["sendPhoto", "photo"] : midia.tipo === "video" ? ["sendVideo", "video"] : midia.tipo === "audio" ? ["sendVoice", "voice"] : ["sendDocument", "document"]
    if (/^https:/.test(midia.dados)) r = await api(tg(d.token, rota), { corpo: { ...comum, [nome]: midia.dados, caption: texto.slice(0, 1024) } })
    else {
      const f = new FormData(); f.append("chat_id", para); if (texto) f.append("caption", texto.slice(0, 1024))
      f.append(nome, new Blob([Buffer.from(midia.dados, "base64")], { type: midia.mime || "application/octet-stream" }), midia.nome || "arquivo")
      const base = process.env.ZF_TESTE_DESVIO ? `${process.env.ZF_TESTE_DESVIO}/api.telegram.org` : "https://api.telegram.org"
      r = await (await fetch(`${base}/bot${d.token}/${rota}`, { method: "POST", body: f, signal: AbortSignal.timeout(40000) })).json().catch(() => ({}))
      if (!r.ok) throw new Error("O Telegram não aceitou o arquivo.")
    }
  }
  return `tg_${para}_${r.result.message_id}`
}
export async function editarNoCanal(db: Db, userId: string, wa: string, id: string, texto: string) {
  if (canalDe(wa) !== "telegram") throw new Error("O Instagram não deixa editar mensagens por aqui.")
  await api(tg((await chaveDoCanal(db, userId, "telegram")).token, "editMessageText"), { corpo: { chat_id: idNoCanal(wa), message_id: Number(id.split("_")[2]), text: texto } })
}
export async function apagarNoCanal(db: Db, userId: string, wa: string, id: string) {
  if (canalDe(wa) !== "telegram") throw new Error("O Instagram não deixa apagar mensagens por aqui.")
  await api(tg((await chaveDoCanal(db, userId, "telegram")).token, "deleteMessage"), { corpo: { chat_id: idNoCanal(wa), message_id: Number(id.split("_")[2]) } })
}
/** O arquivo de uma mensagem recebida: `u` guarda o código do Telegram ou o endereço do Instagram. */
export async function baixarDoCanal(db: Db, userId: string, canal: string, u: string): Promise<{ bytes: Buffer; mime: string; nome: string } | null> {
  let url = u
  if (canal === "telegram") {
    const { token } = await chaveDoCanal(db, userId, "telegram"), f = (await api(tg(token, "getFile"), { corpo: { file_id: u } })).result
    if (!f?.file_path) return null
    url = `https://api.telegram.org/file/bot${token}/${f.file_path}`
    if (process.env.ZF_TESTE_DESVIO) url = url.replace("https://", `${process.env.ZF_TESTE_DESVIO}/`)
  } else if (!/^https:\/\/([\w-]+\.)*(fbcdn\.net|fbsbx\.com|cdninstagram\.com)\//.test(u)) return null
  const r = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(40000) }).catch(() => null)
  if (!r?.ok || Number(r.headers.get("content-length") || 0) > 25 * 1024 * 1024) return null
  const ext = /\.(\w{2,5})(?:\?|$)/.exec(url)?.[1]?.toLowerCase() || "", tipo = (r.headers.get("content-type") || "").split(";")[0]
  const mime = /octet-stream/.test(tipo) || !tipo ? ({ jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", oga: "audio/ogg", ogg: "audio/ogg", mp3: "audio/mpeg", mp4: "video/mp4" } as Record<string, string>)[ext] || "application/octet-stream" : tipo
  return { bytes: Buffer.from(await r.arrayBuffer()), mime, nome: url.split("?")[0].split("/").pop() || "arquivo" }
}

// ── O que chega ──────────────────────────────────────────────────────────────
export type Veio = { wa: string; id: string; nome: string; texto: string; extra: Extra; em: Date; saida?: boolean; editada?: boolean }
export function doTelegram(u: any): Veio | null {
  const m = u?.message || u?.edited_message
  // só conversa particular: grupo não é atendimento
  if (!m?.chat?.id || m.chat.type !== "private" || m.from?.is_bot) return null
  const cap = m.caption || "", foto = m.photo?.at?.(-1), arq = foto || m.video || m.video_note || m.voice || m.audio || m.document || m.sticker, extra: Extra = {}
  const marca = foto ? "[imagem]" : m.video || m.video_note ? "[vídeo]" : m.voice || m.audio ? "[áudio]" : m.sticker ? "[figurinha]" : m.document ? "[documento]" : ""
  let texto = m.text || (marca ? `${marca} ${cap || (marca === "[documento]" ? m.document.file_name || "" : "")}`.trim() : "")
  if (m.location) { texto = "[localização]"; extra.g = [m.location.latitude, m.location.longitude] }
  if (m.contact) { texto = `[contato] ${[m.contact.first_name, m.contact.last_name].filter(Boolean).join(" ")}`; extra.c = String(m.contact.phone_number || "").replace(/\D/g, "") }
  if (!texto) return null
  if (arq?.file_id) { extra.u = arq.file_id; if (arq.duration) extra.s = arq.duration; if (arq.file_size && !foto) extra.b = arq.file_size }
  if (m.reply_to_message) extra.q = { id: `tg_${m.chat.id}_${m.reply_to_message.message_id}`, t: String(m.reply_to_message.text || m.reply_to_message.caption || "Mensagem").slice(0, 180) }
  return { wa: `${m.chat.id}@telegram`, id: `tg_${m.chat.id}_${m.message_id}`, nome: [m.chat.first_name, m.chat.last_name].filter(Boolean).join(" ") || m.chat.username || "", texto: texto.slice(0, 4000), extra, em: new Date(m.date * 1000), editada: !!u.edited_message }
}
export function doInstagram(corpo: any): { veio: Veio[]; lidas: string[] } {
  const veio: Veio[] = [], lidas: string[] = []
  if (corpo?.object === "instagram") for (const e of corpo.entry || []) for (const x of e.messaging || []) {
    if (x.read?.mid) lidas.push(`ig_${x.read.mid}`)
    const m = x.message, saida = !!m?.is_echo, quem = String((saida ? x.recipient?.id : x.sender?.id) || "")
    if (!m?.mid || !/^\d+$/.test(quem) || m.is_deleted) continue
    const a = m.attachments?.[0], marca = ({ image: "[imagem]", video: "[vídeo]", audio: "[áudio]", file: "[documento]" } as Record<string, string>)[a?.type] || "", texto = m.text || marca || (a ? "Publicação compartilhada. Abra no Instagram." : "")
    if (texto) veio.push({ wa: `${quem}@instagram`, id: `ig_${m.mid}`, nome: "", texto: String(texto).slice(0, 4000), extra: marca && a?.payload?.url ? { u: String(a.payload.url) } : {}, em: new Date(Number(x.timestamp) || Date.now()), saida })
  }
  return { veio, lidas }
}
export async function pessoaDoInstagram(db: Db, userId: string, id: string): Promise<{ nome: string; foto?: string }> {
  try { const d = await chaveDoCanal(db, userId, "instagram"), p = await api(`${GRAPH}/${id}?fields=name,username,profile_pic`, { cab: { Authorization: `Bearer ${d.token}` } }); return { nome: p.name || (p.username ? `@${p.username}` : ""), foto: p.profile_pic || undefined } } catch { return { nome: "" } }
}
