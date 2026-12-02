import React from 'react';

export default function AdminStudioLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat halaman Studio CMS"
      className="w-full flex-1 px-4 sm:px-6 lg:px-8 py-6 md:py-8 bg-[#FAFAFA]"
    >
      <div className="max-w-[1200px] mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-56 rounded-lg bg-slate-200 animate-pulse" />
            <div className="h-4 w-80 max-w-full rounded-md bg-slate-200/70 animate-pulse" />
          </div>
          <div className="h-11 w-32 rounded-xl bg-slate-200 animate-pulse" />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="h-11 w-full max-w-sm rounded-xl bg-slate-100 animate-pulse" />
          <div className="space-y-3 pt-2">
            <div className="h-14 w-full rounded-xl bg-slate-100 animate-pulse" />
            <div className="h-14 w-full rounded-xl bg-slate-100 animate-pulse" />
            <div className="h-14 w-full rounded-xl bg-slate-100 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
