'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

/** Mostra o endereço pedido e os dois caminhos de saída. Fica no navegador porque o servidor não sabe de onde a pessoa veio. */
export function VoltarOuRecarregar() {
  const [rota, setRota] = useState('');
  useEffect(() => setRota(location.pathname), []);
  return (
    <>
      {rota && <p className="lg-rota">Você tentou abrir <code>{rota.slice(0, 120)}</code></p>}
      <div className="lg-acoes"><Link href="/" className="lg-bt cheio">Ir para o início</Link><button type="button" className="lg-bt" onClick={() => (history.length > 1 ? history.back() : location.assign('/'))}>Voltar</button></div>
    </>
  );
}
