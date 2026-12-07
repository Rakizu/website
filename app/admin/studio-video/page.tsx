import React from 'react';
import { redirect } from 'next/navigation';
import { getCmsSession } from '@/lib/auth/session';
import { StandaloneExcatClient } from '@/components/admin/excat/StandaloneExcatClient';

export const dynamic = 'force-dynamic';

export default async function AdminStudioVideoPage() {
  const session = await getCmsSession();
  if (!session) {
    redirect('/admin/login');
  }

  return <StandaloneExcatClient />;
}
