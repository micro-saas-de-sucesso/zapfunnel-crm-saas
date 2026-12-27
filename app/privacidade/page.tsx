import { permanentRedirect } from 'next/navigation';

/** Endereço antigo: o documento mudou para /legal. */
export default function Pagina() { permanentRedirect('/legal/privacidade'); }
