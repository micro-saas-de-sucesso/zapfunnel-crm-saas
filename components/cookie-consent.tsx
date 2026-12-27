"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
const KEY = "zf-cookies";
export function CookieConsent() {
  const [show, setShow] = useState(false);
  useEffect(() => { try { if (!localStorage.getItem(KEY)) setShow(true); } catch {} }, []);
  const decide = (v: string) => { try { localStorage.setItem(KEY, v); window.dispatchEvent(new Event("zf:cookies")); } catch {} setShow(false); };
  if (!show) return null;
  return (<div className="fixed inset-x-0 bottom-0 z-[9998] p-3 sm:p-4"><div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-xl backdrop-blur sm:flex-row sm:items-center"><div className="flex-1 text-sm text-muted-foreground"><p className="font-medium text-foreground">Cookies</p><p className="mt-0.5">Guardamos no navegador só o necessário para o site e o painel funcionarem. Veja a <Link href="/legal/privacidade" className="font-medium text-primary hover:underline">Política de Privacidade</Link> e a <Link href="/legal/cookies" className="font-medium text-primary hover:underline">Política de Cookies</Link>.</p></div><div className="flex shrink-0 gap-2"><button onClick={() => decide("accepted")} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110">Entendi</button></div></div></div>);
}
