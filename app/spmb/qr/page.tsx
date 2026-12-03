import type { Metadata } from 'next';
import React from 'react';
import { headers } from 'next/headers';
import { getPublicSpmbSummary } from '@/lib/spmb/public-summary';
import { getRootDomain, isSpmbHost, stripPort } from '@/lib/site-urls';
import { SpmbQrLandingClient } from '@/components/spmb/SpmbQrLandingClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const spmb = await getPublicSpmbSummary().catch(() => null);
  const schoolName = spmb?.schoolSettings.nama_sekolah || 'SMP IT Thoriqul Jannah';
  const yearCode = spmb?.activeYearCode || '2027/2028';
  return {
    title: `QR Link Pendaftaran SPMB - ${schoolName} ${yearCode}`,
    description: `Pindai QR Code resmi berlogo ${schoolName} untuk langsung menuju portal pendaftaran SPMB ${yearCode}.`,
  };
}

export default async function SpmbQrPage() {
  const [spmb, headerStore] = await Promise.all([getPublicSpmbSummary(), headers()]);
  const host = headerStore.get('x-forwarded-host') || headerStore.get('host') || '';
  const protoHeader = headerStore.get('x-forwarded-proto');
  const hostname = stripPort(host);
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === 'spmb.localhost';
  const proto = protoHeader || (isLocal ? 'http' : 'https');

  const rootDomain = getRootDomain();
  const canonicalTargetUrl = `https://spmb.${rootDomain}`;
  const displayHostLabel = `spmb.${rootDomain}`;

  let liveTargetUrl = canonicalTargetUrl;
  if (host) {
    if (isSpmbHost(host)) {
      liveTargetUrl = `${proto}://${host}`;
    } else if (isLocal) {
      liveTargetUrl = `${proto}://${host}/spmb`;
    }
  }

  return (
    <SpmbQrLandingClient
      spmb={spmb}
      liveTargetUrl={liveTargetUrl}
      canonicalTargetUrl={canonicalTargetUrl}
      displayHostLabel={displayHostLabel}
    />
  );
}
