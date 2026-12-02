import type { Metadata } from 'next';
import React from 'react';
import { PanitiaLoginClient } from '@/components/spmb/panitia/PanitiaLoginClient';

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default function PanitiaLoginPage() {
  return <PanitiaLoginClient />;
}
