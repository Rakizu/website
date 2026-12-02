import React from 'react';
import { redirect } from 'next/navigation';
import { getCmsSession } from '@/lib/auth/session';
import { TeamManagementClient } from '@/components/admin/TeamManagementClient';

export const dynamic = 'force-dynamic';

export default async function AdminTeamPage() {
  const session = await getCmsSession();
  if (!session) {
    redirect('/admin/login');
  }
  if (session.role !== 'publisher') {
    redirect('/admin/artikel');
  }

  return <TeamManagementClient currentUserId={session.userId} />;
}
