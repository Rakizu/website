import { NextResponse } from 'next/server';
import { getCmsSession } from '@/lib/auth/session';

export async function GET() {
  const session = await getCmsSession();
  if (!session) {
    return NextResponse.json({ success: false, role: 'guest' }, { status: 401 });
  }

  return NextResponse.json(
    { success: true, role: session.role, email: session.email },
    { status: 200 }
  );
}
