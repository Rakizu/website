import { toIntlWaPhone } from '@/lib/spmb/constants';

export const DEFAULT_SCHOOL_EMAIL_DOMAIN = 'smpit-thoriquljannah.sch.id';

const PASSWORD_ALPHABET_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const PASSWORD_ALPHABET_LOWER = 'abcdefghijkmnpqrstuvwxyz';
const PASSWORD_ALPHABET_DIGIT = '23456789';
const PASSWORD_ALPHABET_ALL =
  PASSWORD_ALPHABET_UPPER + PASSWORD_ALPHABET_LOWER + PASSWORD_ALPHABET_DIGIT;

/**
 * Normalizes a free-text username into a lowercase ASCII identifier compatible with staff profiles.
 */
export function normalizeStaffUsername(raw: string | null | undefined, fallback = 'staf'): string {
  const cleaned = String(raw || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 40)
    .replace(/[._-]+$/g, '');

  if (cleaned.length >= 3) return cleaned;
  if (cleaned.length > 0) return `${cleaned}-tj`.slice(0, 40);
  return fallback;
}

/**
 * Resolves a default school email address from a username when explicit email is omitted.
 */
export function buildDefaultStaffEmail(
  usernameOrName: string,
  domain = DEFAULT_SCHOOL_EMAIL_DOMAIN
): string {
  const slug = normalizeStaffUsername(usernameOrName, 'staf');
  return `${slug}@${domain}`;
}

/**
 * Generates an unbiased readable password using Web/Node CSPRNG without ambiguous characters.
 */
export function generateReadableStaffPassword(length = 12): string {
  const targetLen = Math.max(8, Math.min(32, length));
  const pickChar = (alphabet: string): string => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return alphabet[arr[0] % alphabet.length];
  };

  const chars = [
    pickChar(PASSWORD_ALPHABET_UPPER),
    pickChar(PASSWORD_ALPHABET_LOWER),
    pickChar(PASSWORD_ALPHABET_DIGIT),
  ];

  while (chars.length < targetLen) {
    chars.push(pickChar(PASSWORD_ALPHABET_ALL));
  }

  // Fisher-Yates shuffle to avoid predictable prefix positions.
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

/**
 * Formats a clean one-click WhatsApp credential dispatch link with login route and access info.
 */
export function buildStaffWhatsAppCredentialUrl(params: {
  waNumber: string;
  fullName: string;
  username: string;
  email: string;
  password: string;
  roleSummary: string;
  loginUrl: string;
}): string | null {
  const intlPhone = toIntlWaPhone(params.waNumber);
  if (!intlPhone || intlPhone.length < 10) {
    return null;
  }

  const lines = [
    `Assalamu'alaikum Bapak/Ibu ${params.fullName},`,
    '',
    'Berikut akses akun internal Portal SMP IT Thoriqul Jannah:',
    `- Halaman Login: ${params.loginUrl}`,
    `- Username: ${params.username}`,
    `- Email: ${params.email}`,
    `- Kata Sandi: ${params.password}`,
    `- Peran Aktif: ${params.roleSummary}`,
    '',
    'Demi keamanan, segera ganti kata sandi melalui menu Profil Saya setelah berhasil masuk.',
  ];

  return `https://wa.me/${intlPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export type CmsNavRole = 'publisher' | 'writer';

export interface AdminNavItem {
  href: string;
  label: string;
}

const PUBLISHER_CMS_ITEMS: readonly AdminNavItem[] = [
  { href: '/admin/artikel', label: 'Artikel' },
  { href: '/admin/ekskul', label: 'Ekskul' },
  { href: '/admin/prestasi', label: 'Prestasi' },
  { href: '/admin/guru', label: 'Pendidik' },
  { href: '/admin/fasilitas', label: 'Fasilitas' },
  { href: '/admin/identitas', label: 'Identitas' },
  { href: '/admin/konten', label: 'Konten' },
  { href: '/admin/studio-foto', label: 'Studio Foto' },
  { href: '/admin/tim', label: 'Tim & Akun' },
  { href: '/admin/profil', label: 'Profil Saya' },
  { href: '/admin/panduan', label: 'Panduan' },
];

const WRITER_CMS_ITEMS: readonly AdminNavItem[] = [
  { href: '/admin/artikel', label: 'Artikel' },
  { href: '/admin/studio-foto', label: 'Studio Foto' },
  { href: '/admin/profil', label: 'Profil Saya' },
  { href: '/admin/panduan', label: 'Panduan' },
];

/**
 * Returns header navigation tabs permitted for the active Studio role.
 */
export function getAdminNavItems(role: CmsNavRole, hasSpmbAccess = false): AdminNavItem[] {
  if (role === 'writer') {
    return [...WRITER_CMS_ITEMS];
  }

  return hasSpmbAccess
    ? [...PUBLISHER_CMS_ITEMS, { href: '/spmb/panitia', label: 'Portal SPMB' }]
    : [...PUBLISHER_CMS_ITEMS];
}
