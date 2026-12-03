import {
  getRootDomain,
  isCanonicalMainHost,
  isSpmbHost,
  isSubdomainRoutingEnabled,
} from '@/lib/site-urls';
import {
  SPMB_DEFAULT_SETTINGS,
  type SchoolSettings,
  type SpmbPaymentRow,
  type SpmbRegistrantBundle,
  type SpmbRegistrantFileRow,
} from '@/lib/spmb/constants';
import type { SpmbDocKey } from '@/lib/spmb/storage';

export const F4_TABLE_COLS = {
  noMm: 5.5,
  labelMm: 50.5,
  sepMm: 3.0,
  valueMm: 126.0, // 5.5 + 50.5 + 3.0 + 126.0 = 185.0mm printable width
} as const;

export const F4_BOX_SPEC = {
  stdW: 3.76,
  stdH: 3.96,
  streetW: 3.68,
  streetH: 3.9,
  villageW: 3.58,
  villageH: 3.9,
  regionW: 3.46,
  regionH: 3.9,
  parentTtlW: 3.68,
  parentTtlH: 3.9,
  metricW: 3.72,
  metricH: 3.84,
  counts: {
    studentNamePerRow: 33, // 2 rows = 66 chars
    nickname: 20,
    nisn: 10,
    nik: 16,
    kk: 16,
    birthPlace: 28,
    childCount: 2,
    addressStreet: 29,
    addressRtRw: 3,
    addressVillage: 18,
    addressDistrict: 15,
    addressRegency: 15,
    phone: 14,
    prevSchoolName: 33,
    prevSchoolNpsn: 8,
    prevSchoolAddress: 33,
    graduationYear: 4,
    diplomaSerial: 24,
    heightWeight: 3,
    headBlood: 2,
    distanceKm: 4,
    hafalanJuz: 2,
    parentName: 33,
    parentBirthPlace: 20,
    parentEducation: 24,
    parentOccupation: 30,
    guardianRelation: 24,
  },
} as const;

export interface F4PrintAcademicMeta {
  code: string;
  prefix_year: string;
  label: string;
  school_settings: SchoolSettings;
}

export interface F4DocNumberParts {
  yearChars: string[];
  codeChars: string[];
  seqChars: string[];
}

export interface F4DateParts {
  dayChars: string[];
  monthChars: string[];
  yearChars: string[];
  hasValue: boolean;
}

export interface F4TglDaftarParts extends F4DateParts {
  timeStr: string;
  fullWita: string;
}

export interface F4SuratPernyataanData {
  noSpmb: string;
  waktuKeluar: string;
  namaSiswa: string;
  jenisKelamin: string;
  ortuNama: string;
  pekerjaanHubungan: string;
  alamatLengkap: string;
  noHpWa: string;
  tanggalPernyataan: string;
  tahunPelajaran: string;
  prefixYear: string;
  sppRp: number;
  ekskulRp: number;
  totalBulananRp: number;
  ttdOrtuUrl: string;
  ttdSiswaUrl: string;
}

export interface F4PrintContext {
  isBlank: boolean;
  bundle: SpmbRegistrantBundle;
  settings: SchoolSettings;
  academicYearCode: string;
  prefixYear: string;
  waveName: string;
  files: SpmbRegistrantFileRow[];
  payment: SpmbPaymentRow | null;
  qrUrl: string;
  qrCaption: [string, string];
  noParts: F4DocNumberParts;
  tglParts: F4TglDaftarParts;
  dobParts: F4DateParts;
  ayahTtlParts: F4DateParts;
  ibuTtlParts: F4DateParts;
  sp: F4SuratPernyataanData;
  tinggalOther: string;
  alatOther: string;
  kebOther: string;
  hasPenyakitAda: boolean;
  hasAlergiAda: boolean;
  hasTerapiAda: boolean;
  penyakitVal: string;
  alergiVal: string;
  terapiVal: string;
  kebVal: string;
  alatVal: string;
  panitiaPelayananText: string;
  ttdOrtuUrl: string;
  ttdSiswaUrl: string;
  ttdVerifikatorUrl: string;
  waveFlags: {
    inden: boolean;
    gel1: boolean;
    gel2: boolean;
  };
}

