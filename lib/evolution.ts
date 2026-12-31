// Evolution API: o servidor que fala com o WhatsApp. Uma instância por número conectado.
import { destino, ehGrupo, extraDe, fotoVencida, jidDe, statusDe, textoDe, type Extra } from "@/lib/wa-contatos"
import type { Celular } from "@/lib/unir"

export type EvoCreds = { url: string; key: string }

export function envEvolution(): EvoCreds | null {
  const url = process.env.EVOLUTION_API_URL || "", key = process.env.EVOLUTION_API_KEY || ""
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null
}

/** Uma chamada. `status` 0 quer dizer que o servidor não respondeu. */
async function chamar(creds: EvoCreds, metodo: "GET" | "POST" | "DELETE", rota: string, instancia: string, corpo?: unknown, ms = 12000): Promise<{ ok: boolean; status: number; d: any }> {
  try {
    const r = await fetch(`${creds.url.replace(/\/+$/, "")}/${rota}${instancia ? `/${encodeURIComponent(instancia)}` : ""}`, {
      method: metodo, headers: { "Content-Type": "application/json", apikey: creds.key }, body: corpo === undefined ? undefined : JSON.stringify(corpo), signal: AbortSignal.timeout(ms),
    })
    return { ok: r.ok, status: r.status, d: await r.json().catch(() => ({})) }
  } catch { return { ok: false, status: 0, d: {} } }
}

// O que a Evolution avisa: mensagens, recibos de entrega e leitura, digitação, edições, exclusões, ligações e queda da conexão.
const EVENTOS = ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "MESSAGES_DELETE", "MESSAGES_EDITED", "PRESENCE_UPDATE", "CONNECTION_UPDATE", "CALL"]

/** A API devolve o motivo como texto, lista ou objeto; aqui vira sempre uma frase. */
function motivo({ status, d }: { status: number; d: any }): string {
  if (!status) return "O servidor do WhatsApp não respondeu."
  const m = d?.response?.message ?? d?.message
  const t = Array.isArray(m) ? m.map((x) => (typeof x === "string" ? x : x?.exists === false ? "Este número não tem WhatsApp." : JSON.stringify(x))).join(" ") : typeof m === "string" ? m : ""
  return t || `O servidor do WhatsApp respondeu ${status}.`
}

// ── Instância ────────────────────────────────────────────────────────────────
/** Com `numero`, o servidor gera também o código de oito letras, para conectar sem câmera. */
export async function createInstance(creds: EvoCreds, instancia: string, webhook: string, numero = ""): Promise<{ ok: boolean; qr?: string | null; codigo?: string | null; error?: string }> {
  const r = await chamar(creds, "POST", "instance/create", "", { instanceName: instancia, qrcode: true, ...(numero ? { number: numero } : {}), integration: "WHATSAPP-BAILEYS", webhook: { url: webhook, byEvents: false, base64: false, events: EVENTOS } }, 20000)
  if (r.ok) return { ok: true, qr: r.d?.qrcode?.base64 || null, codigo: r.d?.qrcode?.pairingCode || null }
  if (r.status === 403 || r.status === 409) return connectInstance(creds, instancia)
  return { ok: false, error: motivo(r) }
}

export async function connectInstance(creds: EvoCreds, instancia: string): Promise<{ ok: boolean; qr?: string | null; codigo?: string | null; error?: string }> {
  const r = await chamar(creds, "GET", "instance/connect", instancia)
  return r.ok ? { ok: true, qr: r.d?.base64 || r.d?.qrcode?.base64 || null, codigo: r.d?.pairingCode || r.d?.qrcode?.pairingCode || null } : { ok: false, error: motivo(r) }
}

/** "indisponivel" não é o mesmo que número desconectado: é o servidor que está fora do ar. */
export async function connectionState(creds: EvoCreds, instancia: string): Promise<string> {
  const r = await chamar(creds, "GET", "instance/connectionState", instancia)
  if (!r.status || r.status >= 500 || r.status === 401) return "indisponivel"
  return r.d?.instance?.state || r.d?.state || "close"
}

