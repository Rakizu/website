import { getIdentitasData } from '@/lib/cms/identitas';
import { getKontenData } from '@/lib/cms/konten';
import {
  listCmsAchievements,
  listCmsArticles,
  listCmsExtracurriculars,
  listCmsFacilities,
  listCmsTeachers,
} from '@/lib/cms/repository';
import { GatePageV4 } from '@/components/sections/GatePageV4';
import { HeroCinematicV2 } from '@/components/sections/HeroCinematicV2';
import { StoryVisionMission } from '@/components/sections/StoryVisionMission';
import { FacilityGrid } from '@/components/sections/FacilityGrid';
import { EditorialTeachers } from '@/components/sections/EditorialTeachers';
import { CurriculumTree } from '@/components/sections/CurriculumTree';
import { EkskulNonAkademik } from '@/components/sections/EkskulNonAkademik';
import { EkskulAkademik } from '@/components/sections/EkskulAkademik';
import { HallOfFameCrown } from '@/components/sections/HallOfFameCrown';
import { ArticleHighlight } from '@/components/sections/ArticleHighlight';
import { AdmissionForm } from '@/components/sections/AdmissionForm';

export const revalidate = 60;

export default async function Home() {
  const [
    identitas,
    konten,
    publishedArticles,
    guru,
    ekskul,
    fasilitas,
    prestasi,
  ] = await Promise.all([
    getIdentitasData(),
    getKontenData(),
    listCmsArticles({ publishedOnly: true }),
    listCmsTeachers(),
    listCmsExtracurriculars(),
    listCmsFacilities(),
    listCmsAchievements(),
  ]);

  const { sekolah, targetLulusan } = identitas;

  return (
    <main className="bg-canvas text-ink min-h-screen" data-theme="light">
      <GatePageV4
        schoolName={sekolah.nama}
        eyebrowText={sekolah.eyebrowText}
        npsn={sekolah.npsn}
        address={sekolah.alamat}
        regionTag={sekolah.regionTag}
        pillars={targetLulusan}
        logoSrc={sekolah.logo}
        preloadImages={sekolah.heroImage ? [sekolah.heroImage] : undefined}
      />
      <HeroCinematicV2
        schoolName={sekolah.nama}
        academicYear={`TA ${sekolah.tahunAjaran}`}
        tagline={sekolah.tagline}
        npsn={sekolah.npsn}
        jamOperasional={sekolah.jamOperasional}
        kuota={sekolah.kuota}
        regionTag={sekolah.regionTag}
        heroImage={sekolah.heroImage}
        heroAlt={sekolah.heroAlt}
        targetLulusan={targetLulusan}
      />

      {/* 1. TENTANG KAMI (Profil) */}
      <StoryVisionMission visiMisi={konten.visiMisi} />
      <EditorialTeachers guru={guru} />

      {/* 2. PROGRAM */}
      <CurriculumTree kurikulum={konten.kurikulum} />
      <EkskulAkademik
        programs={ekskul.filter((e) => e.kategori === 'Akademik')}
      />
      <EkskulNonAkademik
        ekskul={ekskul.filter((e) => e.kategori === 'Non-Akademik')}
      />

      {/* 3. FASILITAS */}
      <FacilityGrid fasilitas={fasilitas} />

      {/* 4. PRESTASI (The Proof / Climax) */}
      <HallOfFameCrown prestasi={prestasi} />

      {/* 5. BERITA & DAFTAR */}
      <ArticleHighlight artikel={publishedArticles} />
      <AdmissionForm
        judul={konten.spmbConfig.judul}
        deskripsi={konten.spmbConfig.deskripsi}
        whatsapp={konten.spmbConfig.whatsapp}
        tahunAjaran={sekolah.tahunAjaran}
      />
    </main>
  );
}
