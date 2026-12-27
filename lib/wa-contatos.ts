// Regras comuns de endereço, nome e texto do WhatsApp, usadas pelo aviso em tempo real,
// pela sincronização e pelo envio. O WhatsApp identifica muita gente por um código que
// termina em "@lid" no lugar do telefone: nesse caso o endereço inteiro é o que vale.
type Db = any

export const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "")
export const ehLid = (wa?: string | null) => /@lid$/.test(String(wa || ""))
export const ehGrupo = (wa?: string | null) => /@g\.us$/.test(String(wa || ""))
/** Pessoa que veio de outro canal. O endereço nunca vira telefone: assim nada sai pelo WhatsApp por engano. */
export const canalDe = (wa?: string | null) => (/^-?\d+@(telegram|instagram)$/.exec(String(wa || ""))?.[1] as "telegram" | "instagram" | undefined) || null
/** Para quem enviar. */
export const destino = (wa: string) => (ehLid(wa) || ehGrupo(wa) || canalDe(wa) ? wa : digitos(String(wa).split("@")[0].split(":")[0]))
export const jidDe = (wa: string) => (String(wa).includes("@") ? String(wa) : `${digitos(wa)}@s.whatsapp.net`)

/** Celular do Brasil com e sem o nono dígito: o WhatsApp guarda dos dois jeitos. */
export function variantes(fone?: string | null): string[] {
  const n = digitos(fone)
  if (!n) return []
  const m = /^55(\d{2})(9?)(\d{8})$/.exec(n)
  return m && (m[2] || /^[6-9]/.test(m[3])) ? [`55${m[1]}9${m[3]}`, `55${m[1]}${m[3]}`] : [n]
}

/** Quem está do outro lado da mensagem. O telefone só vem junto do "@lid" em parte dos avisos. */
export function pessoaDe(key: any): { wa: string; phone: string | null } {
  const jid = String(key?.remoteJid || ""), alt = String(key?.remoteJidAlt || "")
  if (ehGrupo(jid)) return { wa: jid, phone: null }
  const fone = [jid, alt].find((j) => j.endsWith("@s.whatsapp.net")), lid = [jid, alt].find((j) => j.endsWith("@lid"))
  const phone = fone ? digitos(fone.split("@")[0].split(":")[0]) : null
  return { wa: lid ? `${digitos(lid.split("@")[0].split(":")[0])}@lid` : phone || "", phone }
}

/** Nome que é só número, código ou provisório: pode ser trocado pelo nome de verdade. */
export const semNome = (nome?: string | null) => !nome || /^[+\d\s().-]+(@.*)?$/.test(nome) || /^Contato( \d{1,4})?$/.test(nome)
const nomeLimpo = (nome?: string | null) => { const n = String(nome || "").trim().slice(0, 120); return semNome(n) || n === "Você" ? "" : n }
export const nomeProvisorio = (wa: string) => (ehGrupo(wa) ? "Grupo sem nome" : ehLid(wa) ? `Contato ${digitos(wa).slice(-4)}` : digitos(wa))

/** O endereço da foto vem com a validade dentro dele (oe=, em hexadecimal). */
export function fotoVencida(url?: string | null): boolean {
  if (!url) return false
  const oe = /[?&]oe=([0-9a-f]+)/i.exec(url)?.[1]
  return !!oe && parseInt(oe, 16) * 1000 < Date.now() + 3600000
}

export const statusDe = (s: any): "read" | "delivered" | "sent" | null => {
  const v = String(s ?? "").toUpperCase()
  return /READ|PLAYED/.test(v) || v === "4" || v === "5" ? "read" : /DELIVERY/.test(v) || v === "3" ? "delivered" : /SERVER_ACK/.test(v) || v === "2" ? "sent" : null
}

/** Abre os envelopes (temporária, visualização única, álbum, edição) até a mensagem de verdade. */
function dentro(m: any): any {
  let y = m?.message || {}
  for (let i = 0; i < 4; i++) {
    const z = y.ephemeralMessage?.message || y.viewOnceMessage?.message || y.viewOnceMessageV2?.message || y.viewOnceMessageV2Extension?.message || y.documentWithCaptionMessage?.message || y.associatedChildMessage?.message
    if (!z) break
    y = z
  }
  return y
}
const enqueteDe = (y: any) => y.pollCreationMessage || y.pollCreationMessageV2 || y.pollCreationMessageV3 || y.pollCreationMessageV5
/** O que a pessoa lê. Mídia vira "[imagem] legenda"; reação e avisos internos não são mensagem. */
export function textoDe(m: any): string {
  const y = dentro(m), com = (marca: string, legenda?: string) => `[${marca}] ${legenda || ""}`.trim()
  if (y.conversation || y.extendedTextMessage?.text) return y.conversation || y.extendedTextMessage.text
  if (y.imageMessage) return com("imagem", y.imageMessage.caption)
  if (y.videoMessage) return com("vídeo", y.videoMessage.caption)
  if (y.ptvMessage) return "[vídeo]"
  if (y.audioMessage) return "[áudio]"
  if (y.stickerMessage || y.lottieStickerMessage) return "[figurinha]"
  if (y.documentMessage) return com("documento", y.documentMessage.caption || y.documentMessage.fileName)
  if (y.locationMessage || y.liveLocationMessage) return com("localização", y.locationMessage?.name)
  if (y.contactMessage) return com("contato", y.contactMessage.displayName)
  if (y.contactsArrayMessage) return com("contato", (y.contactsArrayMessage.contacts || []).map((c: any) => c?.displayName).filter(Boolean).join(", "))
  const enquete = enqueteDe(y)
  if (enquete) return com("enquete", enquete.name)
  const modelo = y.templateMessage?.hydratedTemplate || y.templateMessage?.hydratedFourRowTemplate
  return y.buttonsResponseMessage?.selectedDisplayText || y.listResponseMessage?.title || y.templateButtonReplyMessage?.selectedDisplayText
    || modelo?.hydratedContentText || y.buttonsMessage?.contentText || y.listMessage?.description || y.interactiveMessage?.body?.text || ""
}
export const MARCA = /^\[(imagem|vídeo|áudio|figurinha|documento|localização|contato|enquete|ligação)\] ?/