export function isMatchOption(actual: string | null | undefined, targetKeyword: string): boolean {
  return String(actual || '')
    .toLowerCase()
    .includes(String(targetKeyword || '').toLowerCase());
}

export function valueOrDots(val: string | number | null | undefined, dotsCount = 28): string {
  const clean = val === null || val === undefined ? '' : String(val).trim();
  return clean || '.'.repeat(dotsCount);
}

export function formatRupiahId(amount: number): string {
  const n = Math.max(0, Math.round(Number(amount || 0)));
  return `Rp ${n.toLocaleString('id-ID')},-`;
}

export function formatWitaDateTimeString(rawIso: string | null | undefined): string {
  const s = String(rawIso || '').trim();
  if (!s) return '';
  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) {
    return s.replace('T', ' ').slice(0, 19);
  }
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Makassar',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(dt);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
    return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
  } catch {
    return new Date(dt.getTime() + 8 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19);
  }
}

export function formatIndonesianDateLabel(rawIso: string | null | undefined): string {
  const s = String(rawIso || '').trim();
  if (!s) return '';
  const dt = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00+08:00`) : new Date(s);
  if (Number.isNaN(dt.getTime())) return s;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Makassar',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(dt);
  } catch {
    return s.slice(0, 10);
  }
}

export function parseFormattedDocNumberParts(
  regNo: string | null | undefined,
  fallbackYear = '2027'
): F4DocNumberParts {
  const raw = String(regNo || '').trim();
  const yr = String(fallbackYear || '2027').slice(0, 4).padEnd(4, ' ');
  const m = /^(\d{4})\/([A-Za-z]+)\/(\d+)$/.exec(raw);
  if (!m) {
    return {
      yearChars: yr.split(''),
      codeChars: ['S', 'P', 'M', 'B'],
      seqChars: ['', '', '', ''],
    };
  }
  const seqRaw = m[3];
  const seqPadded = seqRaw.length < 4 ? seqRaw.padStart(4, '0') : seqRaw;
  return {
    yearChars: m[1].split(''),
    codeChars: m[2].toUpperCase().split(''),
    seqChars: seqPadded.split(''),
  };
}

export function parseFlexibleDateParts(
  valStr: string | null | undefined,
  emptyYearChars: string[] = ['', '', '', '']
): F4DateParts {
  const raw = String(valStr || '').trim();
  const iso = /(\d{4})[-/](\d{2})[-/](\d{2})/.exec(raw);
  if (iso) {
    return {
      dayChars: iso[3].split(''),
      monthChars: iso[2].split(''),
      yearChars: iso[1].split(''),
      hasValue: true,
    };
  }
  const dmy = /(\d{2})[-/](\d{2})[-/](\d{4})/.exec(raw);
  if (dmy) {
    return {
      dayChars: dmy[1].split(''),
      monthChars: dmy[2].split(''),
      yearChars: dmy[3].split(''),
      hasValue: true,
    };
  }
  return {
    dayChars: ['', ''],
    monthChars: ['', ''],
    yearChars: emptyYearChars.slice(),
    hasValue: false,
  };
}

export function parseFormattedTglDaftarParts(
  witaStr: string | null | undefined,
  prefixYear = '2027'
): F4TglDaftarParts {
  const raw = String(witaStr || '').trim();
  const parsed = parseFlexibleDateParts(raw, prefixYear.slice(0, 4).split(''));
  const tm = /(\d{2}:\d{2}:\d{2})/.exec(raw);
  return {
    ...parsed,
    timeStr: tm ? tm[1] : '--:--:--',
    fullWita: raw || '....-..-.. ..:..:..',
  };
}

export function textToCharBoxes(
  value: string | number | null | undefined,
  count: number,
  fallbackChars?: string[]
): string[] {
  const str = String(value === undefined || value === null ? '' : value)
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    if (str) {
      out.push(i < str.length ? str.charAt(i) : '');
    } else if (Array.isArray(fallbackChars) && i < fallbackChars.length) {
      out.push(fallbackChars[i]);
    } else {
      out.push('');
    }
  }
  return out;
}

export function splitTextIntoBoxRows(
  value: string | null | undefined,
  colsPerRow: number,
  rowCount: number
): string[][] {
  const clean = String(value === undefined || value === null ? '' : value)
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  const lines: string[] = [];
  let cursor = clean;
  for (let r = 0; r < rowCount; r += 1) {
    if (!cursor) {
      lines.push('');
    } else if (cursor.length <= colsPerRow || r === rowCount - 1) {
      lines.push(cursor.slice(0, colsPerRow));
      cursor = cursor.slice(colsPerRow).trim();
    } else {
      const chunk = cursor.slice(0, colsPerRow + 1);
      const lastSpace = chunk.lastIndexOf(' ');
      if (lastSpace > Math.floor(colsPerRow * 0.45)) {
        lines.push(cursor.slice(0, lastSpace));
        cursor = cursor.slice(lastSpace + 1).trim();
      } else {
        lines.push(cursor.slice(0, colsPerRow));
        cursor = cursor.slice(colsPerRow).trim();
      }
    }
  }
  return lines.map((ln) => textToCharBoxes(ln, colsPerRow));
}

export function hasUploadedDoc(files: SpmbRegistrantFileRow[], docKey: SpmbDocKey): boolean {
  return files.some(
    (f) =>
      f.doc_key === docKey &&
      (f.file_status === 'TERUNGGAH' || f.file_status === 'REVISI_DITERIMA')
  );
}

export function formatPaymentSummaryText(
  payment: SpmbPaymentRow | null,
  fallbackStatus: string,
  nominalDefault: number
): string {
  const effectiveAmount = Math.max(0, Number(payment?.amount_rp || nominalDefault || 0));
  const amountLabel = effectiveAmount > 0 ? formatRupiahId(effectiveAmount).replace(',-', '') : '';
  if (!payment) {
    return `Status: ${fallbackStatus || 'MENUNGGU_PEMBAYARAN'}${amountLabel ? ` (${amountLabel})` : ''}`;
  }
  if (payment.method === 'TRANSFER_BANK') {
    const meta = [
      payment.sender_bank || 'Transfer Bank',
      payment.sender_name ? `a.n. ${payment.sender_name}` : '',
      payment.payment_date ? `Tgl ${payment.payment_date}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    const detail = [amountLabel, meta].filter(Boolean).join(', ');
    return `TRANSFER BANK (${detail}) | Status: ${payment.verification_status || fallbackStatus}`;
  }
  return `BAYAR TUNAI DI SEKOLAH${amountLabel ? ` (${amountLabel})` : ''} | Keterangan: ${payment.cash_payment_note || '-'} | Status: ${payment.verification_status || fallbackStatus}`;
}

