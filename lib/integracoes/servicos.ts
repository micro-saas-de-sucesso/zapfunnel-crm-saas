// Conversa com cada ferramenta: conferir a chave, listar os destinos e mandar o evento.
import { pedir } from "@/lib/rede"

export type Dados = Record<string, string>
export type Aviso = { evento: string; titulo: string; texto: string; nome: string; telefone: string; etapa: string; valor: string; link: string; quando: string }
type Destino = { id: string; nome: string }
type Acoes = { testar: (d: Dados) => Promise<string>; destinos?: (d: Dados) => Promise<Destino[]>; mandar: (d: Dados, destino: string, a: Aviso) => Promise<string | void> }

/** Chama a ferramenta e transforma a recusa em uma frase. Só os testes usam o desvio. */
export async function api(url: string, op: { metodo?: string; cab?: Dados; corpo?: unknown } = {}): Promise<any> {
  const desvio = process.env.ZF_TESTE_DESVIO, metodo = op.metodo || (op.corpo === undefined ? "GET" : "POST"), corpo = op.corpo === undefined ? undefined : JSON.stringify(op.corpo)
  let status = 0, d: any
  if (desvio) { const r = await fetch(`${desvio}/${url.replace("https://", "")}`, { method: metodo, headers: { "Content-Type": "application/json", ...op.cab }, body: corpo }); status = r.status; const t = await r.text(); try { d = JSON.parse(t) } catch { d = t } }
  else { const r = await pedir(url, { metodo, cabecalhos: op.cab || {}, corpo }); status = r.status; d = r.corpo }
  if ([401, 403].includes(status)) throw new Error("A chave foi recusada. Confira se copiou inteira e se ela tem permissão.")
  if (status === 429) throw new Error("A ferramenta pediu para esperar: muitos pedidos seguidos.")
  const falha = d?.errors?.[0]?.message || d?.error?.message || d?.message || d?.err || d?.description || ""
  if (status >= 400 || d?.ok === false || d?.errors?.length) throw new Error(String(typeof falha === "string" && falha ? falha : `A ferramenta respondeu com erro ${status}.`).slice(0, 180))
  return d
}
const so = (url: string, ok: RegExp, nome: string) => { let h = ""; try { const u = new URL(url); h = u.protocol === "https:" ? u.hostname + u.pathname : "" } catch { /* endereço inválido */ } if (!ok.test(h)) throw new Error(`Este endereço não parece ser do ${nome}.`); return url }
const linhas = (a: Aviso) => [a.texto, a.telefone && `Telefone: ${a.telefone}`, a.etapa && `Etapa: ${a.etapa}`, a.valor && `Valor: ${a.valor}`, a.link].filter(Boolean).join("\n")
const recado = (a: Aviso) => `${a.titulo}\n${linhas(a)}`
const porEndereco = (nome: string, ok: RegExp, corpo: (a: Aviso) => unknown): Acoes => ({ testar: async (d) => { so(d.url, ok, nome); return nome }, mandar: async (d, _x, a) => { await api(so(d.url, ok, nome), { corpo: corpo(a) }) } })
const bearer = (d: Dados) => ({ Authorization: `Bearer ${d.token}` })
const tg = (d: Dados, m: string) => { if (!/^\d{5,15}:[\w-]{20,60}$/.test(d.token)) throw new Error("O token do bot tem outro formato: números, dois-pontos e letras."); return `https://api.telegram.org/bot${d.token}/${m}` }
const trello = (d: Dados) => ({ Authorization: `OAuth oauth_consumer_key="${d.chave}", oauth_token="${d.token}"` })
const notion = (d: Dados) => ({ ...bearer(d), "Notion-Version": "2022-06-28" })
const jira = (d: Dados) => { const h = d.site.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase(); if (!/^[a-z0-9-]+\.atlassian\.net$/.test(h)) throw new Error("O endereço do Jira termina em .atlassian.net."); return { base: `https://${h}/rest/api/3`, cab: { Authorization: `Basic ${Buffer.from(`${d.email}:${d.token}`).toString("base64")}`, Accept: "application/json" } } }
const gql = async (url: string, token: string, query: string, variables: unknown = {}) => (await api(url, { cab: { Authorization: token }, corpo: { query, variables } })).data

