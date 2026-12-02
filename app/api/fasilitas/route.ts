import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { createCmsFacility, listCmsFacilities } from '@/lib/cms/repository';

export async function GET() {
  try {
    const facilities = await listCmsFacilities();
    return NextResponse.json({ success: true, data: facilities });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to read data' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSessionRole(['publisher']);
    if (!auth.ok) return auth.response;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ success: false, error: 'Payload tidak valid' }, { status: 400 });
    }

    const created = await createCmsFacility({
      id: `f${Date.now()}`,
      nama: typeof body.nama === 'string' ? body.nama.trim() : '',
      deskripsi: typeof body.deskripsi === 'string' ? body.deskripsi.trim() : '',
      image: typeof body.image === 'string' ? body.image.trim() : '',
    });

    revalidatePath('/');
    return NextResponse.json({ success: true, data: created });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to create facility' },
      { status: 500 }
    );
  }
}
