import React from 'react';
import { SpmbVerifyQrClient } from '@/components/spmb/SpmbVerifyQrClient';

export default async function SpmbVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ scan?: string }>;
}) {
  const sp = await searchParams;
  const scanToken = typeof sp.scan === 'string' ? sp.scan : '';
  return <SpmbVerifyQrClient key={scanToken} scanToken={scanToken} />;
}
