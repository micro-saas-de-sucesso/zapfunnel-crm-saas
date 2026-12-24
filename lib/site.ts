// Textos do site. Só entra aqui o que o sistema faz hoje; nada de cliente, número ou depoimento inventado.
export const MENU = [
  { nome: "Recursos", href: "/recursos", itens: [["Conversas", "/recursos#conversas"], ["Funil de vendas", "/recursos#funil"], ["Contatos", "/recursos#contatos"], ["Campanhas", "/recursos#campanhas"], ["Automações e IA", "/recursos#automacoes"], ["Relatórios", "/recursos#relatorios"], ["Integrações", "/recursos#integracoes"], ["Segurança e dados", "/recursos#seguranca"]] },
  { nome: "Preços", href: "/precos" }, { nome: "Primeiros passos", href: "/primeiros-passos" }, { nome: "Dúvidas", href: "/#duvidas" }, { nome: "Contato", href: "/contato" },
] as { nome: string; href: string; itens?: [string, string][] }[]

export type Icone = "conversa" | "funil" | "contatos" | "campanha" | "fluxo" | "automacao" | "relatorio" | "plug"
export const RECURSOS: { icone: Icone; nome: string; texto: string; href: string }[] = [
  { icone: "conversa", nome: "Conversas", texto: "WhatsApp, Telegram e Instagram na mesma caixa, com quem espera resposta no topo.", href: "/recursos#conversas" },
  { icone: "funil", nome: "Funil de vendas", texto: "Quem escreve vira um cartão. Arraste entre seis etapas e veja a soma de cada uma.", href: "/recursos#funil" },
  { icone: "relatorio", nome: "Relatórios", texto: "Tempo de resposta, vendas ganhas e horários de maior movimento, no período que quiser.", href: "/recursos#relatorios" },
  { icone: "contatos", nome: "Contatos", texto: "Etiquetas, anotações e o histórico de cada pessoa. A lista sai em planilha.", href: "/recursos#contatos" },
  { icone: "campanha", nome: "Campanhas", texto: "Uma mensagem para quem tem a etiqueta que você escolher, enviada aos poucos.", href: "/recursos#campanhas" },
  { icone: "automacao", nome: "Automações", texto: "Desenhe os passos numa tela: quando algo acontece, o sistema responde por você.", href: "/recursos#automacoes" },
  { icone: "fluxo", nome: "Fluxos de conversa", texto: "Perguntas e respostas prontas que guiam o cliente até alguém da equipe assumir.", href: "/recursos#automacoes" },
  { icone: "plug", nome: "Integrações", texto: "Trello, Notion, Slack, Google Planilhas, webhooks e chave de API.", href: "/recursos#integracoes" },
]

/** As telas de verdade, com uma loja de exemplo. */
export const TELAS = [
  { nome: "Visão geral", foto: "painel", alto: 1259, texto: "Quem espera resposta, o que entrou hoje e quanto foi vendido." },
  { nome: "Conversas", foto: "conversas", alto: 1259, texto: "A lista de um lado e a conversa do outro, com as marcas de entregue e lida." },
  { nome: "Funil", foto: "funil", alto: 1103, texto: "Cada venda na sua etapa, com o valor somado no alto da coluna." },
  { nome: "Contatos", foto: "contatos", alto: 1259, texto: "Clientes e leads com etiqueta, filtro e botão para chamar na hora." },
  { nome: "Relatórios", foto: "relatorios", alto: 1728, texto: "O período de agora comparado com o anterior, pronto para imprimir." },
]

export const USOS: { icone: "sofa" | "saude" | "escola" | "chave" | "prato" | "maleta"; quem: string; onde: string; texto: string; usa: string[] }[] = [
  { icone: "sofa", quem: "Loja sob medida", onde: "Móveis, vidros, esquadrias", texto: "O orçamento leva semanas. Cada pedido fica na etapa Proposta com o valor, e a retomada escreve para quem parou de responder.", usa: ["Funil", "Automações"] },
  { icone: "saude", quem: "Clínica", onde: "Consultas e retornos", texto: "A recepção divide o mesmo número sem perder o fio. Etiquetas separam primeira consulta de retorno, e a ficha guarda a anotação.", usa: ["Conversas", "Contatos"] },
  { icone: "escola", quem: "Escola e curso", onde: "Matrículas", texto: "O fluxo pergunta a idade e o turno, põe a etiqueta certa e chama a secretaria só quando a família quer falar com alguém.", usa: ["Fluxos", "Etiquetas"] },
  { icone: "chave", quem: "Imobiliária", onde: "Aluguel e venda", texto: "Quem veio do formulário do site entra pelo webhook, já com nome e telefone, e recebe a primeira mensagem na hora.", usa: ["Webhook", "Funil"] },
  { icone: "prato", quem: "Restaurante", onde: "Encomendas e eventos", texto: "Uma campanha avisa os clientes antigos sobre a ceia. Quem responde aparece em Conversas, junto dos pedidos do dia.", usa: ["Campanhas", "Conversas"] },
  { icone: "maleta", quem: "Prestador de serviço", onde: "Atende sozinho", texto: "No celular, o painel instalado mostra quem ainda espera resposta e quanto há em aberto no mês.", usa: ["Aplicativo", "Relatórios"] },
]

