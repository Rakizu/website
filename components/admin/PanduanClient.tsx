'use client';

import React from 'react';
import { ArrowUpRight, PlayCircle } from 'lucide-react';
import { CMS_GUIDE_SECTIONS } from '@/lib/guides/cms-guide';

interface PanduanClientProps {
  userId: string;
  role: 'publisher' | 'writer';
  hasSpmbAccess: boolean;
}

/**
 * Role-filtered internal CMS & SPMB operations guide page.
 */
export function PanduanClient({ userId, role, hasSpmbAccess }: PanduanClientProps) {
  const visibleSections = CMS_GUIDE_SECTIONS.filter(
    (section) => section.audience === 'all' || role === 'publisher'
  );

  const handleReplayTour = () => {
    try {
      window.localStorage.removeItem(`tj_onboarding_v1:cms:${userId}`);
    } catch {
      // Abaikan jika localStorage dibatasi.
    }
    window.dispatchEvent(new CustomEvent('tj-replay-admin-tour'));
  };

  return (
    <div className="w-full flex-1 p-5 sm:p-6 md:p-8 font-sans text-slate-900 max-w-[1280px] mx-auto">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="max-w-2xl space-y-2 text-left">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
            Dokumentasi Operasional · {role === 'writer' ? 'Mode Penulis' : 'Mode Publisher'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Panduan Pengelolaan CMS &amp; SPMB
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Rujukan ringkas bagi operator dan tim redaksi untuk memperbarui isi website publik,
            mengunggah foto ke Cloudinary, serta menjaga keselarasan data pendaftaran siswa baru.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleReplayTour}
            className="min-h-11 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
          >
            <PlayCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Lihat Tur Pengenalan Lagi</span>
          </button>

          {hasSpmbAccess ? (
            <a
              href="/spmb/panitia"
              className="min-h-11 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
            >
              <span>Buka Portal Panitia SPMB</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside
          aria-label="Daftar isi panduan"
          className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 bg-white border border-slate-200 rounded-xl p-4"
        >
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-2 mb-2">
            Daftar Bahasan
          </h2>
          <nav className="flex flex-col gap-1">
            {visibleSections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="min-h-11 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 flex items-center text-left transition-colors focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {section.title}
              </a>
            ))}
          </nav>
        </aside>

        <div className="lg:col-span-8 xl:col-span-9 space-y-5">
          {visibleSections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 text-left"
            >
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">{section.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{section.summary}</p>

              {section.bullets && section.bullets.length > 0 ? (
                <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed list-disc pl-5">
                  {section.bullets.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              ) : null}

              {section.table ? (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                        <th className="px-4 py-3">{section.table.headers[0]}</th>
                        <th className="px-4 py-3">{section.table.headers[1]}</th>
                        <th className="px-4 py-3">{section.table.headers[2]}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {section.table.rows.map((row) => (
                        <tr key={row.route + row.area} className="align-top">
                          <td className="px-4 py-3 font-semibold text-slate-900 min-w-[200px]">
                            {row.area}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-blue-700 whitespace-nowrap">
                            {row.route}
                          </td>
                          <td className="px-4 py-3 text-slate-600 min-w-[260px]">{row.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
