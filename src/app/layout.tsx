import type { Metadata } from 'next';
import { Inter, Space_Grotesk, Space_Mono } from 'next/font/google';
import type { ReactNode } from 'react';
import { DatabaseProvider } from '@/components/providers/DatabaseProvider';
import { TopBar } from '@/components/layout/TopBar';
import { SiteFooter } from '@/components/layout/SiteFooter';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-space-mono',
  display: 'swap',
});

const SHARE_TITLE = 'Lana English — Interactive Video Platform';
const SHARE_DESCRIPTION =
  'Practice your listening skills, test yourself with questions, and enjoy learning English with your teacher, Lana! 🎧✨';

export const metadata: Metadata = {
  title: SHARE_TITLE,
  description: SHARE_DESCRIPTION,
  openGraph: {
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
    siteName: 'Lana English',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${spaceMono.variable}`}
    >
      <head>
        <link rel="dns-prefetch" href="https://storage.yandexcloud.net" />
        <link rel="preconnect" href="https://storage.yandexcloud.net" />
      </head>
      <body className="bg-app-bg text-app-ink antialiased selection:bg-app-accent selection:text-app-accent-ink">
        <DatabaseProvider>
          <div className="flex min-h-screen flex-col">
            <TopBar />
            <div className="flex-1">{children}</div>
            <SiteFooter />
          </div>
        </DatabaseProvider>
      </body>
    </html>
  );
}
