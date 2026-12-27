// O que cada plano entrega de verdade. Uma lista só, usada no site e em "Gerenciar plano".
export const TEXTO_DOS_PLANOS: Record<string, { info: string; itens: string[] }> = {
  inicial: { info: "Para conhecer com um número só.", itens: ["1 número de WhatsApp", "Até 50 contatos", "Funil de vendas visual", "Conversas em um lugar"] },
  starter: { info: "Para quem atende sozinho.", itens: ["1 número de WhatsApp", "Até 100 contatos", "Funil de vendas visual", "2 chaves de API e 3 webhooks"] },
  pro: { info: "Para quem quer automatizar o atendimento.", itens: ["5 números de WhatsApp", "Contatos sem limite", "Campanhas e automações", "Fluxos e respostas com IA", "Relatórios"] },
  enterprise: { info: "Para quem liga outros sistemas.", itens: ["Tudo do plano Pro", "Números sem limite", "Chaves de API sem limite", "Webhooks sem limite"] },
}

/** Chaves de API e webhooks por plano; -1 é sem limite. O servidor aplica daqui. */
export const PLAN_LIMITS: Record<string, { apiKeys: number; webhooks: number }> = {
  inicial: { apiKeys: 1, webhooks: 1 }, starter: { apiKeys: 2, webhooks: 3 }, pro: { apiKeys: 5, webhooks: 10 }, enterprise: { apiKeys: -1, webhooks: -1 },
}
type L = Record<string, any>
const teto = (v: number) => (v === -1 ? "sem limite" : v)
/** Comparação dos planos. Cada linha lê o mesmo limite que o servidor cobra, ou é igual em todos. */
export const COMPARACAO: { grupo: string; linhas: { nome: string; de: (l: L, slug: string) => string | number | boolean; href: string }[] }[] = [
  { grupo: "Atendimento", linhas: [
    { nome: "Números de WhatsApp", de: (l) => teto(l.wa_numbers ?? 1), href: "/conectar" }, { nome: "Contatos", de: (l) => teto(l.contacts ?? 50), href: "/contatos" },
    { nome: "Conversas, grupos, fotos, áudios e enquetes", de: () => true, href: "/inbox" }, { nome: "Telegram e Instagram na mesma tela", de: () => true, href: "/integracoes" }, { nome: "Funil de vendas", de: () => true, href: "/funil" },
  ] },
  { grupo: "Automação", linhas: [
    { nome: "Campanhas", de: (l) => !!l.campaigns, href: "/broadcast" }, { nome: "Automações e fluxos", de: (l) => !!l.automations, href: "/automacoes" }, { nome: "Respostas com IA", de: (l) => !!l.ai_replies, href: "/inbox" }, { nome: "Relatórios", de: (l) => !!l.real_time_metrics, href: "/relatorios" },
  ] },
  { grupo: "Integrações", linhas: [
    { nome: "Trello, Notion, Slack e outras", de: () => true, href: "/integracoes" }, { nome: "Chaves de API", de: (_l, s) => teto((PLAN_LIMITS[s] || PLAN_LIMITS.inicial).apiKeys), href: "/integracoes" }, { nome: "Webhooks", de: (_l, s) => teto((PLAN_LIMITS[s] || PLAN_LIMITS.inicial).webhooks), href: "/integracoes" },
  ] },
]
