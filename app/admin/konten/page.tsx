import React from 'react';
import { getCmsSession } from '@/lib/auth/session';
import { getKontenData } from '@/lib/cms/konten';
import { KontenStudioClient } from '@/components/admin/KontenStudioClient';

export const dynamic = 'force-dynamic';

export default async function AdminKontenPage() {
  const [session, initialData] = await Promise.all([getCmsSession(), getKontenData()]);
  const userRole = session?.role === 'publisher' ? 'publisher' : 'writer';

  return <KontenStudioClient initialData={initialData} userRole={userRole} />;
}
