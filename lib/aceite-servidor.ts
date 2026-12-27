import type { SupabaseClient, User } from "@supabase/supabase-js";

// Versão dos documentos em /legal. Mudou o texto de um jeito que importa: trocar a data aqui.
export const VERSAO_TERMOS = "2026-12-26";

export const AVISO_PAGAMENTO = {
  assinatura: "A assinatura renova sozinha no fim de cada período até você cancelar. Cancele quando quiser na tela de planos. Desistência em até 7 dias da compra, com devolução do valor inteiro.",
  unico: "Pagamento único, sem renovação. Desistência em até 7 dias da compra, com devolução do valor inteiro.",
};

// Guarda qual versão a pessoa aceitou e quando, no app_metadata: só o servidor grava, ela não altera.
export async function registrarAceite(admin: SupabaseClient<any, any, any>, user: Pick<User, "id" | "app_metadata">, origem: string) {
  const antes = Array.isArray(user.app_metadata?.aceites) ? user.app_metadata.aceites : [];
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    app_metadata: { ...user.app_metadata, aceites: [...antes, { versao: VERSAO_TERMOS, em: new Date().toISOString(), origem }].slice(-20) },
  });
  if (error) console.error("aceite", error.message);
  return !error;
}
