import React from 'react';
import { cookies } from 'next/headers';
import { getKontenData } from '@/lib/cms/konten';
import { KontenStudioClient } from '@/components/admin/KontenStudioClient';

export const dynamic = 'force-dynamic';

export default async function AdminKontenPage() {
  const cookieStore = await cookies();
  const sessionRole = cookieStore.get('tj_session')?.value;
  const userRole = sessionRole === 'publisher' ? 'publisher' : 'writer';
  const initialData = getKontenData();

  return <KontenStudioClient initialData={initialData} userRole={userRole} />;
}
