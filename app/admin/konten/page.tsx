import React from 'react';
import { redirect } from 'next/navigation';
import { getCmsSession } from '@/lib/auth/session';
import { getKontenData } from '@/lib/cms/konten';
import { KontenStudioClient } from '@/components/admin/KontenStudioClient';

export const dynamic = 'force-dynamic';

export default async function AdminKontenPage() {
  const session = await getCmsSession();
  if (!session) {
    redirect('/admin/login');
  }

  const initialData = await getKontenData();
  return <KontenStudioClient initialData={initialData} userRole={session.role} />;
}
