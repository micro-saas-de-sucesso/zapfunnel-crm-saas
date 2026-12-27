// O tipo do arquivo vem dos primeiros bytes. O nome e o tipo informados pelo navegador podem mentir.
const comeca = (b: Buffer, ...v: number[]) => v.every((x, i) => b[i] === x)
const texto = (b: Buffer, de: number, ate: number) => b.subarray(de, ate).toString("latin1")

export function tipoReal(b: Buffer): string | null {
  if (comeca(b, 0xff, 0xd8, 0xff)) return "image/jpeg"
  if (comeca(b, 0x89, 0x50, 0x4e, 0x47)) return "image/png"
  if (texto(b, 0, 4) === "GIF8") return "image/gif"
  if (texto(b, 0, 4) === "RIFF") return texto(b, 8, 12) === "WEBP" ? "image/webp" : texto(b, 8, 12) === "WAVE" ? "audio/wav" : null
  if (texto(b, 0, 4) === "%PDF") return "application/pdf"
  if (texto(b, 0, 4) === "OggS") return "audio/ogg"
  if (texto(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "audio/mpeg"
  if (texto(b, 4, 8) === "ftyp") return /^M4A/.test(texto(b, 8, 12)) ? "audio/mp4" : "video/mp4"
  if (comeca(b, 0x1a, 0x45, 0xdf, 0xa3)) return "video/webm"
  if (comeca(b, 0x50, 0x4b, 0x03, 0x04)) return "application/zip" // docx, xlsx e zip
  return null
}
const FOTO: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }

/** Foto ou logo enviada pela pessoa: confere tamanho e tipo de verdade. */
export async function lerImagem(req: Request, campo = "file", maxMb = 4): Promise<{ bytes: Buffer; mime: string; ext: string } | { erro: string }> {
  const arq = (await req.formData().catch(() => null))?.get(campo)
  if (!(arq instanceof Blob) || !arq.size) return { erro: "Escolha uma imagem." }
  if (arq.size > maxMb * 1024 * 1024) return { erro: `A imagem passa de ${maxMb} MB.` }
  const bytes = Buffer.from(await arq.arrayBuffer()), mime = tipoReal(bytes) || ""
  return FOTO[mime] ? { bytes, mime, ext: FOTO[mime] } : { erro: "Use uma imagem JPG, PNG, WebP ou GIF." }
}
