import Link from 'next/link'
import { BotaoTema } from '@/components/shell/tema'
import { Logo } from '@/components/brand/logo'
export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center bg-background px-6"><div className="max-w-sm"><div className="flex items-center justify-between"><Logo /><BotaoTema /></div><h1 className="mt-8 text-2xl font-semibold tracking-tight">Esta página não existe</h1><p className="mt-2 text-sm text-muted-foreground">O endereço pode ter mudado. Volte ao começo e siga pelo menu.</p><Link href="/" className="mt-6 inline-block rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:brightness-110">Ir para o começo</Link></div></main>
}
