import React from 'react';
import { SpmbCheckStatusClient } from '@/components/spmb/SpmbCheckStatusClient';

export default async function SpmbCheckStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ no?: string }>;
}) {
  const sp = await searchParams;
  return <SpmbCheckStatusClient initialRegNo={typeof sp.no === 'string' ? sp.no : ''} />;
}