function extractOtherNote(valStr: string | null | undefined, standardLabels: string[]): string {
  const raw = String(valStr || '').trim();
  if (!raw) return '';
  const isStd = standardLabels.some((lbl) => raw.toLowerCase() === lbl.toLowerCase());
  if (isStd) return '';
  const stripped = raw.replace(/^lainnya\s*[:\-]?\s*/i, '').trim();
  return stripped || raw;
}

export function resolveQrBaseUrl(originUrl?: string, fallbackWebsite?: string): string {
  const resolvedOrigin =
    originUrl ||
    (typeof window !== 'undefined'
      ? window.location.origin
      : `https://${fallbackWebsite || 'smpit-thoriquljannah.sch.id'}`);
  try {
    const parsedOrigin = new URL(resolvedOrigin);
    if (isSpmbHost(parsedOrigin.host)) {
      return `${parsedOrigin.origin}/verifikasi`;
    }
    if (isCanonicalMainHost(parsedOrigin.host) && isSubdomainRoutingEnabled()) {
      return `https://spmb.${getRootDomain()}/verifikasi`;
    }
    return `${parsedOrigin.origin}/spmb/verifikasi`;
  } catch {
    return `${resolvedOrigin}/spmb/verifikasi`;
  }
}

export function buildBlankPrintBundle(
  academicYear?: Partial<F4PrintAcademicMeta>,
  waveName = ''
): SpmbRegistrantBundle {
  const settings = academicYear?.school_settings || SPMB_DEFAULT_SETTINGS;
  const code = academicYear?.code || '2027/2028';
  const prefixYear = academicYear?.prefix_year || code.slice(0, 4) || '2027';

  return {
    registrant: {
      id: 'blank-form',
      academic_year_id: 'blank-year',
      wave_id: 'blank-wave',
      registration_no: '',
      sequence_no: 0,
      idempotency_key: '',
      qr_verify_token: 'BLANGKO-F4',
      registration_status: 'MENUNGGU_VERIFIKASI',
      payment_status: 'MENUNGGU_PEMBAYARAN',
      registered_at: '',
      full_name: '',
      nickname: '',
      gender: 'Laki-laki',
      nisn: '',
      student_nik: '',
      family_card_no: '',
      birth_cert_no: '',
      birth_place: '',
      birth_date: '',
      religion: 'Islam',
      child_order: null,
      siblings_count: null,
      family_status: '',
      address_street: '',
      address_rt: '',
      address_rw: '',
      address_village: '',
      address_district: '',
      address_regency: '',
      address_province: '',
      postal_code: '',
      coord_lat: null,
      coord_lng: null,
      living_with: '',
      transport_mode: '',
      parent_wa_phone: '',
      applicant_email: '',
      social_aid_info: '',
      prev_school_name: '',
      prev_school_status: '',
      prev_school_npsn: '',
      prev_school_address: '',
      prev_school_level: 'SD',
      graduation_year: '',
      diploma_serial_no: '',
      height_cm: null,
      weight_kg: null,
      head_circumference_cm: null,
      blood_type: '',
      home_distance_km: null,
      medical_history: '',
      allergies: '',
      special_needs: '',
      assistive_devices: '',
      routine_therapy: '',
      homeroom_notes: '',
      hafalan_juz: null,
      hafalan_details: '',
      quran_reading_level: '',
      father_name: '',
      father_nik: '',
      father_birth_place: '',
      father_birth_date: null,
      father_education: '',
      father_occupation: '',
      father_income: '',
      father_phone: '',
      father_status: '',
      mother_name: '',
      mother_nik: '',
      mother_birth_place: '',
      mother_birth_date: null,
      mother_education: '',
      mother_occupation: '',
      mother_income: '',
      mother_phone: '',
      mother_status: '',
      has_guardian: false,
      guardian_name: '',
      guardian_relation: '',
      guardian_occupation: '',
      guardian_phone: '',
      declaration_agreed: false,
      declaration_place: settings.tempat_ttd || 'Sinjai',
      declaration_date: '',
      ttd_ortu_object_path: '',
      ttd_siswa_object_path: '',
      ttd_verifikator_object_path: '',
      storage_folder_prefix: '',
      pdf_formulir_object_path: '',
      verifier_name: '',
      verified_by: null,
      committee_notes: '',
      verified_at: null,
      created_at: '',
      updated_at: '',
    },
    academicYear: {
      id: 'blank-year',
      code,
      prefix_year: prefixYear,
      label: academicYear?.label || `Tahun Ajaran ${code}`,
      school_settings: settings,
    },
    wave: {
      id: 'blank-wave',
      code: '',
      name: waveName,
    },
    files: [],
    payment: null,
  };
}

