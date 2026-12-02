import type { Metadata } from 'next';
import React from 'react';
import { redirect } from 'next/navigation';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { PanitiaConsoleClient } from '@/components/spmb/panitia/PanitiaConsoleClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default async function PanitiaPage() {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
  if (!auth.ok) {
    redirect('/spmb/panitia/login');
  }

  return (
    <PanitiaConsoleClient
      initialActor={{
        userId: auth.userId,
        role: auth.role,
        profile: auth.profile,
      }}
    />
  );
}
