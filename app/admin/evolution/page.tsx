"use client"

import { useState } from "react"
import { Bell, Download, ExternalLink, RefreshCw, RotateCw, Undo2 } from "lucide-react"
import { AdminShell } from "@/components/admin/admin-shell"
import { acaoLinha, Confirmar, Espera, gravar, useDados } from "@/components/admin/dados"
import { botao, botaoLeve, campo, Janela, Rotulo } from "@/components/crm/janela"
import { Contar, Girando, Grade, Numero, Selo, Tabela, Tile, Vazio, type Tom } from "@/components/ui/bento"

type Dono = { rotulo: string; conta: string; nome: string; status: string; adotada: boolean; minha: boolean }
type Inst = { nome: string; estado: string; fone: string; perfil: string; mensagens: number; contatos: number; conversas: number; aviso: "certo" | "outro" | "nenhum" | "sem-resposta"; avisoPara: string; dono: Dono | null }
type Resposta = { ligado: boolean; manager: string; endereco: string; servidor: { versao: string; ms: number } | null; instancias: Inst[]; perdidas?: { nome: string; rotulo: string; conta: string }[]; semLista?: boolean }

const ROTA = "/api/admin/evolution"
const ESTADO: Record<string, [string, Tom]> = { open: ["conectada", "verde"], connecting: ["conectando", "ambar"], close: ["desconectada", "vermelho"] }
const AVISO: Record<Inst["aviso"], [string, Tom]> = { certo: ["chegam aqui", "verde"], outro: ["outro endereço", "ambar"], nenhum: ["desligados", "neutro"], "sem-resposta": ["não respondeu", "vermelho"] }
const n = (v: number) => v.toLocaleString("pt-BR")
const fone = (f: string) => { const m = f.match(/^55(\d{2})(\d{4,5})(\d{4})$/); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : f ? `+${f}` : "sem número" }

function Trazer({ i, onClose, onFeito }: { i: Inst; onClose: () => void; onFeito: () => void }) {
  const [rotulo, setRotulo] = useState(i.perfil || i.nome), [vai, setVai] = useState(false), outro = i.aviso === "outro"
  async function sim(e: React.FormEvent) {
    e.preventDefault(); setVai(true)
    const r = await gravar("POST", ROTA, { acao: "adotar", nome: i.nome, rotulo, trocar: outro }, "Número ligado. As conversas começam a chegar.")
    setVai(false); if (r) { onClose(); onFeito() }
  }
  return (
    <Janela titulo="Trazer para o ZapFunnel" onClose={onClose}>
      <form onSubmit={sim} className="space-y-4">
        <p className="text-sm text-muted-foreground">A instância <b className="break-all text-foreground">{i.nome}</b> entra nos seus números sem ler QR Code de novo. Ela continua no Manager, e desligar por aqui não encerra a sessão.</p>
        {outro && <p className="rounded-2xl bg-amber-400/15 p-3 text-sm text-amber-300">Hoje ela avisa <b className="break-all">{i.avisoPara}</b>. A Evolution guarda um endereço só: ao trazer, esse sistema para de receber as mensagens.</p>}
        <label className="block"><Rotulo>Nome do número</Rotulo><input value={rotulo} onChange={(e) => setRotulo(e.target.value)} maxLength={60} required className={campo} /></label>
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={botaoLeve}>Voltar</button><button disabled={vai || !rotulo.trim()} className={botao}>{vai && <Girando />}{outro ? "Trocar e trazer" : "Trazer"}</button></div>
      </form>
    </Janela>
  )
}

