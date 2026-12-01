import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export type SessionRole = 'publisher' | 'writer';

export type SessionAuthResult =
  | { ok: true; role: SessionRole }
  | { ok: false; response: NextResponse };

/**
 * Verifies the `tj_session` cookie and checks whether the active role
 * is authorized for the requested CMS mutation endpoint.
 */
export async function requireSessionRole(
  allowedRoles: SessionRole[],
  forbiddenMessage = 'Hanya akun Publisher (Admin) yang dapat mengubah data ini.'
): Promise<SessionAuthResult> {
  const cookieStore = await cookies();
  const rawRole = cookieStore.get('tj_session')?.value;

  if (rawRole !== 'publisher' && rawRole !== 'writer') {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'Autentikasi diperlukan.' },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(rawRole)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: forbiddenMessage },
        { status: 403 }
      ),
    };
  }

  return { ok: true, role: rawRole };
}
