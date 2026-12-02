import React from 'react';
import { redirect } from 'next/navigation';
import { getCmsSession } from '@/lib/auth/session';
import { getIdentitasData } from '@/lib/cms/identitas';
import { IdentitasStudioClient } from '@/components/admin/IdentitasStudioClient';

export const dynamic = 'force-dynamic';

export default async function AdminIdentitasPage() {
  const session = await getCmsSession();
  if (!session) {
    redirect('/admin/login');
  }

  const initialData = await getIdentitasData();
  return <IdentitasStudioClient initialData={initialData} userRole={session.role} />;
}
