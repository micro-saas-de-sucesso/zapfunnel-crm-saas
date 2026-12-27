import type { Metadata } from 'next';
import { ListaLegal } from '@/components/legal/documentos';
import { Casca } from "@/components/site/casca";
import { Capa } from "@/components/site/pecas";

const TITULO = 'Documentos legais', TEXTO = 'Termos, privacidade, cookies, segurança e SLA do ZapFunnel, em linguagem direta.';
export const metadata: Metadata = { title: TITULO, description: TEXTO, alternates: { canonical: '/legal' }, openGraph: { title: TITULO, description: TEXTO, url: '/legal', type: 'website', images: ['/og.png'] } };

export default function Pagina() {
  return <Casca><Capa titulo={TITULO} texto={TEXTO} /><ListaLegal /></Casca>;
}
