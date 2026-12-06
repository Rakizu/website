import { getIdentitasData } from '@/lib/cms/identitas';
import { getKontenData } from '@/lib/cms/konten';
import {
  listCmsAchievements,
  listCmsArticles,
  listCmsExtracurriculars,
  listCmsFacilities,
  listCmsTeachers,
} from '@/lib/cms/repository';
import { getPublicSpmbSummary } from '@/lib/spmb/public-summary';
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
    spmbSummary,
  ] = await Promise.all([
    getIdentitasData(),
    getKontenData(),
    listCmsArticles({ publishedOnly: true }),
    listCmsTeachers(),
    listCmsExtracurriculars(),
    listCmsFacilities(),
    listCmsAchievements(),
    getPublicSpmbSummary(),
  ]);

  const { sekolah, targetLulusan } = identitas;
  const { sectionCopy } = konten;
  const ekskulAkademik = ekskul.filter((e) => e.kategori !== 'Non-Akademik');
  const ekskulNonAkademik = ekskul.filter((e) => e.kategori === 'Non-Akademik');
  const displayedYear =
    spmbSummary.available && spmbSummary.activeYearCode
      ? spmbSummary.activeYearCode
      : sekolah.tahunAjaran;
  const displayedQuota =
    spmbSummary.available && spmbSummary.totalQuota > 0
      ? spmbSummary.totalQuota
      : sekolah.kuota;

  return (
    <main className="bg-canvas text-ink min-h-[100dvh]" data-theme="light">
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
        academicYear={`TA ${displayedYear}`}
        tagline={sekolah.tagline}
        npsn={sekolah.npsn}
        jamOperasional={sekolah.jamOperasional}
        kuota={displayedQuota}
        regionTag={sekolah.regionTag}
        heroImage={sekolah.heroImage}
        heroAlt={sekolah.heroAlt}
        targetLulusan={targetLulusan}
      />

      {/* 1. TENTANG KAMI (Profil) */}
      <StoryVisionMission visiMisi={konten.visiMisi} />
      {guru.length > 0 && <EditorialTeachers guru={guru} copy={sectionCopy.guru} />}

      {/* 2. PROGRAM */}
      <CurriculumTree kurikulum={konten.kurikulum} />
      {ekskulAkademik.length > 0 && (
        <EkskulAkademik programs={ekskulAkademik} copy={sectionCopy.ekskulAkademik} />
      )}
      {ekskulNonAkademik.length > 0 && (
        <EkskulNonAkademik
          ekskul={ekskulNonAkademik}
          copy={sectionCopy.ekskulNonAkademik}
        />
      )}

      {/* 3. FASILITAS */}
      {fasilitas.length > 0 && (
        <FacilityGrid fasilitas={fasilitas} copy={sectionCopy.fasilitas} />
      )}

      {/* 4. PRESTASI (The Proof / Climax) */}
      {prestasi.length > 0 && (
        <HallOfFameCrown prestasi={prestasi} copy={sectionCopy.prestasi} />
      )}

      {/* 5. BERITA & DAFTAR */}
      {publishedArticles.length > 0 && (
        <ArticleHighlight artikel={publishedArticles} copy={sectionCopy.artikel} />
      )}
      <AdmissionForm
        judul={konten.spmbConfig.judul}
        deskripsi={konten.spmbConfig.deskripsi}
        whatsapp={konten.spmbConfig.whatsapp}
        tahunAjaran={displayedYear}
        schoolName={sekolah.nama}
        spmb={spmbSummary}
      />
    </main>
  );
}
