import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Outfit, Lora } from 'next/font/google';
import './globals.css';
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

export async function generateMetadata(): Promise<Metadata> {
  const { sekolah } = await getIdentitasData();
  return {
    title: sekolah.nama,
    description: sekolah.tagline,
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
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
        {children}
      </body>
    </html>
  );
}
