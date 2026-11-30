import React from 'react';
import { cookies } from 'next/headers';
import { getIdentitasData } from '@/lib/cms/identitas';
import { IdentitasStudioClient } from '@/components/admin/IdentitasStudioClient';

export const dynamic = 'force-dynamic';

export default async function AdminIdentitasPage() {
  const cookieStore = await cookies();
  const sessionRole = cookieStore.get('tj_session')?.value;
  const userRole = sessionRole === 'publisher' ? 'publisher' : 'writer';
  const initialData = getIdentitasData();

  return <IdentitasStudioClient initialData={initialData} userRole={userRole} />;
}
