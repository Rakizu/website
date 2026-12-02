import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Outfit, Lora } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { SmoothScroll } from '@/components/layout/SmoothScroll';
import { CustomCursor } from '@/components/ui/CustomCursor';
import { getIdentitasData } from '@/lib/cms/identitas';
import { getKontenData } from '@/lib/cms/konten';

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
  title: 'SMP IT Thoriqul Jannah',
  description: 'Mencetak Generasi Sholeh, Mandiri, Kreatif, dan Berprestasi.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [{ sekolah }, { spmbConfig }] = await Promise.all([
    getIdentitasData(),
    getKontenData(),
  ]);

  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${outfit.variable} ${lora.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var s=sessionStorage.getItem('hasPreloaded_v4')==='true';var l=Number(localStorage.getItem('hasPreloaded_ts_v4')||'0');if(s||(l>0&&Date.now()-l<43200000)){document.documentElement.classList.add('tj-gate-skip');sessionStorage.setItem('hasPreloaded_v4','true');}}catch(e){}",
          }}
        />
      </head>
      <body className="antialiased selection:bg-accent-gold selection:text-white relative">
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
            contactEmail={spmbConfig.emailKontak}
          />
        </div>
      </body>
    </html>
  );
}
