import { BarChart3, Boxes, CreditCard, Globe, ImageIcon, KanbanSquare, KeyRound, LayoutDashboard, Megaphone, MessageCircle, Plug, QrCode, ScrollText, Search, Server, Settings, Tag, UserRound, Users, Wallet, Workflow, Zap } from "lucide-react"
import type { FeatureKey } from "@/hooks/use-plan"

export type Item = { href: string; label: string; curto?: string; icon: typeof LayoutDashboard; feature?: FeatureKey; palavras?: string; sub?: { href: string; label: string }[] }
export type Grupo = { nome: string; itens: Item[] }

export const PAINEL: Grupo[] = [
  { nome: "Atendimento", itens: [
    { href: "/dashboard", label: "Visão geral", curto: "Início", icon: LayoutDashboard, palavras: "dashboard painel" },
    { href: "/inbox", label: "Conversas", icon: MessageCircle, palavras: "inbox mensagens chat arquivadas", sub: [{ href: "/inbox?filtro=novas", label: "Não lidas" }, { href: "/inbox?filtro=favoritas", label: "Favoritas" }, { href: "/inbox?filtro=arquivadas", label: "Arquivadas" }] },
    { href: "/funil", label: "Funil de vendas", curto: "Funil", icon: KanbanSquare, palavras: "kanban leads" },
    { href: "/contatos", label: "Contatos", icon: Users, palavras: "clientes etiquetas bloqueados" },
  ] },
  { nome: "Crescimento", itens: [
    { href: "/broadcast", label: "Campanhas", icon: Megaphone, feature: "automations", palavras: "disparo envio massa" },
    { href: "/flows", label: "Fluxos", icon: Workflow, feature: "automations", palavras: "robô chatbot" },
    { href: "/automacoes", label: "Automações", icon: Zap, feature: "automations", palavras: "regras n8n" },
    { href: "/relatorios", label: "Relatórios", icon: BarChart3, feature: "realTimeMetrics", palavras: "métricas números csv", sub: [{ href: "/relatorios?aba=atendimento", label: "Atendimento" }, { href: "/relatorios?aba=vendas", label: "Vendas" }, { href: "/relatorios?aba=contatos", label: "Contatos" }, { href: "/relatorios?aba=campanhas", label: "Campanhas" }] },
  ] },
  { nome: "Conta", itens: [
    { href: "/conectar", label: "Conectar WhatsApp", icon: QrCode, palavras: "qr code número aparelho privacidade" },
    { href: "/integracoes", label: "Integrações", icon: Plug, palavras: "api webhook chave zapier n8n make telegram instagram trello slack" },
    { href: "/gerenciar-plano", label: "Plano e uso", icon: CreditCard, palavras: "assinatura pagamento limite" },
    { href: "/perfil", label: "Perfil", icon: UserRound, palavras: "foto nome" },
    { href: "/configuracoes", label: "Configurações", icon: Settings, palavras: "senha avisos empresa tema som" },
  ] },
]
export const ADMIN: Grupo[] = [
  { nome: "Gestão", itens: [
    { href: "/admin", label: "Visão geral", curto: "Início", icon: LayoutDashboard, palavras: "receita mrr" },
    { href: "/admin/usuarios", label: "Usuários", icon: Users, palavras: "contas clientes bloquear" },
    { href: "/admin/financeiro", label: "Financeiro", icon: Wallet, palavras: "receitas despesas lucro" },
    { href: "/admin/produtos", label: "Produtos", icon: Boxes, palavras: "saas" },
    { href: "/admin/promocoes", label: "Promoções", icon: Tag, palavras: "cupom desconto" },
  ] },
  { nome: "Sistema", itens: [
    { href: "/admin/monitoramento", label: "Visitas e serviços", icon: Globe, palavras: "no ar status visitantes" },
    { href: "/admin/evolution", label: "Servidor do WhatsApp", curto: "Servidor", icon: Server, palavras: "evolution instância manager vps" },
    { href: "/admin/logs", label: "Registros", icon: ScrollText, palavras: "auditoria logs" },
    { href: "/admin/seo", label: "SEO", icon: Search, palavras: "google título descrição" },
    { href: "/admin/marca", label: "Marca", icon: ImageIcon, palavras: "logo" },
    { href: "/admin/sistema", label: "API e backup", icon: KeyRound, palavras: "chaves cópia" },
  ] },
]
/** Vai para o pé da barra, junto da conta. */
export const NO_PE = "/configuracoes"
export const ativo = (href: string, caminho: string) => (["/admin", "/dashboard"].includes(href) ? caminho === href : caminho === href || caminho.startsWith(`${href}/`))