// ── O que vai junto da mensagem ──────────────────────────────────────────────
// A tabela de mensagens só tem o texto. Quem falou no grupo, a mensagem citada, as reações, a
// duração e a estrela vão no fim dele, depois de um separador invisível, e saem na leitura.
export type Extra = {
  n?: string; p?: string // quem falou no grupo: nome e código
  q?: { id: string; t: string; n?: string } // mensagem citada
  r?: { e: string; de: string }[] // reações ("eu" é quem usa o painel)
  s?: number; b?: number; g?: [number, number]; o?: string[]; c?: string // segundos, bytes, mapa, opções da enquete, telefone do contato
  f?: 1; e?: 1 // encaminhada, com estrela
  u?: string // arquivo de outro canal
}
const SEP = "\u2063\u2063"
export function juntar(texto: string, x?: Extra | null): string {
  const limpo = texto.split(SEP).join(""), e = Object.fromEntries(Object.entries(x || {}).filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length)))
  return Object.keys(e).length ? `${limpo}${SEP}${JSON.stringify(e)}` : limpo
}
// como a versão antiga do sistema gravava o que não era texto
const ANTIGAS: Record<string, string> = { image: "[imagem]", video: "[vídeo]", ptv: "[vídeo]", audio: "[áudio]", sticker: "[figurinha]", document: "[documento]", contact: "[contato]", contactsArray: "[contato]", location: "[localização]", liveLocation: "[localização]", list: "Mensagem com menu. Abra no celular.", buttons: "Mensagem com botões. Abra no celular.", template: "Mensagem com botões. Abra no celular.", interactive: "Mensagem com botões. Abra no celular." }
/** Texto e complementos de uma linha do banco. `antiga` é mídia de antes desta conexão: o arquivo não existe mais. */
export function separar(corpo?: string | null): { texto: string; extra: Extra; antiga?: boolean } {
  const s = String(corpo || ""), i = s.indexOf(SEP)
  if (i >= 0) { try { return { texto: s.slice(0, i), extra: JSON.parse(s.slice(i + SEP.length)) || {} } } catch { return { texto: s.slice(0, i), extra: {} } } }
  const velha = /^\[(\w+)Message\]$/.exec(s.trim())
  if (!velha) return { texto: s, extra: {} }
  const texto = ANTIGAS[velha[1]] || ""
  return { texto, extra: {}, antiga: texto.startsWith("[") }
}
export const textoLimpo = (corpo?: string | null) => separar(corpo).texto

const numero = (v: any): number | undefined => { const n = typeof v === "object" && v ? Number(v.low) : Number(v); return n > 0 ? n : undefined }
/** Os complementos de uma mensagem que veio da Evolution. `nomes` traduz o código de quem foi citado. */
export function extraDe(m: any, nomes?: Map<string, string>): Extra {
  const y = dentro(m), corpo: any = Object.entries(y).find(([k, v]) => k !== "messageContextInfo" && v && typeof v === "object")?.[1] || {}
  const c = m?.contextInfo?.quotedMessage || m?.contextInfo?.isForwarded ? m.contextInfo : corpo.contextInfo || m?.contextInfo || {}, x: Extra = {}
  if (ehGrupo(m?.key?.remoteJid) && !m.key.fromMe) {
    const quem = String(m.key.participant || m.participant || "")
    if (quem) { x.p = quem.replace(/:\d+@/, "@"); x.n = String(m.pushName || nomes?.get(quem) || nomes?.get(String(m.key.participantAlt || "")) || "").trim().slice(0, 60) || undefined }
  }
  if (c.stanzaId && c.quotedMessage) x.q = { id: String(c.stanzaId), t: textoDe({ message: c.quotedMessage }).slice(0, 180), n: nomes?.get(String(c.participant || "")) || undefined }
  if (c.isForwarded) x.f = 1
  const midia = y.audioMessage || y.videoMessage || y.ptvMessage || y.imageMessage || y.documentMessage
  if (midia) { x.s = numero(midia.seconds); if (!y.imageMessage) x.b = numero(midia.fileLength) }
  const l = y.locationMessage || y.liveLocationMessage
  if (l && Number.isFinite(Number(l.degreesLatitude)) && l.degreesLatitude !== null) x.g = [Number(l.degreesLatitude), Number(l.degreesLongitude)]
  if (enqueteDe(y)) x.o = (enqueteDe(y).options || []).map((o: any) => String(o?.optionName || "").slice(0, 100)).slice(0, 12)
  if (y.contactMessage) x.c = digitos(/waid=(\d+)/.exec(String(y.contactMessage.vcard || ""))?.[1]) || undefined
  return JSON.parse(JSON.stringify(x))
}
/** Para o robô vale a legenda; sem legenda, fica a marca. */
export const semMarca = (t: string) => t.replace(MARCA, "").trim() || t

