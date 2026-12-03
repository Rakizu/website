import type { Metadata } from 'next';
import React from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { isSpmbHost } from '@/lib/site-urls';
import { PanitiaConsoleClient } from '@/components/spmb/panitia/PanitiaConsoleClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default async function PanitiaPage() {
  const [auth, headerStore] = await Promise.all([
    requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']),
    headers(),
  ]);
  const host = headerStore.get('x-forwarded-host') || headerStore.get('host');
  const onSpmbHost = headerStore.get('x-spmb-host') === '1' || isSpmbHost(host);

  if (!auth.ok) {
    redirect(onSpmbHost ? '/panitia/login' : '/spmb/panitia/login');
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