export const setWebhook = async (creds: EvoCreds, instancia: string, url: string) =>
  (await chamar(creds, "POST", "webhook/set", instancia, { webhook: { enabled: true, url, byEvents: false, base64: false, events: EVENTOS } })).ok

export const reiniciarInstancia = async (creds: EvoCreds, instancia: string) => (await chamar(creds, "POST", "instance/restart", instancia, {}, 20000)).ok

/** Encerra a sessão e apaga a instância: sem isso o servidor acumula instâncias mortas. */
export async function deleteInstance(creds: EvoCreds, instancia: string) {
  await chamar(creds, "DELETE", "instance/logout", instancia)
  await chamar(creds, "DELETE", "instance/delete", instancia)
}

/** Para de avisar o ZapFunnel, sem encerrar a sessão. Usado nas instâncias que nasceram fora daqui. */
export const desligarAviso = async (creds: EvoCreds, instancia: string, url: string) =>
  (await chamar(creds, "POST", "webhook/set", instancia, { webhook: { enabled: false, url, byEvents: false, base64: false, events: EVENTOS } })).ok

// ── Servidor inteiro (só para o administrador) ───────────────────────────────
export type Instancia = { nome: string; estado: string; fone: string; perfil: string; foto: string; mensagens: number; contatos: number; conversas: number; criada: string | null; caiu: string | null }
/** Versão e tempo de resposta. Nulo quando o servidor não respondeu. */
export async function servidorEvo(creds: EvoCreds): Promise<{ versao: string; ms: number } | null> {
  const t = Date.now(), r = await chamar(creds, "GET", "", "", undefined, 8000)
  return r.ok ? { versao: String(r.d?.version || ""), ms: Date.now() - t } : null
}
/** Todas as instâncias, inclusive as criadas no Manager. A chave de cada uma nunca sai daqui. */
export async function listarInstancias(creds: EvoCreds): Promise<Instancia[] | null> {
  const r = await chamar(creds, "GET", "instance/fetchInstances", "", undefined, 20000)
  if (!r.ok || !Array.isArray(r.d)) return null
  return r.d.map((x: any) => ({
    nome: String(x?.name || ""), estado: String(x?.connectionStatus || "close"), fone: String(x?.ownerJid || "").split("@")[0].split(":")[0], perfil: String(x?.profileName || ""), foto: String(x?.profilePicUrl || ""),
    mensagens: Number(x?._count?.Message) || 0, contatos: Number(x?._count?.Contact) || 0, conversas: Number(x?._count?.Chat) || 0, criada: x?.createdAt || null, caiu: x?.disconnectionAt || null,
  })).filter((x: Instancia) => x.nome)
}
/** Endereço que recebe os avisos. "" quando não há nenhum ligado; nulo quando não deu para saber. */
export async function avisoDe(creds: EvoCreds, instancia: string): Promise<string | null> {
  const r = await chamar(creds, "GET", "webhook/find", instancia)
  return r.ok ? (r.d?.enabled ? String(r.d.url || "") : "") : r.status === 404 ? "" : null
}

export type Aparelho = { phone: string | null; nome: string; foto: string; mensagens: number }
export async function aparelhoDe(creds: EvoCreds, instancia: string): Promise<Aparelho | null> {
  const r = await chamar(creds, "GET", `instance/fetchInstances?instanceName=${encodeURIComponent(instancia)}`, "")
  const it = (Array.isArray(r.d) ? r.d : [r.d]).find((x: any) => (x?.name || x?.instance?.instanceName) === instancia)
  if (!r.ok || !it) return null
  const dono = String(it.ownerJid || it.instance?.owner || "")
  let foto = String(it.profilePicUrl || "")
  // o endereço guardado na hora da conexão vence em alguns dias
  if (dono && (!foto || fotoVencida(foto))) foto = (await evoFoto(creds, instancia, dono)) || ""
  return { phone: dono ? dono.split("@")[0].split(":")[0] : null, nome: it.profileName || "", foto, mensagens: Number(it._count?.Message) || 0 }
}

