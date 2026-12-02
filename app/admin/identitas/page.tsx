import React from 'react';
import { getCmsSession } from '@/lib/auth/session';
import { getIdentitasData } from '@/lib/cms/identitas';
import { IdentitasStudioClient } from '@/components/admin/IdentitasStudioClient';

export const dynamic = 'force-dynamic';

export default async function AdminIdentitasPage() {
  const [session, initialData] = await Promise.all([getCmsSession(), getIdentitasData()]);
  const userRole = session?.role === 'publisher' ? 'publisher' : 'writer';

  return <IdentitasStudioClient initialData={initialData} userRole={userRole} />;
}