export function buildF4PrintContext(
  bundle: SpmbRegistrantBundle,
  originUrl?: string,
  mode: 'filled' | 'blank' = 'filled'
): F4PrintContext {
  const r = bundle.registrant;
  const settings = bundle.academicYear.school_settings || SPMB_DEFAULT_SETTINGS;
  const academicYearCode = bundle.academicYear.code || '2027/2028';
  const prefixYear = bundle.academicYear.prefix_year || academicYearCode.slice(0, 4) || '2027';
  const isBlank = mode === 'blank' || !String(r.full_name || '').trim();

  const regAtWita = isBlank ? '' : formatWitaDateTimeString(r.registered_at);
  const qrBase = resolveQrBaseUrl(originUrl, settings.website);
  const qrParams = new URLSearchParams({ scan: r.qr_verify_token || 'SPMB' });
  if (r.registration_no) qrParams.set('no', r.registration_no);
  if (regAtWita) qrParams.set('t', `${regAtWita.replace(' ', 'T')}+08:00`);
  const qrUrl = `${qrBase}?${qrParams.toString()}`;

  const noParts = parseFormattedDocNumberParts(r.registration_no, prefixYear);
  const tglParts = parseFormattedTglDaftarParts(regAtWita, prefixYear);
  const dobYearPrefix = prefixYear.slice(0, 2) || '20';
  const dobParts = parseFlexibleDateParts(
    isBlank ? '' : r.birth_date,
    [dobYearPrefix[0] || '2', dobYearPrefix[1] || '0', '', '']
  );
  const ayahTtlParts = parseFlexibleDateParts(
    isBlank ? '' : r.father_birth_date,
    ['', '', '', '']
  );
  const ibuTtlParts = parseFlexibleDateParts(
    isBlank ? '' : r.mother_birth_date,
    ['', '', '', '']
  );

  const kebVal = isBlank ? '' : String(r.special_needs || '');
  const alatVal = isBlank ? '' : String(r.assistive_devices || '');
  const terapiVal = isBlank ? '' : String(r.routine_therapy || '');
  const penyakitVal = isBlank ? '' : String(r.medical_history || '');
  const alergiVal = isBlank ? '' : String(r.allergies || '');

  const tinggalOther = extractOtherNote(isBlank ? '' : r.living_with, [
    'Orang Tua',
    'Wali',
    'Asrama/Pondok',
  ]);
  const alatOther = extractOtherNote(alatVal, [
    'Tidak Ada',
    'Kacamata',
    'Alat Bantu Dengar',
    'Kursi Roda/Tongkat',
  ]);

  const kebKnownKeys = [
    'Tidak Ada',
    'Netra',
    'Rungu',
    'Grahita Ringan',
    'Grahita Sedang',
    'Daksa Ringan',
    'Daksa Sedang',
    'Laras',
    'Wicara',
    'Hiperaktif',
    'Cerdas Istimewa',
    'Bakat Istimewa',
    'Kesulitan Belajar',
    'Autis',
  ];
  let kebOther = '';
  if (kebVal) {
    const kebTokens = kebVal
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const unknowns = kebTokens.filter(
      (tok) => !kebKnownKeys.some((k) => tok.toLowerCase().includes(k.toLowerCase()))
    );
    if (unknowns.length > 0) {
      kebOther = unknowns
        .join(', ')
        .replace(/^lainnya\s*[:\-]?\s*/i, '')
        .trim();
    }
  }

  const addrParts: string[] = [];
  if (!isBlank) {
    if (r.address_street) addrParts.push(r.address_street);
    if (r.address_rt || r.address_rw) addrParts.push(`RT ${r.address_rt || '-'}/RW ${r.address_rw || '-'}`);
    if (r.address_village) addrParts.push(`Kel./Desa ${r.address_village}`);
    if (r.address_district) addrParts.push(`Kec. ${r.address_district}`);
    if (r.address_regency) addrParts.push(r.address_regency);
    if (r.postal_code) addrParts.push(r.postal_code);
  }

  let ortuNama = '';
  let pekerjaanHub = '';
  if (!isBlank) {
    if (r.has_guardian && r.guardian_name) {
      ortuNama = r.guardian_name;
      pekerjaanHub = [
        r.guardian_occupation,
        r.guardian_relation ? `Wali (${r.guardian_relation})` : 'Wali',
      ]
        .filter(Boolean)
        .join(' / ');
    } else if (r.father_name) {
      ortuNama = r.father_name;
      pekerjaanHub = [r.father_occupation, 'Ayah Kandung'].filter(Boolean).join(' / ');
    } else if (r.mother_name) {
      ortuNama = r.mother_name;
      pekerjaanHub = [r.mother_occupation, 'Ibu Kandung'].filter(Boolean).join(' / ');
    }
  }

  const sppRp = settings.spp_bulanan_rp ?? 300000;
  const ekskulRp = settings.ekskul_bulanan_rp ?? 50000;
  const tempatSp = isBlank
    ? settings.tempat_ttd || 'Sinjai'
    : r.declaration_place || settings.tempat_ttd || 'Sinjai';
  const formattedDeclDate = !isBlank && r.declaration_date ? formatIndonesianDateLabel(r.declaration_date) : '';

  const ttdOrtuUrl = !isBlank ? bundle.signedSignatures?.ortuUrl || '' : '';
  const ttdSiswaUrl = !isBlank ? bundle.signedSignatures?.siswaUrl || '' : '';
  const ttdVerifikatorUrl = !isBlank ? bundle.signedSignatures?.verifikatorUrl || '' : '';

  const sp: F4SuratPernyataanData = {
    noSpmb: String(r.registration_no || '').trim(),
    waktuKeluar: regAtWita,
    namaSiswa: isBlank ? '' : String(r.full_name || '').trim(),
    jenisKelamin: isBlank ? '' : String(r.gender || '').trim(),
    ortuNama,
    pekerjaanHubungan: pekerjaanHub,
    alamatLengkap: addrParts.join(', '),
    noHpWa: isBlank
      ? ''
      : String(r.parent_wa_phone || r.father_phone || r.mother_phone || r.guardian_phone || '').trim(),
    tanggalPernyataan: formattedDeclDate
      ? `${tempatSp}, ${formattedDeclDate}`
      : `${tempatSp}, ........................................... ${prefixYear}`,
    tahunPelajaran: academicYearCode,
    prefixYear,
    sppRp,
    ekskulRp,
    totalBulananRp: sppRp + ekskulRp,
    ttdOrtuUrl,
    ttdSiswaUrl,
  };

  const panitiaList = (settings.wa_pelayanan || [])
    .map((w) => (w.nomor ? `${w.nama} (${w.nomor})` : w.nama))
    .filter(Boolean);
  const panitiaPelayananText =
    panitiaList.length > 0 ? `${panitiaList.join(' / ')} (Portal SPMB)` : 'Panitia Pelayanan (Portal SPMB)';

  const waveCodeLower = String(bundle.wave?.code || '').trim().toLowerCase();
  const waveNameLower = String(bundle.wave?.name || '').trim().toLowerCase();
  const waveCombined = `${waveCodeLower} ${waveNameLower}`;
  const isInden = waveCombined.includes('inden');
  const isGel2 =
    waveCombined.includes('gelombang ii') ||
    /\bgel(ombang)?\s*2\b/i.test(waveCombined) ||
    waveCodeLower === 'gel2';
  const isGel1 =
    !isGel2 &&
    (waveCombined.includes('gelombang i') ||
      /\bgel(ombang)?\s*1\b/i.test(waveCombined) ||
      waveCodeLower === 'gel1');

  return {
    isBlank,
    bundle,
    settings,
    academicYearCode,
    prefixYear,
    waveName: String(bundle.wave?.name || bundle.wave?.code || '').trim(),
    files: isBlank ? [] : bundle.files || [],
    payment: isBlank ? null : bundle.payment,
    qrUrl,
    qrCaption: [
      String(r.registration_no || (isBlank ? 'BLANGKO F4' : '-')).trim(),
      regAtWita ? `${regAtWita} WITA` : '....-..-.. ..:..:.. WITA',
    ],
    noParts,
    tglParts,
    dobParts,
    ayahTtlParts,
    ibuTtlParts,
    sp,
    tinggalOther,
    alatOther,
    kebOther,
    hasPenyakitAda: Boolean(penyakitVal) && !isMatchOption(penyakitVal, 'Tidak Ada'),
    hasAlergiAda: Boolean(alergiVal) && !isMatchOption(alergiVal, 'Tidak Ada'),
    hasTerapiAda: Boolean(terapiVal) && !isMatchOption(terapiVal, 'Tidak Ada'),
    penyakitVal,
    alergiVal,
    terapiVal,
    kebVal,
    alatVal,
    panitiaPelayananText,
    ttdOrtuUrl,
    ttdSiswaUrl,
    ttdVerifikatorUrl,
    waveFlags: {
      inden: isInden,
      gel1: isGel1,
      gel2: isGel2,
    },
  };
}
