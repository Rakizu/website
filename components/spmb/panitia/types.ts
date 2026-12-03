import type {
  AcademicYearRow,
  PaymentMethod,
  PaymentStatus,
  PaymentVerificationStatus,
  RegistrationStatus,
  SpmbAuditLogRow,
  WaveSummary,
} from '@/lib/spmb/constants';
import type { CommitteeProfile, SpmbRole } from '@/lib/spmb/auth';

export interface PanitiaActor {
  userId: string;
  role: SpmbRole;
  profile: CommitteeProfile;
}

export type PanitiaSortOrder = 'seq_desc' | 'seq_asc';
export type PanitiaPrintFilter = 'ALL' | 'UNPRINTED' | 'PRINTED';

export interface PanitiaListItem {
  id: string;
  registration_no: string;
  sequence_no: number;
  registered_at: string;
  wave_id: string;
  wave_code: string;
  wave_name: string;
  full_name: string;
  parent_name_display: string;
  gender: 'Laki-laki' | 'Perempuan';
  nisn: string;
  student_nik: string;
  parent_wa_phone: string;
  prev_school_name: string;
  registration_status: RegistrationStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  payment_verification_status: PaymentVerificationStatus;
  payment_amount_rp: number;
  cash_payment_note: string;
  sender_bank: string;
  sender_name: string;
  payment_sha256: string;
  has_payment_proof: boolean;
  qr_verify_token: string;
  verifier_name: string;
  committee_notes: string;
  printed_at: string | null;
  printed_count: number;
  printed_by: string;
}

export interface PanitiaStats {
  total: number;
  menungguVerifikasi: number;
  perluRevisi: number;
  terverifikasiOrDiterima: number;
  lunas: number;
  tunaiBelumLunas: number;
  transferMenungguCek: number;
  belumDicetak: number;
  latestSequenceNo: number;
}

export interface PanitiaListResponse {
  ok: boolean;
  actor: PanitiaActor;
  years: AcademicYearRow[];
  selectedYear: AcademicYearRow | null;
  waves: WaveSummary[];
  stats: PanitiaStats;
  items: PanitiaListItem[];
  auditLogs: SpmbAuditLogRow[];
}
