import React from 'react';
import { redirect } from 'next/navigation';
import { getCmsSession } from '@/lib/auth/session';
import { StandalonePhotoStudioClient } from '@/components/admin/photo-studio/StandalonePhotoStudioClient';

export const dynamic = 'force-dynamic';

export default async function AdminStudioFotoPage() {
  const session = await getCmsSession();
  if (!session) {
    redirect('/admin/login');
  }

  return <StandalonePhotoStudioClient role={session.role} />;
}
