export const SPMB_BUCKET = 'spmb-private';
export const SPMB_MAX_FILE_BYTES = 4_194_304;
export const SPMB_SIGNED_URL_TTL_SEC = 300;

export const SPMB_ALLOWED_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export type SpmbAllowedMime = (typeof SPMB_ALLOWED_MIMES)[number];

export const SPMB_STANDARD_CODES = {
  PAS_FOTO_3X4: '01_PAS_FOTO_3X4',
  AKTA_KELAHIRAN: '02_AKTA_KELAHIRAN',
  KARTU_KELUARGA: '03_KARTU_KELUARGA',
  KTP_ORTU_WALI: '04_KTP_ORTU_WALI',
  SKL_IJAZAH: '05_SKL_IJAZAH',
  SERTIFIKAT_PRESTASI: '06_SERTIFIKAT_PRESTASI',
  BUKTI_TRANSFER: '07_BUKTI_TRANSFER',
  TTD_ORTU: '08_TTD_ORTU',
  TTD_SISWA: '09_TTD_SISWA',
  FORMULIR_F4: '99_FORMULIR_F4',
} as const;

export type SpmbUploadKind = keyof typeof SPMB_STANDARD_CODES;
export type SpmbDocKey =
  | 'PAS_FOTO_3X4'
  | 'AKTA_KELAHIRAN'
  | 'KARTU_KELUARGA'
  | 'KTP_ORTU_WALI'
  | 'SKL_IJAZAH'
  | 'SERTIFIKAT_PRESTASI';

export function sanitizeRegistrantName(fullName: string): string {
  const cleaned = String(fullName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);

  return cleaned || 'PENDAFTAR';
}

export function buildFolderPrefix(
  academicYearCode: string,
  registrationNo: string,
  fullName: string
): string {
  const yearSlug = String(academicYearCode || '2027-2028').trim().replace(/\//g, '-');
  const regSlug = String(registrationNo || '').trim().replace(/\//g, '_');
  return `${yearSlug}/${regSlug}__${sanitizeRegistrantName(fullName)}`;
}

export function resolveAllowedMime(mime: string): SpmbAllowedMime | null {
  const normalized = String(mime || '').toLowerCase().trim();
  if (normalized === 'image/jpg') return 'image/jpeg';
  if ((SPMB_ALLOWED_MIMES as readonly string[]).includes(normalized)) {
    return normalized as SpmbAllowedMime;
  }
  return null;
}

export function extensionFromMime(mime: SpmbAllowedMime): string {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'application/pdf':
      return 'pdf';
  }
}

export function buildVersionedObjectPath(
  folderPrefix: string,
  kind: SpmbUploadKind,
  version: number,
  mime: SpmbAllowedMime
): { objectPath: string; fileName: string; standardCode: string } {
  const safeVersion = Math.max(1, Math.floor(version));
  const standardCode = SPMB_STANDARD_CODES[kind];
  const ext = kind === 'FORMULIR_F4' ? 'pdf' : extensionFromMime(mime);
  const fileName = `${standardCode}__v${safeVersion}.${ext}`;
  return {
    standardCode,
    fileName,
    objectPath: `${folderPrefix}/${fileName}`,
  };
}

/**
 * Verifies uploaded object magic bytes against its declared MIME type to block spoofed binaries.
 */
export function verifyFileMagicBytes(bytes: Uint8Array, mime: SpmbAllowedMime): boolean {
  if (bytes.length < 4) return false;
  if (mime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mime === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  if (mime === 'application/pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  }
  return false;
}
