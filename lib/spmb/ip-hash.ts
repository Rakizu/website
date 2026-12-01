import crypto from 'crypto';
import type { NextRequest } from 'next/server';

/**
 * Computes a one-way HMAC-SHA256 hash of the client IP for immutable `spmb_audit_logs`.
 */
export function computeRequestIpHash(request: NextRequest | Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const clientIp = forwarded?.split(',')[0]?.trim() || realIp?.trim() || '127.0.0.1';

  const secret =
    process.env.SPMB_IP_HASH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'spmb-dev-fallback-secret';

  return crypto.createHmac('sha256', secret).update(clientIp).digest('hex').slice(0, 32);
}
