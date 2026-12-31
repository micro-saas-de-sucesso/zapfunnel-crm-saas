import { Analytics } from '@vercel/analytics/next'
import ChatwootLoader from './ChatwootLoader'
import { CookieConsent } from "@/components/cookie-consent";
import type { Metadata, Viewport } from 'next'
import { lerSeo, SITE } from '@/lib/seo'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@fontsource-variable/inter'
import './globals.css'
import { AuthProvider } from '@/contexts/auth-context'
import { Moldura } from '@/components/shell/moldura'
import { Avisador } from '@/components/shell/avisador'
import { ANTES_DE_PINTAR } from '@/lib/tema'
import Abertura from '@/components/abertura'


export const revalidate = 600

export async function generateMetadata(): Promise<Metadata> {
  const s = await lerSeo()
  const titulo = s.og_title || s.meta_title, texto = s.og_description || s.meta_description
  return {
    metadataBase: new URL(SITE),
    title: { default: s.meta_title, template: '%s | ZapFunnel' },
    description: s.meta_description,
    robots: s.robots,
    manifest: '/manifest.webmanifest',
    icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
    verification: s.gsc_verification ? { google: s.gsc_verification } : undefined,
    openGraph: { type: 'website', locale: 'pt_BR', url: SITE, siteName: 'ZapFunnel', title: titulo, description: texto, images: [{ url: s.og_image, width: 1200, height: 630, alt: 'ZapFunnel' }] },
    twitter: { card: 'summary_large_image', title: titulo, description: texto, images: [s.og_image] },
  }
}

export const viewport: Viewport = {
  colorScheme: 'dark light',
  themeColor: '#0a0a0a',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="pt-BR"
      className="painel"
      suppressHydrationWarning
    >
      <head><script dangerouslySetInnerHTML={{ __html: ANTES_DE_PINTAR }} /></head>
      <body className="font-sans antialiased bg-background text-foreground"><Abertura /><a className="pular" href="#conteudo">Pular para o conteúdo</a>
        <AuthProvider><Moldura>{children}</Moldura><ChatwootLoader /></AuthProvider>
        <Avisador />
        {process.env.NODE_ENV === 'production' && <Analytics />}
        <CookieConsent />
      </body>
    </html>
  )
}
