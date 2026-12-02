import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import {
  deleteCmsFacility,
  getCmsFacilityById,
  updateCmsFacility,
} from '@/lib/cms/repository';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const facility = await getCmsFacilityById(id);
    if (!facility) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: facility });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed' }, { status: 500 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(['publisher']);
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
    }

    const updated = await updateCmsFacility(id, {
      nama: typeof body.nama === 'string' ? body.nama.trim() : undefined,
      deskripsi: typeof body.deskripsi === 'string' ? body.deskripsi.trim() : undefined,
      image: typeof body.image === 'string' ? body.image.trim() : undefined,
    });

    if (!updated) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, data: updated });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(['publisher']);
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const deleted = await deleteCmsFacility(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed' }, { status: 500 });
  }
}
