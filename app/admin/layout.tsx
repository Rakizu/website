import type { Metadata } from 'next';
import React from 'react';
import { getCmsSession } from '@/lib/auth/session';
import { AdminShell } from '@/components/admin/nav/AdminShell';
import { AdminOnboarding } from '@/components/onboarding/AdminOnboarding';

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getCmsSession();

  return (
    <div className="relative w-full min-h-[100dvh] z-[2000] bg-[#F8F7F4] text-[#141D33] flex flex-col">
      {session ? (
        <>
          <AdminShell
            role={session.role}
            fullName={session.fullName}
            hasSpmbAccess={session.hasSpmbAccess}
          >
            {children}
          </AdminShell>
          <AdminOnboarding
            userId={session.userId}
            role={session.role}
            fullName={session.fullName}
          />
        </>
      ) : (
        <main className="flex-1 flex flex-col relative w-full z-10 selection:bg-blue-100 selection:text-slate-900">
          {children}
        </main>
      )}
    </div>
  );
}
