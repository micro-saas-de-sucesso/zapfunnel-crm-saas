// Expressões {{ ... }} e o passo Código. O JavaScript de quem usa o painel roda dentro do QuickJS:
// outra máquina virtual, sem rede, sem arquivos, sem acesso ao servidor, com limite de memória e de tempo.
import { newQuickJSWASMModuleFromVariant, type QuickJSContext, type QuickJSWASMModule } from "quickjs-emscripten-core"
import variante from "@jitl/quickjs-singlefile-cjs-release-sync"
import { ler, type Item } from "./tipos"

let modulo: Promise<QuickJSWASMModule> | null = null
const PRELUDIO = `
const __p = (n) => String(n).padStart(2, "0");
function formatar(d, f) { const x = new Date((d ? new Date(d) : new Date()).getTime() - 10800000); if (isNaN(x)) return ""; return String(f || "dd/MM/yyyy HH:mm").replace(/yyyy|MM|dd|HH|mm|ss/g, (k) => ({ yyyy: x.getUTCFullYear(), MM: __p(x.getUTCMonth() + 1), dd: __p(x.getUTCDate()), HH: __p(x.getUTCHours()), mm: __p(x.getUTCMinutes()), ss: __p(x.getUTCSeconds()) })[k]); }
const $now = new Date(), $today = new Date(formatar(null, "yyyy-MM-dd") + "T00:00:00-03:00");
const __e = (l) => l.map((json) => ({ json }));
function $(nome) { const l = JSON.parse(__no(String(nome))); return { all: () => __e(l), first: () => ({ json: l[0] || {} }), last: () => ({ json: l[l.length - 1] || {} }), item: { json: l[__i] || l[0] || {} }, get json() { return l[__i] || l[0] || {}; } }; }
const $node = new Proxy({}, { get: (_, n) => $(n) });
let __itens = [], __i = 0, $json = {};
const $input = { all: () => __e(__itens), first: () => ({ json: __itens[0] || {} }), last: () => ({ json: __itens[__itens.length - 1] || {} }), get item() { return { json: $json }; } };
const console = { log: (...a) => __log(a.map((x) => typeof x === "string" ? x : JSON.stringify(x)).join(" ")) };
`
export class Caixa {
  private ctx: QuickJSContext | null = null
  private fim = 0
  readonly registros: string[] = []
  constructor(private saidaDe: (nome: string) => Item[]) {}
  private async abrir() {
    if (this.ctx) return this.ctx
    modulo ??= newQuickJSWASMModuleFromVariant(variante as any)
    const rt = (await modulo).newRuntime()
    rt.setMemoryLimit(48 * 1024 * 1024); rt.setMaxStackSize(512 * 1024); rt.setInterruptHandler(() => Date.now() > this.fim)
    const ctx = rt.newContext()
    const fn = (nome: string, f: (s: string) => string | void) => { const h = ctx.newFunction(nome, (a) => { const r = f(ctx.getString(a)); return r === undefined ? ctx.undefined : ctx.newString(r) }); ctx.setProp(ctx.global, nome, h); h.dispose() }
    fn("__no", (n) => JSON.stringify(this.saidaDe(n))); fn("__log", (s) => { if (this.registros.length < 50) this.registros.push(s.slice(0, 500)) })
    this.ctx = ctx
    this.rodar(PRELUDIO)
    return ctx
  }
  private rodar(codigo: string, ms = 1500): string {
    const ctx = this.ctx!
    this.fim = Date.now() + ms
    const r = ctx.evalCode(codigo)
    if (r.error) { const e = ctx.dump(r.error); r.error.dispose(); throw new Error(e?.name === "InternalError" && /interrupted/.test(e.message) ? "O código demorou demais e foi interrompido." : `${e?.message || e}`.slice(0, 300)) }
    const v = ctx.dump(r.value); r.value.dispose()
    return typeof v === "string" ? v : ""
  }
  async preparar(itens: Item[]) { await this.abrir(); this.rodar(`__itens = JSON.parse(${JSON.stringify(JSON.stringify(itens))}); undefined`) }
  /** Troca cada {{ }} pelo valor. Texto que é uma expressão só mantém o tipo (número, lista, objeto). */
  async texto(t: string, item: Item, i: number): Promise<any> {
    if (!t.includes("{{")) return t
    const partes = t.split(/\{\{([\s\S]*?)\}\}/), so = partes.length === 3 && !partes[0].trim() && !partes[2].trim()
    let pronto = false
    const valor = async (e: string) => {
      const x = e.trim()
      if (/^\$json(\.[\p{L}_][\p{L}\p{N}_]*|\[\d+\])*$/u.test(x)) return x === "$json" ? item : ler(item, x)
      await this.abrir()
      if (!pronto) { this.rodar(`$json = JSON.parse(${JSON.stringify(JSON.stringify(item))}); __i = ${i}; undefined`); pronto = true }
      const s = this.rodar(`(() => { const v = (${x}\n); return v === undefined ? "" : JSON.stringify({ v }); })()`)
      return s ? JSON.parse(s).v : undefined
    }
    if (so) return valor(partes[1])
    let r = ""
    for (let k = 0; k < partes.length; k++) { if (k % 2 === 0) { r += partes[k]; continue } const v = await valor(partes[k]); r += v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v) }
    return r
  }
  async tudo(v: any, item: Item, i: number): Promise<any> {
    if (typeof v === "string") return this.texto(v, item, i)
    if (Array.isArray(v)) { const r = []; for (const x of v) r.push(await this.tudo(x, item, i)); return r }
    if (v && typeof v === "object") { const r: any = {}; for (const k in v) r[k] = await this.tudo(v[k], item, i); return r }
    return v
  }
  /** O passo Código: recebe os itens e devolve uma lista. */
  async codigo(fonte: string, itens: Item[]): Promise<Item[]> {
    await this.preparar(itens)
    const s = this.rodar(`(() => { $json = __itens[0] || {}; __i = 0; const items = $input.all(); const r = (function () { ${fonte}\n })(); return r === undefined || r === null ? "[]" : JSON.stringify(Array.isArray(r) ? r : [r]); })()`, 3000)
    if (s.length > 1500000) throw new Error("O código devolveu dados demais.")
    return (JSON.parse(s || "[]") as any[]).map((x) => (x && typeof x === "object" && !Array.isArray(x) ? (x.json && typeof x.json === "object" && Object.keys(x).every((k) => ["json", "binary", "pairedItem"].includes(k)) ? x.json : x) : { valor: x }))
  }
  fechar() { if (this.ctx) { const rt = this.ctx.runtime; this.ctx.dispose(); rt.dispose(); this.ctx = null } }
}