export type Contato = { id: string; wa_id: string; name: string | null; phone: string | null; avatar_url: string | null }
const COLUNAS = "id,wa_id,name,phone,avatar_url"

/**
 * Acha o contato pelo código ou pelo telefone, completa o que faltava e só cria se não existir.
 * Nunca troca um nome que a pessoa arrumou.
 */
export async function garantirContato(db: Db, userId: string, p: { wa: string; phone?: string | null; nome?: string; foto?: string | null }): Promise<{ contato: Contato; novo: boolean } | null> {
  const grupo = ehGrupo(p.wa), nome = grupo ? String(p.nome || "").trim().slice(0, 120) : nomeLimpo(p.nome), fones = variantes(p.phone)
  const chaves = [...new Set([p.wa, grupo || canalDe(p.wa) ? "" : digitos(p.wa), ...fones])].filter(Boolean)
  const { data } = await db.from("contacts").select(COLUNAS).eq("user_id", userId).or([...chaves.map((c) => `wa_id.eq."${c}"`), ...fones.map((f) => `phone.eq."${f}"`)].join(",")).limit(10)
  const achados: Contato[] = data || []
  const atual = achados.find((c) => c.wa_id === p.wa) || achados.find((c) => ehLid(p.wa) && c.wa_id === digitos(p.wa)) || achados[0]
  if (!atual) {
    const { data: novo, error } = await db.from("contacts").upsert({ user_id: userId, wa_id: p.wa, name: nome || nomeProvisorio(p.phone || p.wa), phone: p.phone || null, avatar_url: p.foto ?? null }, { onConflict: "user_id,wa_id" }).select(COLUNAS).single()
    if (error) { console.error("contato", error.message); return null }
    return { contato: novo, novo: true }
  }
  const muda: any = {}
  const lid = ehLid(p.wa) ? digitos(p.wa) : ""
  if (ehLid(p.wa) && atual.wa_id !== p.wa) muda.wa_id = p.wa
  // antes, o código do WhatsApp era gravado como se fosse o telefone
  if (p.phone ? !variantes(p.phone).includes(atual.phone || "") : lid && atual.phone === lid) muda.phone = p.phone || null
  if (grupo) { if (nome && nome !== atual.name) muda.name = nome } // o nome do grupo é o que está no WhatsApp
  else if (semNome(atual.name)) { const n = nome || nomeProvisorio(p.phone || muda.phone || (lid && atual.phone !== lid && atual.phone) || p.wa); if (n !== atual.name) muda.name = n }
  if (p.foto !== undefined && p.foto !== null && p.foto !== atual.avatar_url) muda.avatar_url = p.foto
  if (!Object.keys(muda).length) return { contato: atual, novo: false }
  // o mesmo contato pode ter sido criado duas vezes, uma pelo telefone e outra pelo código: a cópia vazia sai
  for (const c of achados.filter((c) => c.id !== atual.id && (c.wa_id === muda.wa_id || (muda.phone && variantes(muda.phone).includes(c.phone || c.wa_id))))) {
    const [{ count: a }, { count: b }] = await Promise.all(["conversations", "leads"].map((t) => db.from(t).select("id", { count: "exact", head: true }).eq("contact_id", c.id)))
    if (!a && !b) await db.from("contacts").delete().eq("id", c.id).eq("user_id", userId)
    else if (c.wa_id === muda.wa_id) delete muda.wa_id
  }
  const { error } = await db.from("contacts").update({ ...muda, updated_at: new Date().toISOString() }).eq("id", atual.id).eq("user_id", userId)
  if (error) { console.error("contato", error.message); return { contato: atual, novo: false } }
  if (muda.name || muda.phone !== undefined) {
    const { data: leads } = await db.from("leads").select("id,name,phone").eq("user_id", userId).eq("contact_id", atual.id)
    for (const l of leads || []) {
      const v: any = {}
      if (muda.name && semNome(l.name)) v.name = muda.name
      if (muda.phone !== undefined && (!l.phone || l.phone === atual.phone || l.phone === lid)) v.phone = muda.phone
      if (Object.keys(v).length) await db.from("leads").update(v).eq("id", l.id)
    }
  }
  return { contato: { ...atual, ...muda }, novo: false }
}