export const ACOES: Record<string, Acoes> = {
  telegram_avisos: {
    testar: async (d) => `@${(await api(tg(d, "getMe"))).result.username}`,
    destinos: async (d) => {
      const l = (await api(tg(d, "getUpdates"))).result || [], m = new Map<string, Destino>()
      for (const u of l) { const c = (u.message || u.my_chat_member || u.channel_post)?.chat; if (c) m.set(String(c.id), { id: String(c.id), nome: c.title || [c.first_name, c.last_name].filter(Boolean).join(" ") || c.username || String(c.id) }) }
      return [...m.values()]
    },
    mandar: async (d, destino, a) => { await api(tg(d, "sendMessage"), { corpo: { chat_id: destino, text: recado(a).slice(0, 4000), link_preview_options: { is_disabled: true } } }) },
  },
  slack: porEndereco("Slack", /^hooks\.slack\.com\/(services|workflows|triggers)\//, (a) => ({ text: `*${a.titulo.replace(/[*<>]/g, "")}*\n${linhas(a).replace(/&/g, "&amp;").replace(/</g, "&lt;")}` })),
  discord: porEndereco("Discord", /^(\w+\.)?discord(app)?\.com\/api\/webhooks\//, (a) => ({ content: `**${a.titulo.replace(/[*`]/g, "")}**\n${linhas(a)}`.slice(0, 1900), allowed_mentions: { parse: [] } })),
  teams: porEndereco("Teams", /^[\w.-]+\.(webhook\.office\.com|logic\.azure\.com|api\.powerplatform\.com)(\/|$)/, (a) => ({ type: "message", attachments: [{ contentType: "application/vnd.microsoft.card.adaptive", content: { $schema: "http://adaptivecards.io/schemas/adaptive-card.json", type: "AdaptiveCard", version: "1.4", body: [{ type: "TextBlock", text: a.titulo, weight: "Bolder", size: "Medium", wrap: true }, { type: "TextBlock", text: linhas(a), wrap: true }] } }] })),
  googlechat: porEndereco("Google Chat", /^chat\.googleapis\.com\/v1\/spaces\//, (a) => ({ text: `*${a.titulo}*\n${linhas(a)}` })),
  sheets: porEndereco("Google Apps Script", /^script\.google\.com\/macros\//, (a) => ({ quando: a.quando, evento: a.titulo, nome: a.nome, telefone: a.telefone, etapa: a.etapa, valor: a.valor, texto: a.texto, link: a.link })),
  trello: {
    testar: async (d) => (await api("https://api.trello.com/1/members/me?fields=fullName,username", { cab: trello(d) })).fullName,
    destinos: async (d) => (await api("https://api.trello.com/1/members/me/boards?filter=open&fields=name&lists=open", { cab: trello(d) })).flatMap((b: any) => (b.lists || []).map((l: any) => ({ id: l.id, nome: `${b.name}, ${l.name}` }))),
    mandar: async (d, idList, a) => (await api("https://api.trello.com/1/cards", { cab: trello(d), corpo: { idList, name: a.titulo, desc: linhas(a), pos: "top" } })).shortUrl,
  },
  clickup: {
    testar: async (d) => (await api("https://api.clickup.com/api/v2/user", { cab: { Authorization: d.token } })).user.username,
    destinos: async (d) => {
      const cab = { Authorization: d.token }, b = "https://api.clickup.com/api/v2", saida: Destino[] = []
      for (const t of ((await api(`${b}/team`, { cab })).teams || []).slice(0, 4)) for (const s of ((await api(`${b}/team/${t.id}/space`, { cab })).spaces || []).slice(0, 12)) {
        const [soltas, pastas] = await Promise.all([api(`${b}/space/${s.id}/list`, { cab }), api(`${b}/space/${s.id}/folder`, { cab })])
        for (const l of soltas.lists || []) saida.push({ id: l.id, nome: `${s.name}, ${l.name}` })
        for (const p of pastas.folders || []) for (const l of p.lists || []) saida.push({ id: l.id, nome: `${s.name}, ${p.name}, ${l.name}` })
      }
      return saida
    },
    mandar: async (d, lista, a) => (await api(`https://api.clickup.com/api/v2/list/${encodeURIComponent(lista)}/task`, { cab: { Authorization: d.token }, corpo: { name: a.titulo, description: linhas(a) } })).url,
  },
  asana: {
    testar: async (d) => (await api("https://app.asana.com/api/1.0/users/me", { cab: bearer(d) })).data.name,
    destinos: async (d) => (await Promise.all(((await api("https://app.asana.com/api/1.0/users/me", { cab: bearer(d) })).data.workspaces || []).slice(0, 6).map(async (w: any) => (await api(`https://app.asana.com/api/1.0/projects?workspace=${w.gid}&archived=false&limit=100&opt_fields=name`, { cab: bearer(d) })).data.map((p: any) => ({ id: p.gid, nome: `${w.name}, ${p.name}` }))))).flat() as Destino[],
    mandar: async (d, projeto, a) => (await api("https://app.asana.com/api/1.0/tasks?opt_fields=permalink_url", { cab: bearer(d), corpo: { data: { name: a.titulo, notes: linhas(a), projects: [projeto] } } })).data.permalink_url,
  },
  notion: {
    testar: async (d) => (await api("https://api.notion.com/v1/users/me", { cab: notion(d) })).name || "Notion",
    destinos: async (d) => ((await api("https://api.notion.com/v1/search", { cab: notion(d), corpo: { filter: { property: "object", value: "database" }, page_size: 100 } })).results || []).map((b: any) => ({ id: b.id, nome: (b.title || []).map((t: any) => t.plain_text).join("") || "Sem nome" })),
    mandar: async (d, banco, a) => {
      const b = await api(`https://api.notion.com/v1/databases/${encodeURIComponent(banco)}`, { cab: notion(d) }), titulo = Object.entries(b.properties || {}).find(([, p]: any) => p.type === "title")?.[0] || "Name"
      return (await api("https://api.notion.com/v1/pages", { cab: notion(d), corpo: { parent: { database_id: banco }, properties: { [titulo]: { title: [{ text: { content: a.titulo.slice(0, 1900) } }] } }, children: [{ object: "block", type: "paragraph", paragraph: { rich_text: [{ type: "text", text: { content: linhas(a).slice(0, 1900) } }] } }] } })).url
    },
  },
  monday: {
    testar: async (d) => (await gql("https://api.monday.com/v2", d.token, "{ me { name } }")).me.name,
    destinos: async (d) => ((await gql("https://api.monday.com/v2", d.token, "{ boards(limit: 100, state: active) { id name type } }")).boards || []).filter((b: any) => !b.type || b.type === "board").map((b: any) => ({ id: b.id, nome: b.name })),
    mandar: async (d, quadro, a) => {
      const i = (await gql("https://api.monday.com/v2", d.token, "mutation ($q: ID!, $n: String!) { create_item(board_id: $q, item_name: $n) { id url } }", { q: quadro, n: a.titulo.slice(0, 250) })).create_item
      await gql("https://api.monday.com/v2", d.token, "mutation ($i: ID!, $t: String!) { create_update(item_id: $i, body: $t) { id } }", { i: i.id, t: linhas(a).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>") })
      return i.url
    },
  },
  jira: {
    testar: async (d) => { const j = jira(d); return (await api(`${j.base}/myself`, { cab: j.cab })).displayName },
    destinos: async (d) => { const j = jira(d); return ((await api(`${j.base}/project/search?maxResults=100`, { cab: j.cab })).values || []).map((p: any) => ({ id: p.id, nome: p.name })) },
    mandar: async (d, projeto, a) => {
      const j = jira(d), p = await api(`${j.base}/project/${encodeURIComponent(projeto)}`, { cab: j.cab }), tipos = (p.issueTypes || []).filter((t: any) => !t.subtask), tipo = tipos.find((t: any) => /^(task|tarefa)$/i.test(t.name)) || tipos[0]
      const x = await api(`${j.base}/issue`, { cab: j.cab, corpo: { fields: { project: { id: projeto }, issuetype: { id: tipo?.id }, summary: a.titulo.replace(/\n/g, " ").slice(0, 250), description: { type: "doc", version: 1, content: linhas(a).split("\n").map((t) => ({ type: "paragraph", content: [{ type: "text", text: t }] })) } } } })
      return `${new URL(j.base).origin}/browse/${x.key}`
    },
  },
  linear: {
    testar: async (d) => (await gql("https://api.linear.app/graphql", d.token, "{ viewer { name } }")).viewer.name,
    destinos: async (d) => (await gql("https://api.linear.app/graphql", d.token, "{ teams(first: 100) { nodes { id name } } }")).teams.nodes.map((t: any) => ({ id: t.id, nome: t.name })),
    mandar: async (d, time, a) => (await gql("https://api.linear.app/graphql", d.token, "mutation ($i: IssueCreateInput!) { issueCreate(input: $i) { issue { url } } }", { i: { teamId: time, title: a.titulo, description: linhas(a) } })).issueCreate.issue?.url,
  },
  todoist: {
    testar: async (d) => { await api("https://api.todoist.com/api/v1/projects?limit=1", { cab: bearer(d) }); return "Todoist" },
    destinos: async (d) => ((await api("https://api.todoist.com/api/v1/projects?limit=200", { cab: bearer(d) })).results || []).map((p: any) => ({ id: p.id, nome: p.name })),
    mandar: async (d, projeto, a) => { const t = await api("https://api.todoist.com/api/v1/tasks", { cab: bearer(d), corpo: { content: a.titulo, description: linhas(a), project_id: projeto } }); return t.id ? `https://app.todoist.com/app/task/${t.id}` : undefined },
  },
  hubspot: {
    testar: async (d) => { await api("https://api.hubapi.com/crm/v3/objects/contacts?limit=1", { cab: bearer(d) }); return "HubSpot" },
    mandar: async (d, _x, a) => { const [firstname, ...resto] = a.nome.split(" "); await api("https://api.hubapi.com/crm/v3/objects/contacts", { cab: bearer(d), corpo: { properties: { firstname, lastname: resto.join(" "), phone: a.telefone } } }) },
  },
  pipedrive: {
    testar: async (d) => (await api("https://api.pipedrive.com/v1/users/me", { cab: { "x-api-token": d.token } })).data.name,
    mandar: async (d, _x, a) => { await api("https://api.pipedrive.com/v1/persons", { cab: { "x-api-token": d.token }, corpo: { name: a.nome || a.telefone, phone: a.telefone ? [{ value: a.telefone, primary: true, label: "mobile" }] : [] } }) },
  },
}