export const DUVIDAS: [string, string][] = [
  ["Preciso trocar de número?", "Não. Você conecta o número que já usa, lendo um QR Code ou digitando um código no celular, como no WhatsApp Web. O WhatsApp do celular continua funcionando."],
  ["É a API oficial do WhatsApp?", "Não. A ligação é a de aparelho conectado, a mesma do WhatsApp Web. Por isso o WhatsApp pode desconectar o número, ou bloquear quem manda mensagem em massa para quem não pediu."],
  ["Funciona com o computador desligado?", "Sim. Automações, fluxos, mensagens agendadas e campanhas rodam no servidor. O celular também pode ficar desligado por alguns dias."],
  ["A IA responde sozinha?", "Só se você montar isso em um fluxo ou em uma automação. Em Conversas ela sugere um texto e quem decide enviar é você."],
  ["Posso usar mais de um número?", "Sim. Os planos Inicial e Starter têm um número, o Pro tem cinco e o Enterprise não tem limite. As conversas de todos ficam na mesma tela."],
  ["Como faço para ter uma conta?", "Peça pelo formulário desta página ou pelo chat. As contas são criadas pela equipe, então não há cadastro automático."],
  ["Minhas conversas antigas aparecem?", "As conversas recentes, os grupos e os contatos do aparelho entram na primeira conexão. Vídeos muito antigos, que o WhatsApp já apagou do servidor dele, não voltam."],
  ["Posso cancelar quando quiser?", "Sim, pelo próprio painel, em Plano e uso. Até 7 dias depois do pagamento você pode pedir reembolso."],
]
export const DUVIDAS_PRECO: [string, string][] = [
  ["O plano Inicial é mesmo grátis?", "É. Ele tem um número, até 50 contatos, conversas e funil, sem cartão. Serve para conhecer o sistema antes de assinar."],
  ["Como funciona o plano anual?", "Você paga dez meses e usa doze. O valor é cobrado de uma vez, no cartão, pela Stripe."],
  ["Posso mudar de plano depois?", "Sim, a qualquer momento, em Plano e uso. Cartão, notas e cancelamento ficam no mesmo lugar."],
  ["O que acontece se eu passar do limite de contatos?", "Os contatos que já existem continuam lá. Para acrescentar novos, é preciso liberar espaço ou subir de plano."],
]

export const PASSOS = [
  { nome: "Receba a sua conta", foto: "", texto: "Peça pelo formulário ou pelo chat. A equipe cria o acesso e você entra com e-mail e senha, ou com o Google.", itens: ["Troque a senha no primeiro acesso, em Configurações", "Escreva o nome da empresa em Configurações"] },
  { nome: "Conecte o número", foto: "conectar", texto: "Em Conectar WhatsApp, abra o QR Code e leia com o celular. Se estiver no próprio celular, peça o código de oito letras.", itens: ["No celular: Configurações, Aparelhos conectados, Conectar um aparelho", "Os contatos, grupos e conversas recentes entram sozinhos"] },
  { nome: "Arrume o funil", foto: "funil", texto: "Quem escreveu já está na coluna Novo. Arraste para a etapa certa e ponha o valor da venda.", itens: ["Toque no cartão para editar valor, etiqueta e anotação", "Dá para puxar um lead antigo direto da ficha do contato"] },
  { nome: "Ligue a primeira automação", foto: "automacao", texto: "Comece por um modelo pronto, como Boas-vindas ou Retomada com limite. Troque o texto, teste e ligue.", itens: ["O teste mostra cada passo e não envia nada", "A lista de execuções diz o que rodou e o que falhou"] },
  { nome: "Olhe os números na sexta", foto: "relatorios", texto: "Em Relatórios, veja o tempo até responder, os horários de movimento e o que foi vendido na semana.", itens: ["Defina a meta do mês e acompanhe na mesma tela", "Exporte em planilha ou PDF para a equipe"] },
]
