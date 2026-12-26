import { createAdminClient } from "@/lib/supabase"

export const SITE = "https://zapfunnel.sysresearch.com.br"
export const PADRAO = { meta_title: "ZapFunnel: funil de vendas para o WhatsApp", meta_description: "Conversas do WhatsApp em um funil de vendas: contatos, automações, campanhas e relatórios no mesmo lugar.", og_image: `${SITE}/og.png`, robots: "index,follow" }

/** O que foi salvo em Administração > SEO. O texto antigo, do endereço que não existe mais, não vale. */
export async function lerSeo(): Promise<Record<string, any>> {
  try {
    const { data } = await createAdminClient().from("seo_settings").select("*").eq("id", 1).maybeSingle()
    if (data && data.canonical_base === SITE) return { ...PADRAO, ...Object.fromEntries(Object.entries(data).filter(([, v]) => v)) }
  } catch { /* sem banco no build */ }
  return PADRAO
}
