import React from 'react';
import { redirect } from 'next/navigation';
import { getCmsSession } from '@/lib/auth/session';
import { PanduanClient } from '@/components/admin/PanduanClient';

export const dynamic = 'force-dynamic';

export default async function AdminPanduanPage() {
  const session = await getCmsSession();
  if (!session) {
    redirect('/admin/login');
  }

  return (
    <PanduanClient
      userId={session.userId}
      role={session.role}
      hasSpmbAccess={session.hasSpmbAccess}
    />
  );
}