// ── Envio ────────────────────────────────────────────────────────────────────
/** Mensagem que está sendo respondida e pessoas marcadas com @ num grupo. */
export type Opcoes = { citada?: string; marcados?: string[] }
const comum = (o: Opcoes) => ({ ...(o.citada ? { quoted: { key: { id: o.citada } } } : {}), ...(o.marcados?.length ? { mentioned: o.marcados } : {}) })
/** Envia qualquer outro tipo e devolve o identificador da mensagem. */
async function mandar(creds: EvoCreds, instancia: string, rota: string, corpo: unknown, ms = 20000): Promise<string> {
  const r = await chamar(creds, "POST", `message/${rota}`, instancia, corpo, ms)
  if (!r.ok) throw new Error(motivo(r))
  return r.d?.key?.id || ""
}
export const evoSendSticker = (c: EvoCreds, i: string, para: string, sticker: string, op: Opcoes = {}) => mandar(c, i, "sendSticker", { number: destino(para), sticker, ...comum(op) }, 40000)
export const evoSendLocation = (c: EvoCreds, i: string, para: string, l: { lat: number; lng: number; nome: string; endereco: string }) => mandar(c, i, "sendLocation", { number: destino(para), latitude: l.lat, longitude: l.lng, name: l.nome || "Localização", address: l.endereco || "" })
export const evoSendContact = (c: EvoCreds, i: string, para: string, nome: string, fone: string) => mandar(c, i, "sendContact", { number: destino(para), contact: [{ fullName: nome, wuid: fone, phoneNumber: `+${fone}` }] })
export const evoSendPoll = (c: EvoCreds, i: string, para: string, pergunta: string, opcoes: string[], varias: boolean) => mandar(c, i, "sendPoll", { number: destino(para), name: pergunta, selectableCount: varias ? opcoes.length : 1, values: opcoes })
export const evoReagir = (c: EvoCreds, i: string, para: string, k: { id: string; fromMe: boolean; participant?: string }, emoji: string) => mandar(c, i, "sendReaction", { key: { ...k, remoteJid: jidDe(para) }, reaction: emoji })
export const evoStatus = (c: EvoCreds, i: string, s: { type: "text" | "image" | "video"; content: string; caption?: string; backgroundColor?: string }) => mandar(c, i, "sendStatus", { ...s, font: 1, allContacts: true }, 50000)

export async function evoSendText(creds: EvoCreds, instancia: string, para: string, text: string, op: Opcoes = {}): Promise<string> {
  const r = await chamar(creds, "POST", "message/sendText", instancia, { number: destino(para), text, ...comum(op) }, 20000)
  if (!r.ok) throw new Error(motivo(r))
  return r.d?.key?.id || ""
}

export type TipoMidia = "image" | "video" | "audio" | "document"
/** `dados` é um endereço público ou o arquivo em base64. */
export type Midia = { tipo: TipoMidia; dados: string; nome?: string; mime?: string }

export function midiaDoEndereco(url: string): Midia {
  const nome = url.split("?")[0].split("/").pop() || "arquivo", ext = nome.split(".").pop()?.toLowerCase() || ""
  const tipo: TipoMidia = ["mp3", "ogg", "opus", "m4a", "wav"].includes(ext) ? "audio" : ["mp4", "mov", "webm"].includes(ext) ? "video"
    : ["pdf", "doc", "docx", "xls", "xlsx", "csv", "zip", "txt"].includes(ext) ? "document" : "image"
  return { tipo, dados: url, nome }
}

