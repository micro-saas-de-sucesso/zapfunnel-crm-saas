import type { Metadata } from 'next';
import { PaginaNaoEncontrada } from '@/components/legal/documentos';
import { Casca } from "@/components/site/casca";

export const metadata: Metadata = { title: 'Página não encontrada', robots: { index: false, follow: true } };
const PAGINAS: [string, string, string][] = [
  ['/', 'Início', 'WhatsApp, funil e campanhas numa tela só'],
  ['/recursos', 'Recursos', 'O que o ZapFunnel faz, tela por tela'],
  ['/precos', 'Preços', 'O que cada plano libera'],
  ['/primeiros-passos', 'Primeiros passos', 'Do número conectado à primeira conversa'],
  ['/contato', 'Contato', 'Escreva para a equipe'],
  ['/login', 'Entrar', 'Acesse o painel com a sua conta'],
];

export default function NaoEncontrada() {
  return <Casca><div style={{ paddingTop: 110 }}><PaginaNaoEncontrada paginas={PAGINAS} /></div></Casca>;
}
