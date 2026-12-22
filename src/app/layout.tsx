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

export const metadata: Metadata = {
  title: 'Lana English — Interactive Video Platform',
  description:
    'An interactive video platform for English classes featuring ImageKit-hosted videos, exact timestamp pauses, and shareable student activities.',
  openGraph: {
    title: 'Lana English — Interactive Video Platform',
    description:
      'Manage a reusable ImageKit video library, build timestamped interactive checkpoints, and share public activity links with your students.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${spaceMono.variable}`}
    >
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
