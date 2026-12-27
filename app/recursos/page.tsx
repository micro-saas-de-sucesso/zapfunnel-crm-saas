import type { Metadata } from "next"
import Link from "next/link"
import { Casca } from "@/components/site/casca"
import { Capa, Confere, Foto } from "@/components/site/pecas"
import { GRUPOS, SERVICOS } from "@/lib/integracoes/catalogo"

export const metadata: Metadata = { title: "Recursos", description: "Conversas, funil, contatos, campanhas, automações, relatórios e integrações do ZapFunnel, com as telas de cada área.", alternates: { canonical: "/recursos" } }

const AREAS = [
  { id: "conversas", nome: "Conversas", foto: "ficha", h: 1259, texto: "A caixa de entrada funciona como o WhatsApp que você conhece, com a ficha do cliente aberta ao lado. O que sai daqui aparece também no celular.", itens: ["Foto, vídeo, áudio gravado na tela, documento, figurinha e enquete", "Marcas de enviada, entregue e lida", "Editar e apagar o que já foi enviado", "Grupos, favoritas, arquivadas, silenciadas e bloqueados", "Mensagem agendada e sugestão de resposta com IA"] },
  { id: "funil", nome: "Funil de vendas", foto: "funil", h: 1103, texto: "Um quadro com seis etapas, de Novo a Ganho ou Perdido. Contato novo entra sozinho na primeira coluna.", itens: ["Arrastar e soltar, também no celular", "Valor de cada venda e soma por etapa", "Histórico do lead e anotação no cartão", "Mudar de etapa pode disparar uma automação"] },
  { id: "contatos", nome: "Contatos", foto: "contatos", h: 1259, texto: "Todo mundo que já falou com você, com foto do WhatsApp, etiquetas e a data da última conversa.", itens: ["Busca por nome ou telefone, em cartões ou lista", "Etiquetas em lote e filtros combinados", "Exportação em planilha", "Tempo de resposta e mídias trocadas na ficha"] },
  { id: "campanhas", nome: "Campanhas", foto: "broadcast", h: 1259, texto: "Uma mensagem para um grupo de contatos, com o nome de cada pessoa. O envio é feito aos poucos, para proteger o número.", itens: ["Escolha por etiqueta ou a base inteira", "Envio na hora ou com data marcada", "Contagem de enviadas e de falhas", "Feita para quem aceitou receber: massa para desconhecidos bloqueia o número"] },
  { id: "automacoes", nome: "Automações, fluxos e IA", foto: "automacao", h: 1259, texto: "Nas automações, você liga passos numa tela livre. Nos fluxos, monta uma conversa guiada por perguntas. A IA entra nos dois quando você quiser.", itens: ["Nove formas de começar: palavra, etapa, horário, webhook e outras", "Condições, vários caminhos, espera e repetição em lotes", "Chamada a outros sistemas por HTTP e código isolado", "Teste que não envia nada e lista de execuções", "Quando alguém da equipe assume, o fluxo fica quieto"] },
  { id: "relatorios", nome: "Relatórios", foto: "relatorios", h: 1728, texto: "Atendimento, vendas, contatos e campanhas em números, com o período de agora ao lado do anterior.", itens: ["Tempo até responder e horários de maior movimento", "Vendas ganhas, em aberto e conversão", "Meta do mês", "Período livre, planilha e PDF"] },
]
const SEGURANCA = [
  ["Cada conta vê só o que é dela", "Toda consulta ao banco filtra pelo dono dos dados, no servidor."],
  ["Chaves guardadas cifradas", "Os tokens de Trello, Slack e outros são cifrados e nunca voltam para a tela."],
  ["Entrada protegida", "Verificação contra robôs, limite de tentativas de senha e cadastro feito só pela equipe."],
  ["Conexão segura", "O site só responde por HTTPS e os avisos de outros sistemas são conferidos por assinatura."],
  ["Nada guardado no aparelho", "O aplicativo instalado não deixa cópia das conversas no celular ou no computador."],
  ["Seus dados, seu pedido", "Pela LGPD, você pode pedir para ver, corrigir, levar ou apagar o que é seu."],
]

export default function Recursos() {
  return (
    <Casca>
      <Capa titulo="Tudo o que acontece depois do primeiro oi" texto="Cada área do ZapFunnel, com a tela de verdade e o que dá para fazer nela. A loja das imagens é de exemplo." />
      {AREAS.map((a, i) => <section key={a.id} id={a.id} className={`s-secao ${i % 2 ? "" : "s-tinta relative"}`}><div className={`s-caixa s-dupla larga ${i % 2 ? "inv" : ""}`}>
        <div className="s-foto sombra" data-surge={i % 2 ? "dir" : "esq"}><Foto nome={a.foto} h={a.h} primeiro={!i} alt={`Tela de ${a.nome} do ZapFunnel`} /></div>
        <div data-surge={i % 2 ? "esq" : "dir"}><h2>{a.nome}</h2><p>{a.texto}</p><Confere itens={a.itens} /></div></div></section>)}
      <section id="integracoes" className="s-secao s-tinta s-verde relative"><div className="s-caixa"><div className="s-centro"><h2>Integrações</h2><p>Cada serviço usa a sua própria chave. A tela mostra onde achar e confere na hora se funcionou.</p></div>
        <div className="s-grade3">{(Object.keys(GRUPOS) as (keyof typeof GRUPOS)[]).map((g) => <div key={g} className="s-quadro"><h3>{GRUPOS[g].nome}</h3><p>{GRUPOS[g].nota}.</p><div className="tags">{SERVICOS.filter((s) => s.grupo === g).map((s) => <span key={s.id}>{s.nome.replace(", avisos", "")}</span>)}</div></div>)}
          <div className="s-quadro"><h3>Para quem programa</h3><p>Leia os seus dados e receba cada evento no seu próprio sistema.</p><div className="tags"><span>Chave de API</span><span>Webhooks assinados</span><span>n8n</span><span>Zapier</span><span>Make</span></div></div></div>
        <p className="mt-10 text-center">No Telegram, a pessoa precisa escrever primeiro para o seu bot. No Instagram, a resposta vale até 24 horas depois da última mensagem dela, e só com texto.</p></div></section>
      <section id="seguranca" className="s-secao"><div className="s-caixa"><div className="s-centro"><h2>Segurança e dados</h2><p>O que protege as suas conversas, dito de forma simples.</p></div><div className="s-grade3">{SEGURANCA.map(([t, x]) => <div key={t} className="s-quadro"><h3>{t}</h3><p>{x}</p></div>)}</div>
        <div className="mt-16 flex flex-wrap justify-center gap-6"><Link href="/contato" className="s-btn"><span>Pedir uma conta</span></Link><Link href="/precos" className="s-btn contorno"><span>Ver os preços</span></Link></div></div></section>
    </Casca>
  )
}
