'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock3, Info, XCircle } from 'lucide-react';
import {
  BADGE_TONE_CLASSES,
  type BadgeTone,
  type SpmbRegistrantBundle,
} from '@/lib/spmb/constants';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { prepareFileForSignedUpload } from '@/lib/spmb/image-blob';
import { SPMB_BUCKET, type SpmbUploadKind } from '@/lib/spmb/storage';

export const SPMB_INPUT_CLASS =
  'w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-[#7B89A6] bg-[#FDFCFA] text-base text-[#141D33] placeholder:text-[#4D5B7C]/75 focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 focus:border-[#0B1E4D] transition-colors disabled:bg-[#E6EAF2]/60 disabled:cursor-not-allowed';

export const SPMB_SELECT_CLASS =
  'w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-[#7B89A6] bg-[#FDFCFA] text-base text-[#141D33] focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 focus:border-[#0B1E4D] cursor-pointer transition-colors disabled:bg-[#E6EAF2]/60 disabled:cursor-not-allowed';

export const SPMB_TEXTAREA_CLASS =
  'w-full min-h-[88px] px-3.5 py-2.5 rounded-xl border border-[#7B89A6] bg-[#FDFCFA] text-base text-[#141D33] placeholder:text-[#4D5B7C]/75 focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 focus:border-[#0B1E4D] transition-colors';

export const SPMB_PRIMARY_BTN_CLASS =
  'min-h-12 px-5 py-3 rounded-xl bg-[#0B1E4D] text-white font-heading font-semibold text-sm sm:text-base tracking-wide hover:bg-[#1B45B4] active:translate-y-px transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 inline-flex items-center justify-center gap-2';

export const SPMB_SECONDARY_BTN_CLASS =
  'min-h-12 px-5 py-3 rounded-xl bg-[#FDFCFA] text-[#0B1E4D] border border-[#7B89A6] font-heading font-semibold text-sm sm:text-base hover:bg-[#E6EAF2] active:translate-y-px transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 inline-flex items-center justify-center gap-2';

export const SPMB_GOLD_BTN_CLASS =
  'min-h-12 px-5 py-3 rounded-xl bg-[#c79a45] text-[#141D33] font-heading font-bold text-sm sm:text-base hover:bg-[#e3c179] active:translate-y-px transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#0B1E4D] focus-visible:outline-offset-2 inline-flex items-center justify-center gap-2';

export function SpmbStatusBadge({
  label,
  tone,
}: {
  label: string;
  tone: BadgeTone;
}) {
  const Icon =
    tone === 'emerald'
      ? CheckCircle2
      : tone === 'rose'
        ? XCircle
        : tone === 'amber'
          ? Clock3
          : Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${BADGE_TONE_CLASSES[tone]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function SpmbFieldShell({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-[#0B1E4D]">
        {label}
        {required ? (
          <span className="ml-1 text-[#991B1B]" aria-label="wajib diisi">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint && !error ? <p className="text-xs text-[#4D5B7C] leading-relaxed">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#991B1B]/20 rounded-lg px-2.5 py-1.5">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface SignedUploadInput {
  file: File;
  uploadKind: SpmbUploadKind;
  registrantId: string;
  qrVerifyToken?: string;
  registrationNo?: string;
  verificationCode?: string;
  paymentMeta?: {
    sender_bank?: string;
    sender_name?: string;
    payment_date?: string;
    amount_rp?: number;
  };
}

/**
 * Compresses client images to binary JPEG, computes SHA-256, fetches a short-lived signed upload token,
 * uploads directly to `spmb-private` (`upsert: false`), and commits metadata through Postgres RPC.
 */
export async function executeSignedSpmbUpload(input: SignedUploadInput) {
  const isSignaturePng = input.uploadKind === 'TTD_ORTU' || input.uploadKind === 'TTD_SISWA';
  const prepared = await prepareFileForSignedUpload(input.file, {
    preservePng: isSignaturePng,
    maxBytes: isSignaturePng ? 524_288 : undefined,
  });

  const signRes = await fetch('/api/spmb/upload-sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      registrant_id: input.registrantId,
      qr_verify_token: input.qrVerifyToken,
      registration_no: input.registrationNo,
      verification_code: input.verificationCode,
      upload_kind: input.uploadKind,
      mime_type: prepared.mimeType,
      size_bytes: prepared.sizeBytes,
      sha256_hash: prepared.sha256Hex,
    }),
  });

  const signJson = (await signRes.json()) as {
    ok?: boolean;
    message?: string;
    registrant_id?: string;
    object_path?: string;
    token?: string;
    file_name?: string;
  };

  if (!signRes.ok || !signJson.ok || !signJson.object_path || !signJson.token) {
    throw new Error(signJson.message || 'Gagal meminta tautan unggahan aman.');
  }

  const supabase = getSupabaseBrowserClient();
  const { error: uploadErr } = await supabase.storage
    .from(SPMB_BUCKET)
    .uploadToSignedUrl(signJson.object_path, signJson.token, prepared.blob, {
      contentType: prepared.mimeType,
      upsert: false,
    });

  if (uploadErr) {
    throw new Error(uploadErr.message || 'Gagal mengunggah berkas ke penyimpanan privat.');
  }

  const commitRes = await fetch('/api/spmb/upload-commit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      registrant_id: signJson.registrant_id || input.registrantId,
      qr_verify_token: input.qrVerifyToken,
      registration_no: input.registrationNo,
      verification_code: input.verificationCode,
      upload_kind: input.uploadKind,
      object_path: signJson.object_path,
      file_name: signJson.file_name || prepared.fileName,
      mime_type: prepared.mimeType,
      size_bytes: prepared.sizeBytes,
      sha256_hash: prepared.sha256Hex,
      payment_meta: input.paymentMeta,
    }),
  });

  const commitJson = (await commitRes.json()) as { ok?: boolean; message?: string };
  if (!commitRes.ok || !commitJson.ok) {
    throw new Error(commitJson.message || 'Berkas terunggah namun gagal dicatat di sistem.');
  }

  return commitJson;
}

export async function archiveGeneratedF4PdfBlob(
  blob: Blob,
  fileName: string,
  bundle: SpmbRegistrantBundle,
  auth?: { verificationCode?: string }
): Promise<void> {
  try {
    const file = new File([blob], fileName, { type: 'application/pdf' });
    await executeSignedSpmbUpload({
      file,
      uploadKind: 'FORMULIR_F4',
      registrantId: bundle.registrant.id,
      qrVerifyToken: bundle.registrant.qr_verify_token,
      registrationNo: bundle.registrant.registration_no,
      verificationCode: auth?.verificationCode,
    });
  } catch {
    // Archiving PDF in Storage runs best-effort after local download succeeds.
  }
}

export function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Renders a square thumbnail preview for selected image files before upload.
 */
export function SpmbFileThumbnail({
  file,
  alt,
  sizeClass = 'w-14 h-14',
}: {
  file: File;
  alt: string;
  sizeClass?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!file.type.startsWith('image/')) return;
    let active = true;
    const reader = new FileReader();
    reader.onload = () => {
      if (active && typeof reader.result === 'string') {
        setSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
    return () => {
      active = false;
    };
  }, [file]);

  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={64}
      height={64}
      className={`${sizeClass} object-cover rounded-lg border border-[#0B1E4D]/20 shrink-0 bg-white`}
    />
  );
}
