// Aviso sonoro de mensagem nova. O som é próprio, criado na hora pelo navegador:
// duas notas curtas e macias, no jeito dos aplicativos de conversa.
export const CHAVE_SOM = "zf-som"
let ctx: AudioContext | null = null
export const somLigado = () => { try { return localStorage.getItem(CHAVE_SOM) !== "0" } catch { return true } }

/** O navegador só deixa tocar depois do primeiro toque na página. */
export function prepararSom() {
  const f = () => { try { ctx ??= new AudioContext(); if (ctx.state === "suspended") ctx.resume() } catch { /* navegador sem áudio */ } }
  addEventListener("pointerdown", f, { passive: true }); addEventListener("keydown", f)
  return () => { removeEventListener("pointerdown", f); removeEventListener("keydown", f) }
}
export function tocarAviso() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === "suspended") ctx.resume()
    const t0 = ctx.currentTime + 0.02
    for (const [atraso, nota, forca] of [[0, 1046.5, 0.2], [0.11, 1568, 0.24]] as const) {
      const t = t0 + atraso, saida = ctx.createGain()
      saida.gain.setValueAtTime(0.0001, t); saida.gain.exponentialRampToValueAtTime(forca, t + 0.008); saida.gain.exponentialRampToValueAtTime(0.0001, t + 0.38)
      saida.connect(ctx.destination)
      // a nota e um harmônico fraco dão o timbre de sino
      for (const [m, v] of [[1, 1], [2.01, 0.18]] as const) {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.type = "sine"; o.frequency.setValueAtTime(nota * m * 1.04, t); o.frequency.exponentialRampToValueAtTime(nota * m, t + 0.05); g.gain.value = v
        o.connect(g).connect(saida); o.start(t); o.stop(t + 0.42)
      }
    }
  } catch { /* navegador sem áudio */ }
}
