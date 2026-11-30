import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Outfit, Lora } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { SmoothScroll } from '@/components/layout/SmoothScroll';
import { IslamicPattern } from '@/components/ui/IslamicPattern';
import { CustomCursor } from '@/components/ui/CustomCursor';
import { getIdentitasData } from '@/lib/cms/identitas';

const plusJakartaSans = Plus_Jakarta_Sans({ 
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
  display: 'swap',
});

const lora = Lora({
  subsets: ['latin'],
  variable: '--font-lora',
  style: ['normal', 'italic'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'SMPIT Thoriqul Jannah',
  description: 'Mencetak Generasi Sholeh, Mandiri, Kreatif, dan Berprestasi.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { sekolah } = getIdentitasData();

  return (
    <html lang="id" className={`${plusJakartaSans.variable} ${outfit.variable} ${lora.variable}`}>
      <body className="antialiased selection:bg-accent-gold selection:text-white relative">
        <div className="fixed inset-0 pointer-events-none z-40">
          <IslamicPattern color="var(--gold-soft)" opacity={0.015} />
        </div>
        <div className="relative z-10">
          <CustomCursor />
          <Navbar logoSrc={sekolah.logo} schoolName={sekolah.nama} />
          <SmoothScroll />
          {children}
          <Footer
            schoolName={sekolah.nama}
            tagline={sekolah.tagline}
            npsn={sekolah.npsn}
            address={sekolah.alamat}
          />
        </div>
      </body>
    </html>
  );
}
