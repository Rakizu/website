'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CmsPhotoUploadField } from '@/components/admin/photo-studio/CmsPhotoUploadField';
import type {
  IdentitasPayload,
  PillarId,
  SekolahIdentitas,
  TargetLulusanCmsItem,
} from '@/lib/validators/identitas';

type BannerState = {
  type: 'success' | 'error';
  message: string;
} | null;

interface IdentitasStudioClientProps {
  initialData: IdentitasPayload;
  userRole: 'publisher' | 'writer';
}

export function IdentitasStudioClient({
  initialData,
  userRole,
}: IdentitasStudioClientProps) {
  const router = useRouter();
  const [formData, setFormData] = useState<IdentitasPayload>(initialData);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    JSON.stringify(initialData)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [banner, setBanner] = useState<BannerState>(null);

  const isPublisher = userRole === 'publisher';
  const hasUnsavedChanges = JSON.stringify(formData) !== savedSnapshot;

  const updateSekolahField = <K extends keyof SekolahIdentitas>(
    key: K,
    value: SekolahIdentitas[K]
  ) => {
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      sekolah: {
        ...prev.sekolah,
        [key]: value,
      },
    }));
  };

  const updatePillarField = <K extends keyof TargetLulusanCmsItem>(
    pillarId: PillarId,
    key: K,
    value: TargetLulusanCmsItem[K]
  ) => {
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      targetLulusan: prev.targetLulusan.map((item) =>
        item.id === pillarId ? { ...item, [key]: value } : item
      ),
    }));
  };

  const handleSave = async () => {
    if (!isPublisher) return;
    setIsSaving(true);
    setBanner(null);

    try {
      const res = await fetch('/api/identitas', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || 'Gagal menyimpan perubahan identitas.');
      }

      setFormData(json.data);
      setSavedSnapshot(JSON.stringify(json.data));
      setBanner({
        type: 'success',
        message:
          'Identitas sekolah, visual Hero, dan 4 pilar Target Lulusan berhasil disimpan.',
      });
      router.refresh();
    } catch (error) {
      setBanner({
        type: 'error',
        message: error instanceof Error ? error.message : 'Gagal menyimpan data.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full flex-1 p-4 sm:p-6 md:p-8 font-sans text-slate-900">
      <div className="max-w-[1200px] mx-auto space-y-8">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Identitas, Hero &amp; Target Lulusan
            </h1>
            <p className="text-sm font-medium text-slate-600 mt-1">
              Kelola profil resmi sekolah, aset foto halaman utama, dan 4 pilar pembuka.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {hasUnsavedChanges && (
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                <span aria-hidden="true" className="w-2 h-2 rounded-full bg-amber-500" />
                Perubahan belum disimpan
              </span>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={!isPublisher || isSaving}
              className="min-h-[44px] px-6 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-full hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>

        {/* Role Read-Only Notice */}
        {!isPublisher && (
          <div
            role="status"
            className="bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-sm text-slate-700 leading-relaxed"
          >
            <strong className="font-bold text-slate-900">Mode Baca Saja (Writer):</strong> Hanya
            akun Publisher (Admin) yang berwenang mengubah identitas sekolah serta aset halaman
            utama.
          </div>
        )}

        {/* Inline Status Banner */}
        {banner && (
          <div
            role={banner.type === 'error' ? 'alert' : 'status'}
            className={`rounded-2xl border px-5 py-4 flex items-start justify-between gap-4 text-sm font-medium ${
              banner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <span>{banner.message}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Tutup pemberitahuan"
              className="shrink-0 min-h-[36px] px-2.5 rounded-lg text-xs font-bold hover:bg-black/5 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Section 1: School Identity & Main Visuals */}
        <section
          aria-labelledby="heading-identitas-hero"
          className="grid grid-cols-1 lg:grid-cols-3 gap-6"
        >
          <div className="lg:col-span-2 bg-white rounded-[24px] border border-slate-200 p-6 shadow-sm">
            <h2 id="heading-identitas-hero" className="text-lg font-bold text-slate-900 mb-5">
              Identitas Resmi &amp; Teks Gerbang Pembuka
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="sekolah-nama"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                >
                  Nama Sekolah
                </label>
                <input
                  id="sekolah-nama"
                  type="text"
                  value={formData.sekolah.nama}
                  disabled={!isPublisher}
                  onChange={(e) => updateSekolahField('nama', e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="sekolah-npsn"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                >
                  NPSN
                </label>
                <input
                  id="sekolah-npsn"
                  type="text"
                  inputMode="numeric"
                  value={formData.sekolah.npsn}
                  disabled={!isPublisher}
                  onChange={(e) => updateSekolahField('npsn', e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="sekolah-tahun"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                >
                  Tahun Ajaran
                </label>
                <input
                  id="sekolah-tahun"
                  type="text"
                  value={formData.sekolah.tahunAjaran}
                  disabled={!isPublisher}
                  onChange={(e) => updateSekolahField('tahunAjaran', e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="sekolah-kuota"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                >
                  Kuota Siswa Baru
                </label>
                <input
                  id="sekolah-kuota"
                  type="number"
                  min={1}
                  max={2000}
                  value={formData.sekolah.kuota}
                  disabled={!isPublisher}
                  onChange={(e) =>
                    updateSekolahField('kuota', Math.max(1, Number(e.target.value) || 0))
                  }
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="sekolah-jam"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                >
                  Jam Operasional
                </label>
                <input
                  id="sekolah-jam"
                  type="text"
                  value={formData.sekolah.jamOperasional}
                  disabled={!isPublisher}
                  onChange={(e) => updateSekolahField('jamOperasional', e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="sekolah-wilayah"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                >
                  Tag Wilayah (Gate HUD)
                </label>
                <input
                  id="sekolah-wilayah"
                  type="text"
                  value={formData.sekolah.regionTag}
                  disabled={!isPublisher}
                  onChange={(e) => updateSekolahField('regionTag', e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="sekolah-eyebrow"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                >
                  Label Eyebrow Gerbang Pembuka
                </label>
                <input
                  id="sekolah-eyebrow"
                  type="text"
                  value={formData.sekolah.eyebrowText}
                  disabled={!isPublisher}
                  onChange={(e) => updateSekolahField('eyebrowText', e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="sekolah-alamat"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                >
                  Alamat Resmi
                </label>
                <input
                  id="sekolah-alamat"
                  type="text"
                  value={formData.sekolah.alamat}
                  disabled={!isPublisher}
                  onChange={(e) => updateSekolahField('alamat', e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="sekolah-tagline"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                >
                  Tagline Utama (Hero Section)
                </label>
                <textarea
                  id="sekolah-tagline"
                  rows={2}
                  value={formData.sekolah.tagline}
                  disabled={!isPublisher}
                  onChange={(e) => updateSekolahField('tagline', e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none leading-relaxed disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Hero Image & Logo */}
          <div className="bg-white rounded-[24px] border border-slate-200 p-6 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Foto Utama Halaman Hero</h2>
              <p className="text-xs font-medium text-slate-600 mt-1 mb-4">
                Otomatis distandarisasi ke WebP ringan. Gunakan Studio untuk Auto-Enhance atau potong 16:9.
              </p>

              <CmsPhotoUploadField
                value={formData.sekolah.heroImage}
                onChange={(url) => updateSekolahField('heroImage', url)}
                domain="identitas"
                slot="hero"
                entitySlug="hero"
                aspectClass="aspect-[16/10]"
                disabled={!isPublisher}
                emptyLabel="Pilih atau Edit Foto Hero"
              />

              <div className="mt-4">
                <label
                  htmlFor="sekolah-hero-alt"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Teks Alternatif Foto Hero
                </label>
                <input
                  id="sekolah-hero-alt"
                  type="text"
                  value={formData.sekolah.heroAlt}
                  disabled={!isPublisher}
                  onChange={(e) => updateSekolahField('heroAlt', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div className="pt-5 border-t border-slate-200 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Logo Sekolah (Gate &amp; Navbar)</h3>
              <CmsPhotoUploadField
                value={formData.sekolah.logo}
                onChange={(url) => updateSekolahField('logo', url)}
                domain="identitas"
                slot="logo"
                entitySlug="logo"
                aspectClass="aspect-[16/7]"
                disabled={!isPublisher}
                containPreview
                emptyLabel="Pilih atau Edit Logo Transparan"
              />
            </div>
          </div>
        </section>

        {/* Section 2: 4 Target Lulusan Pillars */}
        <section aria-labelledby="heading-target-lulusan" className="space-y-4">
          <div>
            <h2 id="heading-target-lulusan" className="text-xl font-bold text-slate-900">
              Empat Pilar Target Lulusan (Gate &amp; Hero Spotlight)
            </h2>
            <p className="text-sm font-medium text-slate-600 mt-1">
              Potongan foto siswa dan keterangan di bawah tampil pada adegan 4 kolom gerbang
              pembuka serta panel motto interaktif di bagian Hero.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {formData.targetLulusan.map((pillar) => {
              return (
                <article
                  key={pillar.id}
                  className="bg-white rounded-[24px] border border-slate-200 p-6 shadow-sm flex flex-col gap-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Motto · {pillar.judul}
                    </span>
                    <span className="text-xs font-mono text-slate-600 truncate max-w-[180px]">
                      {pillar.image}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-5 items-start">
                    <div className="w-full sm:w-[200px] shrink-0">
                      <CmsPhotoUploadField
                        value={pillar.image}
                        onChange={(url) => updatePillarField(pillar.id, 'image', url)}
                        domain="identitas"
                        slot={`pilar-${pillar.id}`}
                        entitySlug={`pilar-${pillar.id}`}
                        aspectClass="aspect-[3/4]"
                        disabled={!isPublisher}
                        containPreview
                        emptyLabel={`Pilih Foto ${pillar.judul}`}
                      />
                    </div>

                    <div className="w-full flex-1 space-y-4">
                      <div>
                        <label
                          htmlFor={`pillar-${pillar.id}-judul`}
                          className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                        >
                          Judul Pilar
                        </label>
                        <input
                          id={`pillar-${pillar.id}-judul`}
                          type="text"
                          value={pillar.judul}
                          disabled={!isPublisher}
                          onChange={(e) => updatePillarField(pillar.id, 'judul', e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`pillar-${pillar.id}-tag`}
                          className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                        >
                          Label Badge
                        </label>
                        <input
                          id={`pillar-${pillar.id}-tag`}
                          type="text"
                          value={pillar.tag}
                          disabled={!isPublisher}
                          onChange={(e) => updatePillarField(pillar.id, 'tag', e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`pillar-${pillar.id}-alt`}
                          className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                        >
                          Teks Alternatif Gambar
                        </label>
                        <input
                          id={`pillar-${pillar.id}-alt`}
                          type="text"
                          value={pillar.alt}
                          disabled={!isPublisher}
                          onChange={(e) => updatePillarField(pillar.id, 'alt', e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-60"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`pillar-${pillar.id}-deskripsi`}
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    >
                      Deskripsi Pilar
                    </label>
                    <textarea
                      id={`pillar-${pillar.id}-deskripsi`}
                      rows={3}
                      value={pillar.deskripsi}
                      disabled={!isPublisher}
                      onChange={(e) => updatePillarField(pillar.id, 'deskripsi', e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-500 rounded-xl text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none leading-relaxed disabled:opacity-60"
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
