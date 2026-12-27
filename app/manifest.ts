import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'ZapFunnel', short_name: 'ZapFunnel', description: 'Funil de vendas para o seu WhatsApp.', lang: 'pt-BR', id: '/dashboard', scope: '/', start_url: '/dashboard', display: 'standalone', orientation: 'any', categories: ['business', 'productivity'], shortcuts: [{ name: 'Conversas', url: '/inbox' }, { name: 'Funil de vendas', url: '/funil' }, { name: 'Contatos', url: '/contatos' }], background_color: '#0c0e14', theme_color: '#0c0e14', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }
}
