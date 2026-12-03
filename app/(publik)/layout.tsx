import React from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { SmoothScroll } from '@/components/layout/SmoothScroll';
import { CustomCursor } from '@/components/ui/CustomCursor';
import { getIdentitasData } from '@/lib/cms/identitas';
import { getKontenData } from '@/lib/cms/konten';
import { getPublicSectionAvailability } from '@/lib/cms/repository';

export default async function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [{ sekolah }, { spmbConfig, footerConfig }, availability] = await Promise.all([
    getIdentitasData(),
    getKontenData(),
    getPublicSectionAvailability(),
  ]);

  const hiddenAnchors: string[] = [];
  if (!availability.guru) hiddenAnchors.push('#guru');
  if (!availability.fasilitas) hiddenAnchors.push('#fasilitas');
  if (!availability.ekskulAkademik) hiddenAnchors.push('#ekskul-akademik');
  if (!availability.ekskulNonAkademik) hiddenAnchors.push('#ekskul-non-akademik');
  if (!availability.prestasi) hiddenAnchors.push('#hall-of-fame');
  if (!availability.artikel) hiddenAnchors.push('#artikel');

  return (
    <div className="relative z-10">
      <CustomCursor />
      <Navbar
        logoSrc={sekolah.logo}
        schoolName={sekolah.nama}
        hiddenAnchors={hiddenAnchors}
      />
      <SmoothScroll />
      {children}
      <Footer
        schoolName={sekolah.nama}
        tagline={sekolah.tagline}
        npsn={sekolah.npsn}
        address={sekolah.alamat}
        contactEmail={spmbConfig.emailKontak}
        footerConfig={footerConfig}
        hiddenAnchors={hiddenAnchors}
      />
    </div>
  );
}