export async function evoSendMedia(creds: EvoCreds, instancia: string, para: string, m: Midia, caption = "", op: Opcoes = {}): Promise<string> {
  const number = destino(para)
  const r = m.tipo === "audio"
    ? await chamar(creds, "POST", "message/sendWhatsAppAudio", instancia, { number, audio: m.dados, ...comum(op) }, 40000)
    : await chamar(creds, "POST", "message/sendMedia", instancia, { number, mediatype: m.tipo, media: m.dados, caption, fileName: m.nome, mimetype: m.mime, ...comum(op) }, 40000)
  if (!r.ok) throw new Error(motivo(r))
  return r.d?.key?.id || ""
}

/** Com que endereço o aparelho guardou a mensagem: o mesmo contato pode estar pelo telefone ou pelo código "@lid". */
async function enderecoDa(creds: EvoCreds, instancia: string, id: string, para: string): Promise<string> {
  const r = await chamar(creds, "POST", "chat/findMessages", instancia, { where: { key: { id } }, page: 1, offset: 1 }, 10000)
  return String(r.d?.messages?.records?.[0]?.key?.remoteJid || "") || jidDe(para)
}
export async function evoEditText(creds: EvoCreds, instancia: string, para: string, id: string, text: string): Promise<boolean> {
  const jid = await enderecoDa(creds, instancia, id, para)
  return (await chamar(creds, "POST", "chat/updateMessage", instancia, { number: jid, key: { id, fromMe: true, remoteJid: jid }, text })).ok
}
export const evoDeleteMessage = async (creds: EvoCreds, instancia: string, para: string, id: string) =>
  (await chamar(creds, "DELETE", "chat/deleteMessageForEveryone", instancia, { id, fromMe: true, remoteJid: await enderecoDa(creds, instancia, id, para) })).ok

export const evoSendPresence = async (creds: EvoCreds, instancia: string, para: string, presence: "composing" | "paused") =>
  (await chamar(creds, "POST", "chat/sendPresence", instancia, { number: destino(para), presence, delay: 1200 })).ok

export const evoMarkRead = async (creds: EvoCreds, instancia: string, para: string, ids: { id: string; participant?: string }[]) =>
  (await chamar(creds, "POST", "chat/markMessageAsRead", instancia, { readMessages: ids.map((x) => ({ ...x, fromMe: false, remoteJid: jidDe(para) })) })).ok

// ── Leitura do aparelho ──────────────────────────────────────────────────────
const dataDe = (ts: any): string | null => { const n = Number(ts); const d = ts ? new Date(n ? n * 1000 : ts) : null; return d && !isNaN(d.getTime()) ? d.toISOString() : null }
const conversa = (jid: string) => ehGrupo(jid) || individual(jid)
const individual = (jid: string) => /@(s\.whatsapp\.net|lid)$/.test(jid) && !/^0@/.test(jid)

export type EvoContato = { jid: string; nome: string; foto: string }
export async function findContacts(creds: EvoCreds, instancia: string): Promise<EvoContato[]> {
  const r = await chamar(creds, "POST", "chat/findContacts", instancia, {}, 25000)
  return (Array.isArray(r.d) ? r.d : []).map((c: any) => ({ jid: String(c?.remoteJid || ""), nome: String(c?.pushName || ""), foto: String(c?.profilePicUrl || "") })).filter((c: EvoContato) => individual(c.jid))
}

/** O recibo mais avançado. O servidor devolve um registro por mudança, sem ordem garantida. */
const PESO = { sent: 1, delivered: 2, read: 3 } as const
const reciboDe = (m: any): "read" | "delivered" | "sent" => [...(m?.MessageUpdate || []).map((u: any) => u?.status), m?.status].map(statusDe).reduce<"read" | "delivered" | "sent">((a, b) => (b && PESO[b] > PESO[a] ? b : a), "sent")
export type EvoMensagem = { id: string; key: any; saida: boolean; texto: string; extra: Extra; em: string | null; status: string }
function mensagemDe(m: any, nomes?: Map<string, string>): EvoMensagem {
  const saida = !!m?.key?.fromMe
  return { id: m?.key?.id || "", key: m?.key || {}, saida, texto: textoDe(m).slice(0, 4000), extra: extraDe(m, nomes), em: dataDe(m?.messageTimestamp), status: saida ? reciboDe(m) : "delivered" }
}

