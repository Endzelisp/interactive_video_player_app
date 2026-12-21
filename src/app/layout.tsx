import type { Metadata } from 'next';
import { Fraunces, IBM_Plex_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { DatabaseProvider } from '@/components/providers/DatabaseProvider';
import { TopBar } from '@/components/layout/TopBar';
import { SiteFooter } from '@/components/layout/SiteFooter';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-fraunces',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-ibm-plex-mono',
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
      className={`${fraunces.variable} ${plusJakartaSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="bg-[#F7F8FA] text-[#111827] antialiased selection:bg-[#CCFBF1] selection:text-[#0F766E]">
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
