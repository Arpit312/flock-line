import type { Metadata } from 'next';
import { Inter, Instrument_Sans, JetBrains_Mono, Noto_Sans_Devanagari } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/Providers';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-instrument-sans',
  display: 'swap',
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});
const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-devanagari',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'FlockLine — Smart Poultry Climate & FCR Tracker',
  description:
    'Monitor broiler and layer shed climates, connect field IoT gateways, log daily farm data offline-safely, and track formula-transparent FCR.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${instrumentSans.variable} ${jetbrainsMono.variable} ${notoDevanagari.variable}`}
    >
      <body className="font-sans antialiased bg-page text-body min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
