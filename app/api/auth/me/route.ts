import { NextResponse } from 'next/server';
import { getCmsSession } from '@/lib/auth/session';

export async function GET(request: Request) {
  const session = await getCmsSession(request);
  if (!session) {
    return NextResponse.json({ success: false, role: 'guest' }, { status: 401 });
  }

  return NextResponse.json(
    {
      success: true,
      userId: session.userId,
      role: session.role,
      email: session.email,
      username: session.username,
      fullName: session.fullName,
      title: session.title,
      waNumber: session.waNumber,
      hasSpmbAccess: session.hasSpmbAccess,
    },
    { status: 200 }
  );
}
