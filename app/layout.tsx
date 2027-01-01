import type { Metadata, Viewport } from 'next'
import { Inter, Newsreader } from 'next/font/google'
import { SiteFooter } from '@/components/site-footer'
import { ThemeProvider } from '@/components/theme-provider'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader' })

const title = 'Who the scheduler can book'
const description = 'Set, per context, whose calendar the interview scheduler may take and under what conditions.'
const shareDescription = 'Permission rings for an interview panel — a design experiment.'
const shareImage = {
  url: '/og.png',
  width: 1200,
  height: 630,
  alt: 'Permission rings around the hiring manager, with faces on Any time, In open hours, and Ask first.',
  type: 'image/png',
}

export const metadata: Metadata = {
  title,
  description,
  metadataBase: new URL('https://permission-rings.sergushkin.dev'),
  openGraph: {
    title,
    description: shareDescription,
    url: '/',
    siteName: 'Permission rings',
    locale: 'en_GB',
    type: 'website',
    images: [shareImage],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description: shareDescription,
    images: [shareImage],
  },
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3eadc' },
    { media: '(prefers-color-scheme: dark)', color: '#1a1612' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${newsreader.variable} bg-background`} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <SiteFooter />
        </ThemeProvider>
      </body>
    </html>
  )
}