export type EvoConversa = { jid: string; nome: string; foto: string; naoLidas: number; ultima: EvoMensagem | null }
/** Conversas com pessoas e grupos, da mais recente para a mais antiga. Nulo quando o servidor não respondeu. */
export async function findChats(creds: EvoCreds, instancia: string): Promise<EvoConversa[] | null> {
  const r = await chamar(creds, "POST", "chat/findChats", instancia, {}, 25000)
  if (!r.ok || !Array.isArray(r.d)) return null
  return r.d.map((c: any) => {
    const ultima = c?.lastMessage?.key ? mensagemDe(c.lastMessage) : null
    return { jid: String(c?.remoteJid || ""), nome: String(c?.pushName || (ultima && !ultima.saida ? c.lastMessage?.pushName : "") || ""), foto: String(c?.profilePicUrl || ""), naoLidas: Number(c?.unreadCount) || 0, ultima }
  }).filter((c: EvoConversa) => conversa(c.jid)).sort((a: EvoConversa, b: EvoConversa) => (b.ultima?.em || "").localeCompare(a.ultima?.em || ""))
}

/** Uma página do histórico, da mais nova para a mais antiga. */
export async function findMessages(creds: EvoCreds, instancia: string, wa: string, pagina = 1, tamanho = 150, nomes?: Map<string, string>): Promise<{ total: number; mensagens: EvoMensagem[] } | null> {
  const r = await chamar(creds, "POST", "chat/findMessages", instancia, { where: { key: { remoteJid: jidDe(wa) } }, page: pagina, offset: tamanho }, 20000)
  if (!r.ok) return null
  const regs: any[] = r.d?.messages?.records || []
  return { total: Number(r.d?.messages?.total) || regs.length, mensagens: regs.map((m) => mensagemDe(m, nomes)).filter((m) => m.id && m.texto && m.em) }
}

/** Recado, dados da conta comercial e foto de um contato. */
export type Perfil = { recado: string; comercial: boolean; email: string; descricao: string; site: string; foto: string }
export async function evoPerfil(creds: EvoCreds, instancia: string, wa: string): Promise<Perfil | null> {
  const r = await chamar(creds, "POST", "chat/fetchProfile", instancia, { number: destino(wa) }, 15000), d = r.d || {}, s = d.status
  return r.ok ? { recado: String((typeof s === "object" ? s?.status : s) || ""), comercial: !!d.isBusiness, email: String(d.email || ""), descricao: String(d.description || ""), site: String(d.website || ""), foto: String(d.picture || "") } : null
}

/** Arquiva ou tira do arquivo também no celular. */
export async function evoArquivar(creds: EvoCreds, instancia: string, wa: string, sim: boolean): Promise<boolean> {
  // o WhatsApp só aceita junto da última mensagem da conversa
  const r = await chamar(creds, "POST", "chat/findMessages", instancia, { where: { key: { remoteJid: jidDe(wa) } }, page: 1, offset: 1 }, 10000), m = r.d?.messages?.records?.[0]
  if (!m?.key?.id) return false
  return (await chamar(creds, "POST", "chat/archiveChat", instancia, { lastMessage: { key: { id: m.key.id, fromMe: !!m.key.fromMe, remoteJid: m.key.remoteJid, ...(m.key.participant ? { participant: m.key.participant } : {}) }, messageTimestamp: Math.floor(Number(m.messageTimestamp)) || Math.floor(Date.now() / 1000) }, archive: sim }, 15000)).ok
}

