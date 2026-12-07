'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { CmsPhotoUploadField } from '@/components/admin/photo-studio/CmsPhotoUploadField';

export default function AdminGuruEditor() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  const isNew = id === 'new';

  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    nama: '',
    mapel: '',
    quote: '',
    image: ''
  });

  const fetchGuru = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/guru/${id}`);
      const json = await res.json();
      if (json.success) {
        setFormData(json.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!isNew) {
      fetchGuru();
    }
  }, [isNew, fetchGuru]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      const url = isNew ? '/api/guru' : `/api/guru/${id}`;
      const method = isNew ? 'POST' : 'PUT';
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      
      const json = await res.json();
      if (json.success) {
        router.push('/admin/guru');
      } else {
        alert(json.message);
      }
    } catch (e) {
      console.error(e);
      alert('Gagal menyimpan profil pendidik');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full flex-1 p-6 md:p-8 font-sans text-slate-900 max-w-[1200px] mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => router.push('/admin/guru')}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-white border border-slate-200 hover:bg-slate-50 transition-all shadow-sm"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          </button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {isNew ? 'Tambah Pendidik' : 'Edit Pendidik'}
            </h1>
            <p className="text-sm font-medium text-slate-500 mt-1">Konfigurasi profil dan kutipan inspiratif</p>
          </div>
        </div>

        <button 
          onClick={handleSave}
          disabled={isLoading}
          className="px-8 py-2.5 bg-blue-600 text-white text-[14px] font-bold tracking-wide rounded-full hover:bg-blue-700 transition-all shadow-[0_4px_12px_rgba(37,99,235,0.2)] disabled:opacity-50 flex items-center gap-2"
        >
          {isLoading ? (
            <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          )}
          Simpan Data
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Form Info */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-[24px] border border-slate-200/80 p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
              <svg className="text-slate-400" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              Informasi Dasar
            </h2>
            
            <div className="space-y-5">
              <div>
                <label className="block text-[13px] font-bold text-slate-600 mb-2 uppercase tracking-wider">Nama Lengkap & Gelar</label>
                <input 
                  type="text" name="nama" value={formData.nama} onChange={handleChange}
                  placeholder="Contoh: Ahmad Fadillah, S.Pd., M.Pd."
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-sm font-medium"
                />
              </div>

              <div>
                <label className="block text-[13px] font-bold text-slate-600 mb-2 uppercase tracking-wider">Mata Pelajaran / Jabatan</label>
                <input 
                  type="text" name="mapel" value={formData.mapel} onChange={handleChange}
                  placeholder="Contoh: Matematika & Tahfidz"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-sm font-medium"
                />
              </div>

              <div>
                <label className="block text-[13px] font-bold text-slate-600 mb-2 uppercase tracking-wider">Kutipan Inspiratif (Quote)</label>
                <textarea 
                  name="quote" value={formData.quote} onChange={handleChange} rows={4}
                  placeholder="Tulis kutipan gaya editorial di sini..."
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-sm font-medium resize-none leading-relaxed"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Photo Upload */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-[24px] border border-slate-200/80 p-6 shadow-sm h-full flex flex-col">
            <h2 className="text-lg font-bold text-slate-800 mb-2 flex items-center gap-2">
              <svg className="text-slate-400" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
              Foto Pendidik
            </h2>
            <p className="text-xs font-medium text-slate-500 mb-6">Unggah foto beresolusi tinggi dengan rasio potrait (3:4).</p>

            <CmsPhotoUploadField
              value={formData.image}
              onChange={(url) => setFormData((prev) => ({ ...prev, image: url }))}
              domain="guru"
              entitySlug={formData.nama || id || 'pendidik'}
              aspectClass="aspect-[3/4]"
              emptyLabel="Pilih atau Edit Foto Pendidik"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
