import type { Metadata } from 'next';
import React from 'react';
import { getCmsSession } from '@/lib/auth/session';
import { AdminHeaderNav } from '@/components/admin/AdminHeaderNav';
import { AdminOnboarding } from '@/components/onboarding/AdminOnboarding';

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getCmsSession();
  const isWriter = session?.role === 'writer';
  const roleLabel = isWriter ? 'Writer (Penulis)' : 'Publisher (Admin)';

  return (
    <div className="relative w-full min-h-[100dvh] z-[2000] bg-[#FAFAFA] text-slate-900 flex flex-col items-center">
      {session ? (
        <header
          id="admin-global-header"
          className="sticky top-0 w-full px-3 sm:px-5 lg:px-6 py-2.5 bg-white border-b border-slate-200 shadow-[0_4px_20px_rgba(15,23,42,0.03)] z-50"
        >
          <div className="max-w-[1400px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
            <div className="flex items-center justify-between lg:justify-start gap-3">
              <div className="flex items-center gap-2.5 md:gap-4">
                <div className="flex items-center gap-2 pr-2.5 md:pr-4 border-r border-slate-200">
                  <div className="w-8 h-8 rounded-full bg-slate-900 flex items-center justify-center shadow-sm">
                    <span className="font-heading font-bold text-xs text-white tracking-widest leading-none">
                      TJ
                    </span>
                  </div>
                  <span className="font-sans font-bold text-sm tracking-tight text-slate-900">
                    Studio
                  </span>
                </div>

                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-full min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isWriter ? 'bg-blue-600' : 'bg-emerald-600'
                    }`}
                  />
                  <span className="text-[11px] font-semibold text-slate-700 tracking-wide whitespace-nowrap">
                    {roleLabel}
                  </span>
                  {session.fullName ? (
                    <>
                      <span aria-hidden="true" className="hidden sm:inline text-slate-400">
                        ·
                      </span>
                      <span className="hidden sm:inline text-[11px] font-medium text-slate-600 truncate max-w-[160px]">
                        {session.fullName}
                      </span>
                    </>
                  ) : null}
                </div>
              </div>

              <form action="/api/auth/logout" method="POST" className="m-0 p-0 lg:hidden">
                <button
                  type="submit"
                  className="min-h-12 px-4 rounded-full text-xs font-bold text-slate-700 border border-slate-200 hover:text-white hover:bg-red-600 hover:border-red-600 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
                >
                  Keluar
                </button>
              </form>
            </div>

            <div className="flex items-center justify-end gap-2 lg:gap-3 min-w-0">
              <AdminHeaderNav role={session.role} hasSpmbAccess={session.hasSpmbAccess} />

              <div className="w-px h-5 bg-slate-200 hidden lg:block" aria-hidden="true" />
              <form action="/api/auth/logout" method="POST" className="m-0 p-0 hidden lg:block">
                <button
                  type="submit"
                  className="min-h-12 px-4 rounded-full text-xs font-bold text-slate-700 border border-slate-200 hover:text-white hover:bg-red-600 hover:border-red-600 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2"
                >
                  Keluar
                </button>
              </form>
            </div>
          </div>
        </header>
      ) : null}

      <main className="flex-1 flex flex-col relative w-full z-10 selection:bg-blue-100 selection:text-slate-900">
        {children}
      </main>

      {session ? (
        <AdminOnboarding
          userId={session.userId}
          role={session.role}
          fullName={session.fullName}
        />
      ) : null}
    </div>
  );
}