/** O que está arquivado, bloqueado e apagado no celular, e o telefone de cada código "@lid". Só existe com o complemento do servidor (servidor/evolution); sem ele, nulo. */
export async function evoEstado(creds: EvoCreds, instancia: string): Promise<({ arquivadas: string[]; bloqueados: string[] } & Celular) | null> {
  const r = await chamar(creds, "GET", "chat/fetchPrivacySettings", instancia, undefined, 30000), z = r.d?.zapfunnel
  return r.ok && Array.isArray(z?.arquivadas) && Array.isArray(z?.bloqueados) ? { arquivadas: z.arquivadas.map(String), bloqueados: z.bloqueados.map(String), lids: z.lids || {}, apagadas: z.apagadas || {}, limpas: z.limpas || {}, mensagensApagadas: Array.isArray(z.mensagensApagadas) ? z.mensagensApagadas.map(String) : [] } : null
}

// ── Ajustes do aparelho ──────────────────────────────────────────────────────
export type Privacidade = Record<"readreceipts" | "profile" | "status" | "online" | "last" | "groupadd", string>
export type Comportamento = { rejectCall: boolean; msgCall: string; groupsIgnore: boolean; alwaysOnline: boolean; readMessages: boolean; readStatus: boolean; syncFullHistory: boolean }
export async function evoAjustes(creds: EvoCreds, instancia: string): Promise<{ privacidade: Privacidade | null; comportamento: Comportamento | null }> {
  const [p, c] = await Promise.all([chamar(creds, "GET", "chat/fetchPrivacySettings", instancia, undefined, 30000), chamar(creds, "GET", "settings/find", instancia)])
  const v = p.d || {}, s = c.d || {}
  return {
    privacidade: p.ok && v.readreceipts ? { readreceipts: v.readreceipts, profile: v.profile, status: v.status, online: v.online, last: v.last, groupadd: v.groupadd } : null,
    comportamento: c.ok ? { rejectCall: !!s.rejectCall, msgCall: String(s.msgCall || ""), groupsIgnore: !!s.groupsIgnore, alwaysOnline: !!s.alwaysOnline, readMessages: !!s.readMessages, readStatus: !!s.readStatus, syncFullHistory: !!s.syncFullHistory } : null,
  }
}
export const evoPrivacidade = async (c: EvoCreds, i: string, p: Privacidade) => (await chamar(c, "POST", "chat/updatePrivacySettings", i, p, 25000)).ok
export const evoComportamento = async (c: EvoCreds, i: string, s: Comportamento) => (await chamar(c, "POST", "settings/set", i, s)).ok
export const evoMeuNome = async (c: EvoCreds, i: string, name: string) => (await chamar(c, "POST", "chat/updateProfileName", i, { name }, 20000)).ok
export const evoMeuRecado = async (c: EvoCreds, i: string, status: string) => (await chamar(c, "POST", "chat/updateProfileStatus", i, { status }, 20000)).ok
/** Sem `picture`, tira a foto. */
export const evoMinhaFoto = async (c: EvoCreds, i: string, picture?: string) => (picture ? await chamar(c, "POST", "chat/updateProfilePicture", i, { picture }, 30000) : await chamar(c, "DELETE", "chat/removeProfilePicture", i, undefined, 20000)).ok

/** "" quando a pessoa não tem foto ou a escondeu; nulo quando não deu para saber. */
export async function evoFoto(creds: EvoCreds, instancia: string, wa: string): Promise<string | null> {
  const r = await chamar(creds, "POST", "chat/fetchProfilePictureUrl", instancia, { number: destino(wa) }, 10000)
  return r.ok ? String(r.d?.profilePictureUrl || "") : null
}

