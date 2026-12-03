'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import type {
  FooterConfigCms,
  KontenPayload,
  KurikulumConfigCms,
  KurikulumSesiCms,
  SectionCopyCms,
  SpmbConfigCms,
  VisiMisiCms,
} from '@/lib/validators/konten';

interface KontenStudioClientProps {
  initialData: KontenPayload;
  userRole: 'publisher' | 'writer';
}

type BannerState = {
  type: 'success' | 'error';
  message: string;
} | null;

const ALLOWED_CLIENT_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function KontenStudioClient({ initialData, userRole }: KontenStudioClientProps) {
  const router = useRouter();
  const [formData, setFormData] = useState<KontenPayload>(initialData);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() => JSON.stringify(initialData));
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [banner, setBanner] = useState<BannerState>(null);

  const isPublisher = userRole === 'publisher';
  const hasUnsavedChanges = JSON.stringify(formData) !== savedSnapshot;

  const updateVisiField = <K extends keyof VisiMisiCms>(key: K, value: VisiMisiCms[K]) => {
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      visiMisi: {
        ...prev.visiMisi,
        [key]: value,
      },
    }));
  };

  const updateHeadlineLine = (index: number, value: string) => {
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      visiMisi: {
        ...prev.visiMisi,
        headlineLines: prev.visiMisi.headlineLines.map((line, i) => (i === index ? value : line)),
      },
    }));
  };

  const updateKurikulumField = <K extends keyof KurikulumConfigCms>(
    key: K,
    value: KurikulumConfigCms[K]
  ) => {
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      kurikulum: {
        ...prev.kurikulum,
        [key]: value,
      },
    }));
  };

  const updateSesiField = <K extends keyof KurikulumSesiCms>(
    index: number,
    key: K,
    value: KurikulumSesiCms[K]
  ) => {
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      kurikulum: {
        ...prev.kurikulum,
        sesi: prev.kurikulum.sesi.map((item, i) =>
          i === index ? { ...item, [key]: value } : item
        ),
      },
    }));
  };

  const addSesi = () => {
    if (!isPublisher || formData.kurikulum.sesi.length >= 8) return;
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      kurikulum: {
        ...prev.kurikulum,
        sesi: [
          ...prev.kurikulum.sesi,
          { nama: 'Program Khusus', waktu: '16.00 – 17.00', fokus: 'Penguatan karakter dan pembinaan minat.' },
        ],
      },
    }));
  };

  const removeSesi = (index: number) => {
    if (!isPublisher || formData.kurikulum.sesi.length <= 1) return;
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      kurikulum: {
        ...prev.kurikulum,
        sesi: prev.kurikulum.sesi.filter((_, i) => i !== index),
      },
    }));
  };

  const updateSpmbField = <K extends keyof SpmbConfigCms>(key: K, value: SpmbConfigCms[K]) => {
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      spmbConfig: {
        ...prev.spmbConfig,
        [key]: value,
      },
    }));
  };

  const updateSectionCopyField = <
    S extends keyof SectionCopyCms,
    K extends keyof SectionCopyCms[S],
  >(
    section: S,
    key: K,
    value: SectionCopyCms[S][K]
  ) => {
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      sectionCopy: {
        ...prev.sectionCopy,
        [section]: {
          ...prev.sectionCopy[section],
          [key]: value,
        },
      },
    }));
  };

  const updateFooterField = <K extends keyof FooterConfigCms>(
    key: K,
    value: FooterConfigCms[K]
  ) => {
    setBanner(null);
    setFormData((prev) => ({
      ...prev,
      footerConfig: {
        ...prev.footerConfig,
        [key]: value,
      },
    }));
  };

  const handleVisiImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isPublisher) return;

    if (!ALLOWED_CLIENT_TYPES.has(file.type)) {
      setBanner({
        type: 'error',
        message: 'Format berkas harus berupa gambar PNG, JPG, atau WebP.',
      });
      return;
    }

    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      setBanner({ type: 'error', message: 'Ukuran gambar maksimal 5 MB.' });
      return;
    }

    setBanner(null);
    setIsUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('domain', 'konten');
      body.append('slot', 'visimisi');
      body.append('entitySlug', 'visimisi');
      const res = await fetch('/api/upload', { method: 'POST', body });
      const json = await res.json();
      if (!res.ok || !json.success || !json.url) {
        throw new Error(json.message || 'Gagal mengunggah gambar.');
      }
      updateVisiField('image', json.url);
      setBanner({
        type: 'success',
        message: 'Foto Visi & Misi berhasil diunggah. Klik Simpan Perubahan untuk menerbitkan.',
      });
    } catch (error) {
      setBanner({
        type: 'error',
        message: error instanceof Error ? error.message : 'Gagal mengunggah gambar.',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    if (!isPublisher) return;
    setBanner(null);
    setIsSaving(true);
    try {
      const res = await fetch('/api/konten', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || 'Gagal menyimpan perubahan konten.');
      }
      setFormData(json.data);
      setSavedSnapshot(JSON.stringify(json.data));
      setBanner({
        type: 'success',
        message: 'Perubahan Visi & Misi, Kurikulum, serta Pengaturan SPMB & Email telah disimpan.',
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
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Konten Editorial, Kurikulum &amp; SPMB
            </h1>
            <p className="text-sm font-medium text-slate-600 mt-1">
              Kelola narasi Visi &amp; Misi, jadwal Kurikulum Terpadu, nomor WhatsApp SPMB, serta email kontak resmi.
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
              disabled={!isPublisher || isSaving || isUploading}
              className="min-h-[44px] px-6 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-full hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>

        {!isPublisher && (
          <div
            role="status"
            className="bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-sm text-slate-700 leading-relaxed"
          >
            <strong className="font-bold text-slate-900">Mode Baca Saja (Writer):</strong> Hanya akun
            Publisher (Admin) yang berwenang mengubah bagian Visi &amp; Misi, Kurikulum, dan Kontak SPMB.
          </div>
        )}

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
              className="shrink-0 min-h-[36px] px-2.5 rounded-lg text-xs font-bold hover:bg-black/5 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Section 1: Visi & Misi */}
        <section
          aria-labelledby="heading-visi-misi"
          className="grid grid-cols-1 lg:grid-cols-3 gap-6"
        >
          <div className="lg:col-span-2 bg-white rounded-[24px] border border-slate-200 p-6 shadow-sm space-y-5">
            <h2 id="heading-visi-misi" className="text-lg font-bold text-slate-900">
              1. Visi &amp; Narasi Target Lulusan (#visi)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="visi-eyebrow" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Label Eyebrow
                </label>
                <input
                  id="visi-eyebrow"
                  type="text"
                  value={formData.visiMisi.eyebrow}
                  disabled={!isPublisher}
                  onChange={(e) => updateVisiField('eyebrow', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="visi-highlight" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Baris Disorot Biru Royale
                </label>
                <select
                  id="visi-highlight"
                  value={formData.visiMisi.highlightIndex}
                  disabled={!isPublisher}
                  onChange={(e) => updateVisiField('highlightIndex', Number(e.target.value))}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50"
                >
                  {formData.visiMisi.headlineLines.map((_, idx) => (
                    <option key={idx} value={idx}>
                      Baris {idx + 1}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3">
              <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                5 Baris Tajuk Utama
              </span>
              {formData.visiMisi.headlineLines.map((line, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <span className="w-16 shrink-0 text-xs font-semibold text-slate-500">
                    Baris {idx + 1}
                  </span>
                  <input
                    type="text"
                    aria-label={`Baris tajuk ${idx + 1}`}
                    value={line}
                    disabled={!isPublisher}
                    onChange={(e) => updateHeadlineLine(idx, e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50"
                  />
                </div>
              ))}
            </div>

            <div>
              <label htmlFor="visi-deskripsi" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Paragraf Penjelasan
              </label>
              <textarea
                id="visi-deskripsi"
                rows={3}
                value={formData.visiMisi.deskripsi}
                disabled={!isPublisher}
                onChange={(e) => updateVisiField('deskripsi', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 leading-relaxed outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="bg-white rounded-[24px] border border-slate-200 p-6 shadow-sm flex flex-col gap-4">
            <h3 className="text-base font-bold text-slate-900">Foto Pendamping Visi</h3>
            <div className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
              <Image
                src={formData.visiMisi.image}
                alt={formData.visiMisi.imageAlt}
                fill
                unoptimized
                className="object-cover"
              />
            </div>
            <div>
              <label htmlFor="visi-image-url" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                URL / Path Gambar
              </label>
              <input
                id="visi-image-url"
                type="text"
                value={formData.visiMisi.image}
                disabled={!isPublisher}
                onChange={(e) => updateVisiField('image', e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-700 outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label htmlFor="visi-image-alt" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Teks Alternatif Foto
              </label>
              <input
                id="visi-image-alt"
                type="text"
                value={formData.visiMisi.imageAlt}
                disabled={!isPublisher}
                onChange={(e) => updateVisiField('imageAlt', e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
              />
            </div>
            <label
              className={`min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-full border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer ${
                !isPublisher || isUploading ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              {isUploading ? 'Mengunggah...' : 'Unggah Foto Baru'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={!isPublisher || isUploading}
                onChange={handleVisiImageUpload}
              />
            </label>
          </div>
        </section>

        {/* Section 2: Kurikulum Terpadu */}
        <section
          aria-labelledby="heading-kurikulum"
          className="bg-white rounded-[24px] border border-slate-200 p-6 shadow-sm space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 id="heading-kurikulum" className="text-lg font-bold text-slate-900">
                2. Struktur Pembelajaran &amp; Kurikulum (#kurikulum)
              </h2>
              <p className="text-xs font-medium text-slate-500 mt-0.5">
                Atur judul bagian dan tahapan waktu belajar harian siswa.
              </p>
            </div>
            <button
              type="button"
              onClick={addSesi}
              disabled={!isPublisher || formData.kurikulum.sesi.length >= 8}
              className="min-h-[40px] px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              + Tambah Sesi
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="kr-badge" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Badge Atas
              </label>
              <input
                id="kr-badge"
                type="text"
                value={formData.kurikulum.badge}
                disabled={!isPublisher}
                onChange={(e) => updateKurikulumField('badge', e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label htmlFor="kr-judul" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Judul Utama
              </label>
              <input
                id="kr-judul"
                type="text"
                value={formData.kurikulum.judul}
                disabled={!isPublisher}
                onChange={(e) => updateKurikulumField('judul', e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label htmlFor="kr-subjudul" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Subjudul Pengantar
            </label>
            <input
              id="kr-subjudul"
              type="text"
              value={formData.kurikulum.subjudul}
              disabled={!isPublisher}
              onChange={(e) => updateKurikulumField('subjudul', e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm text-slate-900 disabled:bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div>
              <label htmlFor="kr-konsep" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Judul Konsep Utama (Titik Pertama)
              </label>
              <input
                id="kr-konsep"
                type="text"
                value={formData.kurikulum.konsep}
                disabled={!isPublisher}
                onChange={(e) => updateKurikulumField('konsep', e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label htmlFor="kr-fokus-konsep" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Penjelasan Konsep Utama
              </label>
              <input
                id="kr-fokus-konsep"
                type="text"
                value={formData.kurikulum.fokusKonsep}
                disabled={!isPublisher}
                onChange={(e) => updateKurikulumField('fokusKonsep', e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 disabled:bg-slate-100"
              />
            </div>
          </div>

          <div className="space-y-4">
            {formData.kurikulum.sesi.map((sesi, index) => (
              <div
                key={index}
                className="p-4 rounded-2xl border border-slate-200 bg-white grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
              >
                <div className="md:col-span-3">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Nama Sesi #{index + 1}
                  </label>
                  <input
                    type="text"
                    value={sesi.nama}
                    disabled={!isPublisher}
                    onChange={(e) => updateSesiField(index, 'nama', e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 border border-slate-200 rounded-xl text-sm disabled:bg-slate-50"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Rentang Waktu
                  </label>
                  <input
                    type="text"
                    value={sesi.waktu}
                    disabled={!isPublisher}
                    onChange={(e) => updateSesiField(index, 'waktu', e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 border border-slate-200 rounded-xl text-sm disabled:bg-slate-50"
                  />
                </div>
                <div className="md:col-span-5">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Fokus Pembelajaran
                  </label>
                  <input
                    type="text"
                    value={sesi.fokus}
                    disabled={!isPublisher}
                    onChange={(e) => updateSesiField(index, 'fokus', e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 border border-slate-200 rounded-xl text-sm disabled:bg-slate-50"
                  />
                </div>
                <div className="md:col-span-1 flex md:justify-end pt-5">
                  <button
                    type="button"
                    onClick={() => removeSesi(index)}
                    disabled={!isPublisher || formData.kurikulum.sesi.length <= 1}
                    className="min-h-[38px] px-3 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Pengaturan SPMB & Email Kontak Footer */}
        <section
          aria-labelledby="heading-spmb-kontak"
          className="bg-white rounded-[24px] border border-slate-200 p-6 shadow-sm space-y-5"
        >
          <h2 id="heading-spmb-kontak" className="text-lg font-bold text-slate-900">
            3. Formulir SPMB (#daftar) &amp; Email Kontak Footer
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="spmb-judul" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Judul Ajakan Daftar
              </label>
              <input
                id="spmb-judul"
                type="text"
                value={formData.spmbConfig.judul}
                disabled={!isPublisher}
                onChange={(e) => updateSpmbField('judul', e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label htmlFor="spmb-wa" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                WhatsApp Panitia (Format 628...)
              </label>
              <input
                id="spmb-wa"
                type="text"
                value={formData.spmbConfig.whatsapp}
                disabled={!isPublisher}
                onChange={(e) => updateSpmbField('whatsapp', e.target.value.replace(/\D/g, ''))}
                className="w-full min-h-[42px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-mono text-slate-900 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label htmlFor="spmb-email" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Email Resmi Footer
              </label>
              <input
                id="spmb-email"
                type="email"
                value={formData.spmbConfig.emailKontak}
                disabled={!isPublisher}
                onChange={(e) => updateSpmbField('emailKontak', e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>
          </div>

            <div>
              <label htmlFor="spmb-deskripsi" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Subjudul Penerimaan Siswa Baru
              </label>
              <input
                id="spmb-deskripsi"
                type="text"
                value={formData.spmbConfig.deskripsi}
                disabled={!isPublisher}
                onChange={(e) => updateSpmbField('deskripsi', e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>
        </section>

        {/* Section 4: Tajuk Section Beranda */}
        <section
          aria-labelledby="heading-section-copy"
          className="bg-white rounded-[24px] border border-slate-200 p-6 shadow-sm space-y-5"
        >
          <div>
            <h2 id="heading-section-copy" className="text-lg font-bold text-slate-900">
              4. Tajuk &amp; Teks Pengantar Section Beranda
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Mengubah seluruh judul seksi di beranda tanpa menyentuh kode.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Pendidik</h3>
              <div>
                <label htmlFor="sc-guru-eyebrow" className="block text-xs font-semibold text-slate-600 mb-1">Eyebrow</label>
                <input
                  id="sc-guru-eyebrow"
                  type="text"
                  value={formData.sectionCopy.guru.eyebrow}
                  disabled={!isPublisher}
                  onChange={(e) => updateSectionCopyField('guru', 'eyebrow', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="sc-guru-judul" className="block text-xs font-semibold text-slate-600 mb-1">Judul Section</label>
                <input
                  id="sc-guru-judul"
                  type="text"
                  value={formData.sectionCopy.guru.judul}
                  disabled={!isPublisher}
                  onChange={(e) => updateSectionCopyField('guru', 'judul', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Fasilitas</h3>
              <div>
                <label htmlFor="sc-fas-judul" className="block text-xs font-semibold text-slate-600 mb-1">Judul Section</label>
                <input
                  id="sc-fas-judul"
                  type="text"
                  value={formData.sectionCopy.fasilitas.judul}
                  disabled={!isPublisher}
                  onChange={(e) => updateSectionCopyField('fasilitas', 'judul', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="sc-fas-desc" className="block text-xs font-semibold text-slate-600 mb-1">Deskripsi Pengantar</label>
                <input
                  id="sc-fas-desc"
                  type="text"
                  value={formData.sectionCopy.fasilitas.deskripsi}
                  disabled={!isPublisher}
                  onChange={(e) => updateSectionCopyField('fasilitas', 'deskripsi', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Ekskul Akademik</h3>
              <div>
                <label htmlFor="sc-ak-eyebrow" className="block text-xs font-semibold text-slate-600 mb-1">Eyebrow</label>
                <input
                  id="sc-ak-eyebrow"
                  type="text"
                  value={formData.sectionCopy.ekskulAkademik.eyebrow}
                  disabled={!isPublisher}
                  onChange={(e) => updateSectionCopyField('ekskulAkademik', 'eyebrow', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="sc-ak-judul" className="block text-xs font-semibold text-slate-600 mb-1">Judul Section</label>
                <input
                  id="sc-ak-judul"
                  type="text"
                  value={formData.sectionCopy.ekskulAkademik.judul}
                  disabled={!isPublisher}
                  onChange={(e) => updateSectionCopyField('ekskulAkademik', 'judul', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Ekskul Non-Akademik</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sc-na-eyebrow" className="block text-xs font-semibold text-slate-600 mb-1">Eyebrow</label>
                  <input
                    id="sc-na-eyebrow"
                    type="text"
                    value={formData.sectionCopy.ekskulNonAkademik.eyebrow}
                    disabled={!isPublisher}
                    onChange={(e) => updateSectionCopyField('ekskulNonAkademik', 'eyebrow', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label htmlFor="sc-na-watermark" className="block text-xs font-semibold text-slate-600 mb-1">Watermark Latar</label>
                  <input
                    id="sc-na-watermark"
                    type="text"
                    value={formData.sectionCopy.ekskulNonAkademik.watermark}
                    disabled={!isPublisher}
                    onChange={(e) => updateSectionCopyField('ekskulNonAkademik', 'watermark', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label htmlFor="sc-na-btn" className="block text-xs font-semibold text-slate-600 mb-1">Label Tombol Galeri</label>
                  <input
                    id="sc-na-btn"
                    type="text"
                    value={formData.sectionCopy.ekskulNonAkademik.buttonLabel}
                    disabled={!isPublisher}
                    onChange={(e) => updateSectionCopyField('ekskulNonAkademik', 'buttonLabel', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label htmlFor="sc-na-gal" className="block text-xs font-semibold text-slate-600 mb-1">Subjudul Galeri</label>
                  <input
                    id="sc-na-gal"
                    type="text"
                    value={formData.sectionCopy.ekskulNonAkademik.gallerySubtitle}
                    disabled={!isPublisher}
                    onChange={(e) => updateSectionCopyField('ekskulNonAkademik', 'gallerySubtitle', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Prestasi / Hall of Fame</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sc-pr-cover" className="block text-xs font-semibold text-slate-600 mb-1">Judul Sampul</label>
                  <input
                    id="sc-pr-cover"
                    type="text"
                    value={formData.sectionCopy.prestasi.coverTitle}
                    disabled={!isPublisher}
                    onChange={(e) => updateSectionCopyField('prestasi', 'coverTitle', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label htmlFor="sc-pr-ar" className="block text-xs font-semibold text-slate-600 mb-1">Kaligrafi Arab</label>
                  <input
                    id="sc-pr-ar"
                    type="text"
                    value={formData.sectionCopy.prestasi.arabicTitle}
                    disabled={!isPublisher}
                    onChange={(e) => updateSectionCopyField('prestasi', 'arabicTitle', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label htmlFor="sc-pr-sub" className="block text-xs font-semibold text-slate-600 mb-1">Subjudul Kitab</label>
                  <input
                    id="sc-pr-sub"
                    type="text"
                    value={formData.sectionCopy.prestasi.subtitle}
                    disabled={!isPublisher}
                    onChange={(e) => updateSectionCopyField('prestasi', 'subtitle', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label htmlFor="sc-pr-cs" className="block text-xs font-semibold text-slate-600 mb-1">Subjudul Penutup</label>
                  <input
                    id="sc-pr-cs"
                    type="text"
                    value={formData.sectionCopy.prestasi.closingSubtitle}
                    disabled={!isPublisher}
                    onChange={(e) => updateSectionCopyField('prestasi', 'closingSubtitle', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="sc-pr-quote" className="block text-xs font-semibold text-slate-600 mb-1">Kutipan Penutup</label>
                <input
                  id="sc-pr-quote"
                  type="text"
                  value={formData.sectionCopy.prestasi.closingQuote}
                  disabled={!isPublisher}
                  onChange={(e) => updateSectionCopyField('prestasi', 'closingQuote', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Berita &amp; Artikel</h3>
              <div>
                <label htmlFor="sc-art-judul" className="block text-xs font-semibold text-slate-600 mb-1">Judul Section</label>
                <input
                  id="sc-art-judul"
                  type="text"
                  value={formData.sectionCopy.artikel.judul}
                  disabled={!isPublisher}
                  onChange={(e) => updateSectionCopyField('artikel', 'judul', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="sc-art-cta" className="block text-xs font-semibold text-slate-600 mb-1">Label Tombol Section</label>
                <input
                  id="sc-art-cta"
                  type="text"
                  value={formData.sectionCopy.artikel.ctaLabel}
                  disabled={!isPublisher}
                  onChange={(e) => updateSectionCopyField('artikel', 'ctaLabel', e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Footer & Media Sosial */}
        <section
          aria-labelledby="heading-footer-sosmed"
          className="bg-white rounded-[24px] border border-slate-200 p-6 shadow-sm space-y-5"
        >
          <div>
            <h2 id="heading-footer-sosmed" className="text-lg font-bold text-slate-900">
              5. Footer &amp; Media Sosial Resmi
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Kosongkan tautan media sosial yang belum aktif agar tidak ditampilkan di kaki halaman.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="fc-headline" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Tajuk Besar Footer
              </label>
              <input
                id="fc-headline"
                type="text"
                value={formData.footerConfig.bigHeadline}
                disabled={!isPublisher}
                onChange={(e) => updateFooterField('bigHeadline', e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label htmlFor="fc-wa" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                WhatsApp Footer (628... / opsional)
              </label>
              <input
                id="fc-wa"
                type="text"
                value={formData.footerConfig.whatsapp}
                disabled={!isPublisher}
                onChange={(e) => updateFooterField('whatsapp', e.target.value.replace(/\D/g, ''))}
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm font-mono text-slate-900 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label htmlFor="fc-copy" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Teks Hak Cipta (opsional)
              </label>
              <input
                id="fc-copy"
                type="text"
                value={formData.footerConfig.copyrightText}
                disabled={!isPublisher}
                onChange={(e) => updateFooterField('copyrightText', e.target.value)}
                placeholder="Kosongkan untuk format tahun otomatis"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label htmlFor="fc-suffix" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Tambahan Kalimat Profil Footer (opsional)
            </label>
            <input
              id="fc-suffix"
              type="text"
              value={formData.footerConfig.taglineSuffix}
              disabled={!isPublisher}
              onChange={(e) => updateFooterField('taglineSuffix', e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="fc-ig" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Instagram (https://...)</label>
              <input
                id="fc-ig"
                type="url"
                value={formData.footerConfig.instagramUrl}
                disabled={!isPublisher}
                onChange={(e) => updateFooterField('instagramUrl', e.target.value)}
                placeholder="https://instagram.com/..."
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label htmlFor="fc-yt" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">YouTube (https://...)</label>
              <input
                id="fc-yt"
                type="url"
                value={formData.footerConfig.youtubeUrl}
                disabled={!isPublisher}
                onChange={(e) => updateFooterField('youtubeUrl', e.target.value)}
                placeholder="https://youtube.com/..."
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label htmlFor="fc-fb" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Facebook (https://...)</label>
              <input
                id="fc-fb"
                type="url"
                value={formData.footerConfig.facebookUrl}
                disabled={!isPublisher}
                onChange={(e) => updateFooterField('facebookUrl', e.target.value)}
                placeholder="https://facebook.com/..."
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label htmlFor="fc-tt" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">TikTok (https://...)</label>
              <input
                id="fc-tt"
                type="url"
                value={formData.footerConfig.tiktokUrl}
                disabled={!isPublisher}
                onChange={(e) => updateFooterField('tiktokUrl', e.target.value)}
                placeholder="https://tiktok.com/@..."
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 disabled:bg-slate-50"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
