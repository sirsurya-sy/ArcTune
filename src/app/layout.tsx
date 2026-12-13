import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { AppProviders } from '@/components/layout/AppProviders';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ARC Tune | Ad-Free Music Streaming',
  description: 'Ad-free YouTube music streaming with adaptive cover colors and local playlists.',
  icons: {
    icon: [{ url: '/brand/arctune-mark-dark.svg', type: 'image/svg+xml', sizes: 'any' }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="antialiased min-h-dvh">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