export async function evoBaixarMidia(creds: EvoCreds, instancia: string, id: string): Promise<{ bytes: Buffer; mime: string; nome: string } | null> {
  const r = await chamar(creds, "POST", "chat/getBase64FromMediaMessage", instancia, { message: { key: { id } }, convertToMp4: false }, 40000)
  const b = String(r.d?.base64 || "")
  return r.ok && b ? { bytes: Buffer.from(b.replace(/^data:[^,]*,/, ""), "base64"), mime: String(r.d?.mimetype || "").split(";")[0].trim(), nome: String(r.d?.fileName || "arquivo") } : null
}

// ── Grupos ───────────────────────────────────────────────────────────────────
export type Participante = { id: string; fone: string; admin: boolean }
export type Grupo = { jid: string; nome: string; foto: string; descricao: string; total: number; criado: string | null; soAdmin: boolean; participantes: Participante[] }
const grupoDe = (g: any): Grupo => ({
  jid: String(g?.id || ""), nome: String(g?.subject || ""), foto: String(g?.pictureUrl || ""), descricao: String(g?.desc || ""), total: Number(g?.size) || g?.participants?.length || 0, criado: dataDe(g?.creation), soAdmin: !!g?.announce,
  participantes: (g?.participants || []).map((p: any) => ({ id: String(p?.id || ""), fone: String(p?.phoneNumber || (String(p?.id).endsWith("@s.whatsapp.net") ? p.id : "")).split("@")[0].split(":")[0], admin: !!p?.admin })),
})
export async function evoGrupos(creds: EvoCreds, instancia: string): Promise<Grupo[]> {
  const r = await chamar(creds, "GET", `group/fetchAllGroups/${encodeURIComponent(instancia)}?getParticipants=false`, "", undefined, 25000)
  return (Array.isArray(r.d) ? r.d : []).map(grupoDe).filter((g: Grupo) => ehGrupo(g.jid))
}
export async function evoGrupo(creds: EvoCreds, instancia: string, jid: string): Promise<Grupo | null> {
  const r = await chamar(creds, "GET", `group/findGroupInfos/${encodeURIComponent(instancia)}?groupJid=${encodeURIComponent(jid)}`, "", undefined, 20000)
  return r.ok && r.d?.id ? grupoDe(r.d) : null
}
export async function evoCriarGrupo(creds: EvoCreds, instancia: string, nome: string, numeros: string[]): Promise<Grupo> {
  const r = await chamar(creds, "POST", "group/create", instancia, { subject: nome, participants: numeros }, 40000)
  if (!r.ok || !r.d?.id) throw new Error(motivo(r))
  return grupoDe(r.d)
}
/** Muda nome, descrição, participantes, convite ou sai do grupo. Devolve o que o servidor respondeu. */
export async function evoMudarGrupo(creds: EvoCreds, instancia: string, metodo: "GET" | "POST" | "DELETE", rota: string, jid: string, corpo?: Record<string, unknown>): Promise<any> {
  const r = await chamar(creds, metodo, `group/${rota}/${encodeURIComponent(instancia)}?groupJid=${encodeURIComponent(jid)}`, "", corpo ? { groupJid: jid, ...corpo } : undefined, 25000)
  if (!r.ok) throw new Error(motivo(r))
  return r.d
}
export const evoBloquear = async (creds: EvoCreds, instancia: string, para: string, sim: boolean) => (await chamar(creds, "POST", "chat/updateBlockStatus", instancia, { number: destino(para), status: sim ? "block" : "unblock" })).ok
/** O número tem WhatsApp? Nulo quando não deu para saber. */
export async function evoTemWhatsApp(creds: EvoCreds, instancia: string, numero: string): Promise<{ existe: boolean; jid: string } | null> {
  const r = await chamar(creds, "POST", "chat/whatsappNumbers", instancia, { numbers: [numero] }, 15000), x = Array.isArray(r.d) ? r.d[0] : null
  return r.ok && x ? { existe: !!x.exists, jid: String(x.jid || "") } : null
}
