<div align="center">

<img src="public/icon-512.png" alt="ZapFunnel" width="112" />

# ZapFunnel

**Conversas, contatos, funil, campanhas, automações e relatórios do WhatsApp numa tela só, com Telegram e Instagram na mesma caixa de entrada.**

O número entra por QR Code ou por código, como no WhatsApp Web. As mensagens passam por uma **Evolution API** numa VPS própria,
o painel e a API rodam na Vercel e os dados ficam no Supabase. Um relógio na VPS chama o sistema a cada minuto.

[Painel](https://zapfunnel.sysresearch.com.br/dashboard) · [Site](https://zapfunnel.sysresearch.com.br) · [Complemento da Evolution](servidor/evolution/README.md) · [Relatório de segurança](SECURITY-REPORT.md) · [Plano de preços](plano-preco.md)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-635BFF?style=flat-square&logo=stripe&logoColor=white)
![Evolution API](https://img.shields.io/badge/Evolution_API_2.3.7-0FA968?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=flat-square&logo=pwa&logoColor=white)

</div>

> **Vai continuar o projeto (pessoa ou agente de IA)?** Leia [Arquitetura](#arquitetura), [Banco de dados](#banco-de-dados) e
> [Testes](#testes-e-checklist-de-entrega) antes da primeira mudança. Os testes usam um servidor falso: nunca teste na conta
> de verdade, porque isso manda mensagem a clientes.

---

## Sumário

1. [Em números](#em-números)
2. [Como funciona em 30 segundos](#como-funciona-em-30-segundos)
3. [Canais e integrações](#canais-e-integrações)
4. [Funcionalidades](#funcionalidades)
5. [Arquitetura](#arquitetura)
6. [Uma mensagem de ponta a ponta](#uma-mensagem-de-ponta-a-ponta)
7. [Stack](#stack)
8. [Estrutura do repositório](#estrutura-do-repositório)
9. [Banco de dados](#banco-de-dados)
10. [API](#api)
11. [Planos e permissões](#planos-e-permissões)
12. [Segurança](#segurança)
13. [Configuração e segredos](#configuração-e-segredos)
14. [Rodar localmente](#rodar-localmente)
15. [Publicar](#publicar)
16. [Aplicativo](#aplicativo)
17. [Testes e checklist de entrega](#testes-e-checklist-de-entrega)
18. [Problemas comuns](#problemas-comuns)
19. [Perguntas frequentes](#perguntas-frequentes)
20. [Limites conhecidos](#limites-conhecidos)
21. [Marca](#marca)
22. [Licença](#licença)

---

## Em números

Contados no código em 23/12/2026.

| Item | Quantidade |
|---|---|
| Telas | 35, sendo 10 da administração |
| Rotas da API | 62, com 119 operações |
| Passos das automações | 41: 9 gatilhos, 4 de WhatsApp, 8 de contatos e funil, 9 de lógica, 8 de dados e 3 de integração, mais a anotação |
| Integrações | 18: 2 canais de atendimento, 5 de aviso, 8 de tarefas, 2 de vendas e 1 planilha |
| Conferências automáticas pela API | 351 (212 do motor e 139 dos canais) |
| Fotos de tela por rodada | 68 por tema, em 1440 e 375 px |
| Código | cerca de 14 mil linhas |

---

## Como funciona em 30 segundos

1. Em **Conectar WhatsApp**, a pessoa lê o QR Code ou digita um código de oito letras no celular.
2. O sistema traz contatos, conversas, grupos e fotos do aparelho, em fatias curtas.
3. Mensagem nova chega por aviso da Evolution e aparece em **Conversas**. Fluxos e automações reagem a ela.
4. O que é enviado por aqui sai do mesmo número e aparece também no celular, com as marcas de enviada, entregue e lida.
5. O relógio da VPS cuida do que tem hora: mensagens agendadas, campanhas, esperas e fotos que faltam.

O celular pode ficar desligado por alguns dias, mas o WhatsApp desconecta aparelhos que passam cerca de 14 dias sem ele.

---

## Canais e integrações

| Tipo | Serviços | O que faz |
|---|---|---|
| **Canais** | WhatsApp, Telegram, Instagram Direct | As mensagens entram na mesma tela e a resposta sai pelo canal de origem |
| **Avisos** | Telegram, Slack, Discord, Microsoft Teams, Google Chat | Um recado para a equipe a cada evento escolhido |
| **Tarefas e Kanban** | Trello, ClickUp, Asana, Notion, monday.com, Jira, Linear, Todoist | Cria um cartão a cada evento, ou pelo botão **Criar tarefa** da ficha |
| **Vendas** | HubSpot, Pipedrive | O lead vira contato no outro sistema |
| **Planilha** | Google Planilhas | Uma linha por evento |
| **Programação** | Chave de API, webhooks assinados, Zapier, n8n, Make | Ler dados e receber cada evento |

Cada serviço pede a chave do próprio usuário, que é conferida na hora e guardada cifrada. A tela mostra o passo a passo de onde achar.

---

## Funcionalidades

### Conversas (`/inbox`)

| Recurso | O que faz |
|---|---|
| Mensagens | Texto, foto, vídeo, áudio gravado na tela, documento, figurinha, enquete, citação, reação, encaminhar |
| Editar e apagar | Vale também no celular de quem recebeu. O WhatsApp só deixa editar até 15 minutos depois |
| Recibos | Uma marca: enviada. Duas: entregue. Duas azuis: lida |
| Ficha do contato | Foto, recado, dados da empresa, tempo de resposta, mídias, etiquetas, anotação, funil, tarefa, bloquear |
| Grupos | Participantes, assunto, descrição, link de convite |
| Listas | Não lidas, favoritas, grupos, bloqueados, arquivadas, fixadas e silenciadas |
| IA | Sugere uma resposta a partir da conversa. Nada é enviado sem a pessoa mandar |

### Vendas

| Recurso | O que faz |
|---|---|
| Funil (`/funil`) | Quadro com arrastar e soltar, valor por etapa, histórico do lead |
| Contatos (`/contatos`) | Cartões com foto ou lista, filtros, etiquetas em lote, bloqueados, baixar planilha |
| Campanhas (`/broadcast`) | Uma mensagem para uma etiqueta, enviada aos poucos, na hora ou agendada |
| Relatórios (`/relatorios`) | Visão geral, atendimento, vendas, contatos e campanhas. Período livre, comparação com o anterior, meta do mês, planilha e PDF |

### Automação

| Recurso | O que faz |
|---|---|
| Automações (`/automacoes`) | Desenho de passos ligados: condições, caminhos, lotes, espera, código isolado, HTTP e IA. Testar não envia nada |
| Fluxos (`/flows`) | Conversa guiada por perguntas, com respostas prontas e IA |

### Conta

| Recurso | O que faz |
|---|---|
| Conectar (`/conectar`) | QR Code ou código, foto e recado do número, privacidade, comportamento e link de conversa |
| Plano e uso (`/gerenciar-plano`) | Quanto já usou, comparação dos planos, faturas |
| Perfil e configurações | Dados pessoais, senha, sair dos outros aparelhos, baixar os próprios dados |
| Aparência e avisos | Tema claro, escuro ou do aparelho; som e número de conversas no ícone da aba |

### Site público

| Página | O que tem |
|---|---|
| Início (`/`) | Recursos, telas em abas, exemplos de uso, preços e dúvidas |
| Recursos, Preços, Primeiros passos, Contato | Cada área com foto, comparação dos planos, guia de começo e formulário |

O desenho segue o modelo Gosaas, com a fonte Outfit, e fica todo dentro de `.site`, sem afetar o painel. Os preços vêm da mesma
tabela que o painel cobra. Os formulários abrem uma conversa no chat da equipe. As fotos são do próprio sistema com uma loja
inventada: para refazer, `bash testes/liga.sh`, `node testes/vitrine.mjs PASTA` e converter para WebP em `public/site/`.
O site é sempre claro; o tema escolhido vale no painel.

### Administração (`/admin`)

Receita, usuários, financeiro, produtos, promoções, visitas e serviços, registros, SEO, marca, chaves e cópia de segurança.
Só abre depois do código do Telegram.

---

## Arquitetura

```
 Navegador ou aplicativo (PWA)
        │ HTTPS (Bearer = token do Supabase Auth)
        ▼
 ┌──────────────────────────────┐   HTTPS   ┌────────────────────────────┐
 │ Vercel: Next.js 16           │◄─────────►│ Supabase                   │
 │ site, painel e API           │           │ Postgres com RLS e Auth    │
 └──┬──────────────▲─────────▲──┘           └────────────────────────────┘
    │ envia        │ avisa   │ POST /api/cron a cada minuto
    ▼              │         │
 ┌─────────────────┴─────────┴──┐
 │ VPS                          │        Telegram, Instagram, Stripe e as
 │ Evolution API ◄─► WhatsApp   │        outras integrações falam direto
 │ relógio · Chatwoot (site)    │        com a API na Vercel
 └──────────────────────────────┘
```

**Princípios**

- **O navegador não fala com o banco.** Tudo passa pela API, que confere o token e filtra pelo dono dos dados.
- **Um motor só.** `lib/motor.ts` recebe mensagem, mudança de etapa e relógio, e dispara fluxos, automações, campanhas e avisos.
- **Sem colunas novas.** O que o banco não prevê vai em `profiles.settings`, em `wa_connections.session` ou no fim de `messages.body`.
- **O menu é um só.** `components/shell/moldura.tsx` fica no layout: trocar de rota não remonta o menu. `shell.tsx` cuida do resto da tela.
- **Grupos ficam fora do funil e dos robôs.** Só o gatilho "Mensagem em grupo" reage a eles.

---

## Uma mensagem de ponta a ponta

| Etapa | Onde | Erro típico e o que significa |
|---|---|---|
| 1. Tela | `POST /api/whatsapp/send` | "Conecte o WhatsApp" = nenhum número ligado |
| 2. Escolha do canal | `lib/motor.ts` olha o contato (`canalDe`) | Telegram e Instagram exigem que a pessoa escreva primeiro |
| 3. Envio | `lib/evolution.ts` ou `lib/canais.ts` | Mensagem marcada como falha = o servidor recusou |
| 4. Recibo | `POST /api/whatsapp/webhook` | Parou em uma marca = o celular do outro está desligado ou sem internet |
| 5. Resposta | `lib/receber.ts` grava e chama o motor | Não disparou nada = automação desligada ou conversa de grupo |

---

## Stack

| Camada | Tecnologia |
|---|---|
| Tela e API | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Base UI, motion, lucide |
| Desenho das automações | React Flow (`@xyflow/react`) |
| Código do usuário | QuickJS, sem rede, arquivos nem processo |
| Banco e entrada | Supabase: Postgres, Auth com senha e Google |
| WhatsApp | Evolution API 2.3.7 |
| Cobrança | Stripe |
| IA | NVIDIA, só no servidor |
| Proteção | Cloudflare Turnstile, código por Telegram na administração |
| Hospedagem | Vercel e VPS |

---

## Estrutura do repositório

```
crm-whats-pro/
├── app/                  telas e rotas da API (app/api)
├── components/
│   ├── shell/            menu, barra de cima, busca, avisos, tema, instalar
│   ├── crm/              conversas, ficha, contatos, funil, conectar, integrações
│   ├── automacao/        editor das automações
│   ├── relatorios/       abas e gráficos dos relatórios
│   ├── site/             site público: moldura, seções e site.css
│   └── ui/               cartões, gráficos e números (bento.tsx)
├── lib/
│   ├── motor.ts          envio, fluxos, automações, campanhas, relógio
│   ├── receber.ts        grava o que chega, de qualquer canal
│   ├── evolution.ts      conversa com a Evolution API
│   ├── wa-sync.ts        traz contatos, conversas e fotos do aparelho
│   ├── wa-contatos.ts    quem é quem: telefone, código @lid, grupo, canal
│   ├── aparelho.ts       recibos, arquivadas, bloqueados, fotos e perfil
│   ├── canais.ts         Telegram e Instagram
│   ├── automacao/        passos, execução, expressões e cofre
│   ├── integracoes/      catálogo, chamadas e disparo dos avisos
│   ├── site.ts           textos do site
│   └── planos.ts         o que cada plano entrega
├── public/site/          fotos das telas usadas no site
├── servidor/evolution/   complemento opcional da Evolution API
├── testes/               servidor falso e conferências
└── supabase-*.sql        tabelas, módulos do CRM e proteção
```

---

## Banco de dados

`supabase-schema.sql`, `supabase-crm-modules.sql` e `supabase-protecao.sql`, nesta ordem. Tabelas que o painel mais usa:

| Grupo | Tabelas |
|---|---|
| Conta | `profiles` (preferências e chaves cifradas em `settings`), `app_subscriptions`, `app_plans` |
| WhatsApp | `wa_connections` (número, estado e andamento da sincronização em `session`) |
| Atendimento | `contacts`, `conversations`, `messages` |
| Vendas | `leads`, `broadcasts`, `broadcast_recipients` |
| Automação | `automations`, `automation_logs`, `flows`, `flow_runs` |
| Registro | `audit_logs` |

**Atenção ao texto das mensagens.** Reação, citação, quem falou no grupo, estrela e duração ficam no fim de `messages.body`, depois
de um separador invisível. Ler sempre com `separar` e gravar com `juntar` (`lib/wa-contatos.ts`).

Contato sem telefone é normal: o WhatsApp identifica muita gente por um código `@lid`. A tela mostra "número oculto".

---

## API

Prefixo `/api`, JSON, `Authorization: Bearer <token do Supabase>`. Erros vêm em `{"error": "mensagem"}`.

| Grupo | Rotas |
|---|---|
| Conversas | `/conversations`, `/whatsapp/send`, `/whatsapp/message`, `/whatsapp/novo`, `/whatsapp/encaminhar`, `/whatsapp/midia`, `/whatsapp/typing`, `/whatsapp/status` |
| Servidor da Evolution (admin) | `/admin/evolution`: instâncias, trazer do Manager, religar avisos, reiniciar e devolver |
| Aparelho | `/whatsapp/connection`, `/whatsapp/qr-status`, `/whatsapp/aparelho`, `/whatsapp/sync-history`, `/whatsapp/fotos` |
| Contatos e grupos | `/contacts`, `/whatsapp/contato`, `/whatsapp/grupo` |
| Vendas | `/leads`, `/broadcast`, `/dashboard`, `/relatorios` |
| Automação | `/automations`, `/flows`, `/ia/sugestao` |
| Conta | `/profile`, `/subscription`, `/uso`, `/conta/dados`, `/checkout`, `/portal` |
| Integrações | `/integracoes`, `/integrations/keys`, `/integrations/webhooks` |
| Administração | `/admin/*`, com código do Telegram |
| Entradas de fora | `/webhook` (Stripe), `/whatsapp/webhook`, `/canal/<canal>/<código>`, `/gatilho/<código>`, `/cron` |

### Para outros sistemas

Crie uma chave em **Integrações** e mande no cabeçalho `x-api-key`. Limite de 120 chamadas por minuto.

```bash
curl https://zapfunnel.sysresearch.com.br/api/v1/crm/leads -H "x-api-key: SUA_CHAVE"
# também: /api/v1/crm/contacts e /api/v1/crm/conversations
```

Os webhooks de saída levam `X-ZapFunnel-Signature`, uma assinatura HMAC SHA-256 do corpo feita com o segredo do endereço.

---

## Planos e permissões

| | Inicial | Starter | Pro | Enterprise |
|---|---|---|---|---|
| Números de WhatsApp | 1 | 1 | 5 | sem limite |
| Contatos | 50 | 100 | sem limite | sem limite |
| Campanhas, automações, fluxos, IA e relatórios | não | não | sim | sim |
| Chaves de API | 1 | 2 | 5 | sem limite |
| Webhooks | 1 | 3 | 10 | sem limite |

O servidor aplica os limites; a tela só mostra. Os valores vêm da tabela `app_plans` e de `lib/planos.ts`.

O cadastro é fechado. Contas novas nascem em **Administração, Usuários**; conta criada pelo Google sem convite é desfeita.
Cada pessoa vê só os próprios dados. Administrador é quem está em `ADMIN_EMAILS`.

---

## Segurança

| Camada | Controle |
|---|---|
| Entrada | Turnstile, limite de tentativas, cadastro fechado |
| Administração | Código por Telegram, conferido no servidor e válido por 12 horas em um cookie que o navegador não lê (`lib/prova.ts`) |
| Dados | Toda consulta filtra pelo dono; proteção do banco em `supabase-protecao.sql` |
| Chaves de terceiros | Cifradas no servidor (`lib/automacao/cofre.ts`) e nunca devolvidas à tela |
| Endereços digitados | Só HTTPS e nunca a rede interna (`lib/rede.ts`) |
| Código das automações | Motor isolado, com limite de tempo |
| Avisos de fora | Assinatura da Stripe, código assinado no WhatsApp e nos canais, segredo no relógio |
| Navegador | CSP, HSTS, `nosniff`, `X-Frame-Options`, política de permissões |
| Aplicativo | O `sw.js` não guarda conversas no aparelho |

Segredo vazado: troque na hora no serviço de origem e na Vercel.

---

## Configuração e segredos

O `.env` nunca entra no repositório. Em produção, as variáveis ficam no projeto da Vercel.

| Variável | Para quê |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | projeto e chave pública |
| `SUPABASE_SERVICE_ROLE_KEY` | acesso do servidor ao banco |
| `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` | WhatsApp |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | cobrança (conta **LIVE**) |
| `NVIDIA_API_KEY` | respostas com IA |
| `CRON_SECRET` | o mesmo valor no relógio da VPS |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | proteção contra robôs |
| `CHATWOOT_URL`, `CHATWOOT_INBOX_IDENTIFIER` | chat do site |
| `ADMIN_EMAILS`, `NEXT_PUBLIC_ADMIN_EMAILS`, `NEXT_PUBLIC_ADMIN_EMAIL` | quem é administrador |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_NAME` | endereço e nome |

`ZF_TESTE_DESVIO` manda as integrações para o servidor falso. Só existe nos testes, nunca em produção.

---

## Rodar localmente

O jeito seguro é com o servidor falso, que não toca em nada de verdade. Requisitos: Node 22 ou mais novo e Google Chrome.

```bash
rsync -a --exclude node_modules --exclude .next --exclude '.env*' ./ ~/.cache/zf-build/
cd ~/.cache/zf-build && npm install
bash testes/monta.sh    # compila uma cópia em ~/.cache/zf-teste
bash testes/liga.sh     # abre em http://localhost:3199
```

Compile fora do HD externo: ele é exFAT e não aceita `node_modules`.

---

## Publicar

O envio ao GitHub **não** publica. A publicação é pela linha de comando, a partir de uma cópia limpa:

```bash
mkdir -p ~/.cache/zf-dep && git archive HEAD | tar x -C ~/.cache/zf-dep && cd ~/.cache/zf-dep && rm -rf testes servidor
vercel link --yes --project painel-do-usuario-expandido --scope sistemas-c993 && rm -f .env.local
vercel deploy --prod --skip-domain --yes      # sobe sem trocar o endereço oficial
vercel curl /login --deployment <endereço>    # confere
vercel promote <endereço> --yes               # põe no ar
```

Para voltar, use `vercel promote` com o endereço da versão anterior.

---

## Aplicativo

O ZapFunnel instala como aplicativo no computador e no celular, pelo botão **Instalar o aplicativo** no menu. No Chrome e no
Edge a janela de instalação abre na hora; no Safari a tela mostra o caminho. Precisa de internet para funcionar.

---

## Testes e checklist de entrega

| Comando | O que confere |
|---|---|
| `node testes/motor.mjs` | 212 conferências pela API: envio, recebimento, fluxos, automações, campanhas, permissões. Rode primeiro, ele cria os dados |
| `node testes/canais.mjs` | 139 conferências: recibos, edição, arquivadas, integrações, Telegram, Instagram, relatórios, plano. Rode depois do motor |
| `node testes/uso.mjs [partes]` | Usa as telas no navegador: `conversas,zap,auto,funil,barra,celular,admin,publico,novas` |
| `node testes/vitrine.mjs PASTA` | Cria a loja de exemplo e tira as fotos usadas no site |
| `node testes/telas.mjs "" 0 claro` | Fotografa todas as rotas em 1440 e 375, no tema `claro` ou `escuro` |

1. `npx tsc --noEmit` sem erro.
2. Os quatro comandos acima sem falha, e `erros do banco: []`.
3. `npm audit --omit=dev` sem vulnerabilidade.
4. Publicar sem trocar o endereço, conferir as telas em 200 e a API em 401 sem entrada, e só então promover.
5. Conferir a conta real só por contagens, sem abrir conversa: abrir marca como lida.

---

## Problemas comuns

| Sintoma | Causa e solução |
|---|---|
| Número aparece desconectado | O celular ficou muito tempo sem internet ou removeu o aparelho. **Reconectar** em Conectar WhatsApp |
| Grupo ou conversa antiga não aparece | **Trazer conversas** em Conectar WhatsApp. Só vem conversa que tem mensagem no servidor; grupo sem nenhuma aparece quando alguém escrever |
| Instância criada no Manager não aparece nas conversas | Em **Servidor do WhatsApp** (`/admin/evolution`), use Trazer. A Evolution avisa um endereço por vez: o sistema que recebia antes para de receber |
| Arquivadas do celular não aparecem | Falta o [complemento da Evolution](servidor/evolution/README.md). Arquivar por aqui funciona nos dois lados |
| Mensagem antiga com uma marca só | Veio do aparelho sem recibo; o mesmo complemento resolve |
| Nunca fica azul | A pessoa desligou a confirmação de leitura |
| Automação ligada não envia | Fluxos e automações antigos só enviam depois de desligar e ligar de novo |
| Vídeo antigo não abre | O WhatsApp não entrega arquivos de antes da conexão |
| Entrada na administração volta para o começo | O serviço do código por Telegram está fora do ar |

---

## Perguntas frequentes

**Corro risco de perder o número?**
O WhatsApp pode bloquear quem manda mensagem em massa para quem não pediu. Use campanhas só com clientes que aceitaram receber.

**É a API oficial do WhatsApp?**
Não. É a ligação de aparelho, a mesma do WhatsApp Web, feita pela Evolution API.

**A IA responde sozinha?**
Só em fluxo ou automação que você montou e ligou. Em Conversas ela sugere e você decide.

**Posso usar mais de um número?**
Sim, conforme o plano. As conversas de todos ficam na mesma tela.

---

## Limites conhecidos

- Não faz ligações nem mostra canais, comunidades, status dos outros ou votos de enquete.
- Recibo de leitura em grupo não é mostrado por pessoa.
- Telegram não informa leitura, e a pessoa precisa escrever primeiro para o bot.
- Instagram só aceita resposta até 24 horas depois da última mensagem da pessoa, e só texto.
- O som de aviso é próprio: o som do WhatsApp pertence à Meta.

---

## Marca

Balão de conversa com um Z que se estreita, como um funil. Verde `#0FA968` (no escuro, `#12B76F`), fundo `#0C0E14`, fonte Geist.
Arquivos em [`public/brand/`](public/brand/). O balão é próprio: não use o símbolo do WhatsApp, que é marca da Meta.

---

## Licença

Software proprietário. Todos os direitos reservados. Uso restrito ao titular do repositório e a quem ele autorizar.
