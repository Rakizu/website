import { NextResponse, type NextRequest } from 'next/server';
import { requireSessionRole } from '@/lib/auth/session';
import { listCmsMediaAssets } from '@/lib/cms/media-repository';

export async function GET(request: NextRequest) {
  const auth = await requireSessionRole(
    ['publisher', 'writer'],
    'Akses pustaka media Studio ditolak.',
    request
  );
  if (!auth.ok) return auth.response;

  try {
    const searchParams = request.nextUrl.searchParams;
    const domain = searchParams.get('domain');
    const q = searchParams.get('q');
    const rawLimit = Number(searchParams.get('limit') || '48');
    const limit = Number.isFinite(rawLimit) ? rawLimit : 48;

    const result = await listCmsMediaAssets({
      role: auth.role,
      domain,
      search: q,
      limit,
    });

    return NextResponse.json({
      success: true,
      role: auth.role,
      tableReady: result.tableReady,
      data: result.items,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Gagal memuat daftar media dari pustaka CMS.',
      },
      { status: 500 }
    );
  }
}