export default function AdminEvolution() {
  const { d, erro, ler } = useDados<Resposta>(ROTA)
  const [trazer, setTrazer] = useState<Inst | null>(null), [reiniciar, setReiniciar] = useState<Inst | null>(null), [devolver, setDevolver] = useState<Inst | null>(null)
  const fazer = async (acao: string, i: Inst, certo: string) => { if (await gravar("POST", ROTA, { acao, nome: i.nome }, certo)) ler() }
  const L = d?.instancias || [], abertas = L.filter((i) => i.estado === "open").length, soltas = L.filter((i) => !i.dono).length, soma = (k: "mensagens" | "contatos") => L.reduce((s, i) => s + i[k], 0)
  return (
    <AdminShell title="Evolution API" subtitle="O servidor do WhatsApp na sua VPS">
      {!d ? <Espera erro={erro} onTentar={ler} /> : !d.ligado ? <Tile><Vazio titulo="Evolution API não configurada">Preencha EVOLUTION_API_URL e EVOLUTION_API_KEY na hospedagem.</Vazio></Tile> : (
        <Grade>
          <Tile titulo="Servidor" className="sm:col-span-2 lg:col-span-4" acao={<Selo tom={d.servidor ? "verde" : "vermelho"}>{d.servidor ? "no ar" : "fora do ar"}</Selo>}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0"><p className="break-all text-[22px] font-semibold tracking-[-0.03em]">{d.endereco}</p><p className="mt-1 text-[13px] text-muted-foreground">{d.servidor ? `Versão ${d.servidor.versao}, respondeu em ${n(d.servidor.ms)} ms` : "O servidor não respondeu a esta consulta."}</p></div>
              <div className="flex flex-wrap gap-2"><button onClick={ler} className={botaoLeve}><RefreshCw className="size-4" /> Atualizar</button><a href={d.manager} target="_blank" rel="noopener noreferrer" className={botao}><ExternalLink className="size-4" /> Abrir o Manager</a></div>
            </div>
          </Tile>
          <Numero rotulo="Instâncias" valor={<Contar valor={L.length} />} nota={`${abertas} ${abertas === 1 ? "conectada" : "conectadas"}`} />
          <Numero rotulo="Fora do ZapFunnel" valor={<Contar valor={soltas} />} nota="criadas no Manager" />
          <Numero rotulo="Mensagens" valor={<Contar valor={soma("mensagens")} />} nota="guardadas no servidor" />
          <Numero rotulo="Contatos" valor={<Contar valor={soma("contatos")} />} nota="de todas as instâncias" />
          <Tile titulo="Instâncias" className="sm:col-span-2 lg:col-span-4">
            {d.semLista ? <Vazio titulo="O servidor não devolveu a lista.">Confira a chave da API e tente de novo.</Vazio> : (
              <Tabela colunas={["Número", "Situação", "Avisos", "Conta no ZapFunnel", "Mensagens", null]} vazio="Nenhuma instância no servidor.">
                {L.map((i) => { const [e, te] = ESTADO[i.estado] || [i.estado, "neutro" as Tom], [v, tv] = AVISO[i.aviso]; return (
                  <tr key={i.nome}>
                    <td><p className="font-medium">{i.perfil || fone(i.fone)}</p><p className="text-[12px] text-muted-foreground">{i.perfil && i.fone ? `${fone(i.fone)}, ` : ""}{i.nome}</p></td>
                    <td><Selo tom={te}>{e}</Selo></td>
                    <td title={i.avisoPara}><Selo tom={tv}>{v}</Selo></td>
                    <td>{i.dono ? <><p>{i.dono.rotulo}</p><p className="text-[12px] text-muted-foreground">{i.dono.conta}{i.dono.adotada ? ", veio do Manager" : ""}</p></> : <span className="text-muted-foreground">nenhuma</span>}</td>
                    <td className="font-mono text-[12px]">{n(i.mensagens)}</td>
                    <td><div className="flex justify-end gap-1">
                      {!i.dono && i.estado === "open" && <button onClick={() => setTrazer(i)} className={`${botaoLeve} whitespace-nowrap !px-3 !py-1.5`}><Download className="size-4" /> Trazer</button>}
                      {i.dono && i.aviso !== "certo" && <button onClick={() => fazer("avisos", i, "Avisos ligados de novo.")} title="Religar os avisos" aria-label={`Religar os avisos de ${i.nome}`} className={acaoLinha}><Bell className="size-4" /></button>}
                      {i.dono?.adotada && <button onClick={() => setDevolver(i)} title="Devolver ao Manager" aria-label={`Devolver ${i.nome} ao Manager`} className={acaoLinha}><Undo2 className="size-4" /></button>}
                      <button onClick={() => setReiniciar(i)} title="Reiniciar" aria-label={`Reiniciar ${i.nome}`} className={acaoLinha}><RotateCw className="size-4" /></button>
                    </div></td>
                  </tr>) })}
              </Tabela>
            )}
          </Tile>
          {!!d.perdidas?.length && <Tile titulo="Números sem instância" nota="apagadas no servidor" className="sm:col-span-2 lg:col-span-4"><ul className="text-[13px]">{d.perdidas.map((p) => <li key={p.nome} className="border-t border-border py-2.5"><b className="font-medium">{p.rotulo}</b> <span className="text-muted-foreground">{p.conta}. A pessoa precisa conectar de novo.</span></li>)}</ul></Tile>}
        </Grade>
      )}
      {trazer && <Trazer i={trazer} onClose={() => setTrazer(null)} onFeito={ler} />}
      {reiniciar && <Confirmar titulo="Reiniciar esta instância?" acao="Reiniciar" onClose={() => setReiniciar(null)} onSim={() => fazer("reiniciar", reiniciar, "Instância reiniciada.")}>O número fica alguns segundos sem enviar nem receber. Não é preciso ler o QR Code de novo.</Confirmar>}
      {devolver && <Confirmar titulo="Devolver ao Manager?" acao="Devolver" onClose={() => setDevolver(null)} onSim={() => fazer("devolver", devolver, "Instância devolvida.")}>As conversas já recebidas ficam. As novas param de chegar aqui, e a sessão continua ligada no Manager.</Confirmar>}
    </AdminShell>
  )
}
