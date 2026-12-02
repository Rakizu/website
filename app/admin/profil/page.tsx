import React from 'react';
import { redirect } from 'next/navigation';
import { getCmsSession } from '@/lib/auth/session';
import { StaffProfileClient } from '@/components/admin/StaffProfileClient';

export const dynamic = 'force-dynamic';

export default async function AdminProfilePage() {
  const session = await getCmsSession();
  if (!session) {
    redirect('/admin/login');
  }

  return (
    <StaffProfileClient
      initialProfile={{
        userId: session.userId,
        email: session.email,
        username: session.username,
        fullName: session.fullName,
        title: session.title,
        waNumber: session.waNumber,
        role: session.role,
        hasSpmbAccess: session.hasSpmbAccess,
      }}
    />
  );
}
