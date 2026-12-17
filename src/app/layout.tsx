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
  description: 'Ad-free music streaming with adaptive cover colors and local playlists.',
  icons: {
    icon: [{ url: '/brand/arctune-mark-dark.svg', type: 'image/svg+xml', sizes: 'any' }],
  },
};

const THEME_BOOT_SCRIPT = `(function(){try{var raw=localStorage.getItem('arctune:v1:theme');var parsed=raw?JSON.parse(raw):null;var mode=parsed&&parsed.mode==='light'?'light':'dark';var root=document.documentElement;root.dataset.themeMode=mode;root.style.colorScheme=mode;root.dataset.scrollbars=parsed&&parsed.showScrollbars===true?'visible':'hidden';if(parsed&&parsed.lowEndMode===true){root.dataset.performanceMode='lite';}}catch(e){document.documentElement.dataset.themeMode='dark';document.documentElement.style.colorScheme='dark';}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased min-h-dvh">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
