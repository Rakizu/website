'use client';

import type { SpmbDocKey } from '@/lib/spmb/storage';
import {
  getRootDomain,
  isCanonicalMainHost,
  isSpmbHost,
  isSubdomainRoutingEnabled,
} from '@/lib/site-urls';
import {
  SPMB_DAPODIK_REFS,
  type SpmbRegistrantBundle,
} from '@/lib/spmb/constants';

function valueOrDots(val: string | number | null | undefined, dotsCount = 28): string {
  const clean = val === null || val === undefined ? '' : String(val).trim();
  return clean || '.'.repeat(dotsCount);
}

function isMatchOption(actual: string | null | undefined, target: string): boolean {
  return String(actual || '')
    .toLowerCase()
    .includes(String(target || '').toLowerCase());
}

async function fetchPublicImageDataUrl(path: string): Promise<string | null> {
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export interface GeneratedF4Pdf {
  blob: Blob;
  fileName: string;
}

/**
 * Generates an official F4 Folio (215mm x 330mm) SPMB registration form + QR verification card
 * using dynamic imports so `jspdf` and `qrcode` stay out of the main bundle.
 */
export async function generateSpmbF4Pdf(
  bundle: SpmbRegistrantBundle,
  originUrl?: string
): Promise<GeneratedF4Pdf> {
  const [{ jsPDF }, QRCodeMod, schoolLogoData, yayasanLogoData] = await Promise.all([
    import('jspdf'),
    import('qrcode'),
    fetchPublicImageDataUrl('/uploads/school-logo.png'),
    fetchPublicImageDataUrl('/uploads/yayasan-logo.png'),
  ]);

  const r = bundle.registrant;
  const s = bundle.academicYear.school_settings;
  const files = bundle.files || [];
  const pay = bundle.payment;
  const resolvedOrigin =
    originUrl ||
    (typeof window !== 'undefined' ? window.location.origin : `https://${s.website || 'smpit-thoriquljannah.sch.id'}`);

  let qrBaseUrl: string;
  try {
    const parsedOrigin = new URL(resolvedOrigin);
    if (isSpmbHost(parsedOrigin.host)) {
      qrBaseUrl = `${parsedOrigin.origin}/verifikasi`;
    } else if (isCanonicalMainHost(parsedOrigin.host) && isSubdomainRoutingEnabled()) {
      qrBaseUrl = `https://spmb.${getRootDomain()}/verifikasi`;
    } else {
      qrBaseUrl = `${parsedOrigin.origin}/spmb/verifikasi`;
    }
  } catch {
    qrBaseUrl = `${resolvedOrigin}/spmb/verifikasi`;
  }
  const qrVerifyUrl = `${qrBaseUrl}?scan=${encodeURIComponent(r.qr_verify_token)}`;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [215, 330],
  });

  const M_L = 15;
  const M_R = 15;
  const M_T = 11;
  const M_B = 11;
  const PAGE_W = 215;
  const PAGE_H = 330;
  const CONTENT_W = PAGE_W - M_L - M_R;
  let y = M_T;

  const hasUploadedFile = (docKey: SpmbDocKey): boolean =>
    files.some(
      (f) =>
        f.doc_key === docKey &&
        (f.file_status === 'TERUNGGAH' || f.file_status === 'REVISI_DITERIMA')
    );

  const drawKopSurat = () => {
    if (schoolLogoData) {
      try {
        doc.addImage(schoolLogoData, 'PNG', M_L, y, 17, 17);
      } catch {
        // Ignore non-decodable image fallback
      }
    }
    if (yayasanLogoData) {
      try {
        doc.addImage(yayasanLogoData, 'PNG', PAGE_W - M_R - 17, y, 17, 17);
      } catch {
        // Ignore non-decodable image fallback
      }
    }

    doc.setTextColor(11, 30, 77);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text((s.nama_yayasan || 'YAYASAN AT THORIQ AL JANNAH').toUpperCase(), PAGE_W / 2, y + 4, {
      align: 'center',
    });
    doc.setFontSize(13);
    doc.text((s.nama_sekolah || 'SMP IT Thoriqul Jannah').toUpperCase(), PAGE_W / 2, y + 9.2, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(20, 29, 51);
    doc.text(`Alamat : ${s.alamat}`, PAGE_W / 2, y + 13.5, { align: 'center' });
    doc.text(
      `NPSN: ${s.npsn} | Email: ${s.email} | Website: ${s.website}`,
      PAGE_W / 2,
      y + 17.2,
      { align: 'center' }
    );
    y += 19.5;
    doc.setDrawColor(11, 30, 77);
    doc.setLineWidth(0.7);
    doc.line(M_L, y, PAGE_W - M_R, y);
    doc.setLineWidth(0.2);
    doc.line(M_L, y + 0.9, PAGE_W - M_R, y + 0.9);
    y += 3.5;
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > PAGE_H - M_B) {
      doc.addPage([215, 330], 'portrait');
      y = M_T;
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(77, 91, 124);
      doc.text(
        `Formulir SPMB ${bundle.academicYear.code} ${s.nama_sekolah} | No. Pendaftaran: ${r.registration_no} | Nama: ${r.full_name}`,
        M_L,
        y + 2.8
      );
      doc.setTextColor(20, 29, 51);
      y += 4.5;
      doc.setDrawColor(148, 163, 184);
      doc.line(M_L, y, PAGE_W - M_R, y);
      y += 2;
    }
  };

  const drawSectionHeader = (titleText: string) => {
    ensureSpace(11);
    doc.setFillColor(11, 30, 77);
    doc.rect(M_L, y, CONTENT_W, 5.6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text(titleText, M_L + 2, y + 3.9);
    doc.setTextColor(20, 29, 51);
    y += 5.6;
  };

  const drawCheckbox = (cx: number, cy: number, checked: boolean, labelText: string) => {
    doc.setDrawColor(11, 30, 77);
    doc.setLineWidth(0.25);
    doc.rect(cx, cy - 2.3, 2.7, 2.7);
    if (checked) {
      doc.setLineWidth(0.45);
      doc.line(cx + 0.45, cy - 1.0, cx + 1.15, cy - 0.15);
      doc.line(cx + 1.15, cy - 0.15, cx + 2.35, cy - 2.0);
      doc.setLineWidth(0.25);
    }
    if (labelText) {
      doc.setFont('helvetica', checked ? 'bold' : 'normal');
      doc.setFontSize(7.8);
      doc.text(labelText, cx + 3.8, cy);
    }
  };

  const drawRow = (
    noStr: string,
    labelStr: string,
    valueOrRenderer: string | ((vx: number, vy: number, maxW: number) => void),
    minHeightMm = 5.2
  ) => {
    const C1 = 7;
    const C2 = 56;
    const C3 = 4;
    const C4 = CONTENT_W - C1 - C2 - C3;
    let rowH = minHeightMm;
    let valLines: string[] = [];

    if (typeof valueOrRenderer !== 'function') {
      const txt = String(valueOrRenderer ?? '');
      valLines = doc.splitTextToSize(txt, C4 - 3) as string[];
      rowH = Math.max(rowH, valLines.length * 3.5 + 1.8);
    }

    ensureSpace(rowH);

    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.2);
    doc.rect(M_L, y, C1, rowH);
    doc.rect(M_L + C1, y, C2, rowH);
    doc.rect(M_L + C1 + C2, y, C3, rowH);
    doc.rect(M_L + C1 + C2 + C3, y, C4, rowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(noStr, M_L + 1.5, y + 3.6);
    doc.text(labelStr, M_L + C1 + 1.5, y + 3.6);
    doc.text(':', M_L + C1 + C2 + 1.2, y + 3.6);

    const valX = M_L + C1 + C2 + C3 + 2;
    if (typeof valueOrRenderer === 'function') {
      valueOrRenderer(valX, y + 3.6, C4 - 3);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.text(valLines, valX, y + 3.6);
    }
    y += rowH;
  };

  const drawCheckboxRow = (
    noStr: string,
    labelStr: string,
    options: Array<{ label: string; checked: boolean }>
  ) => {
    drawRow(
      noStr,
      labelStr,
      (vx, vy, maxW) => {
        let curX = vx;
        let lineY = vy;
        options.forEach((opt) => {
          const itemW = Math.max(24, opt.label.length * 1.65 + 7);
          if (curX + itemW > vx + maxW) {
            curX = vx;
            lineY += 4.2;
          }
          drawCheckbox(curX, lineY, opt.checked, opt.label);
          curX += itemW;
        });
      },
      options.length > 4 ? 9.5 : 5.4
    );
  };

  const drawQrVector = (text: string, x: number, topY: number, sizeMm: number) => {
    const qr = QRCodeMod.create(text, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    const cell = sizeMm / n;
    doc.setFillColor(255, 255, 255);
    doc.rect(x - 0.8, topY - 0.8, sizeMm + 1.6, sizeMm + 1.6, 'F');
    doc.setFillColor(11, 30, 77);
    for (let row = 0; row < n; row += 1) {
      for (let col = 0; col < n; col += 1) {
        if (qr.modules.get(row, col)) {
          doc.rect(x + col * cell, topY + row * cell, cell + 0.04, cell + 0.04, 'F');
        }
      }
    }
  };

  drawKopSurat();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    `FORMULIR PENDAFTARAN SISTEM PENERIMAAN MURID BARU (SPMB) TAHUN AJARAN ${bundle.academicYear.code}`,
    PAGE_W / 2,
    y + 3,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.text(
    `Terbit otomatis dari Portal SPMB ${s.nama_sekolah} dan dilengkapi kode QR verifikasi resmi.`,
    PAGE_W / 2,
    y + 6.6,
    { align: 'center' }
  );
  y += 9;

  doc.setDrawColor(11, 30, 77);
  doc.rect(M_L, y, CONTENT_W - 22, 13.5);
  doc.line(M_L, y + 6.5, M_L + CONTENT_W - 22, y + 6.5);
  doc.line(M_L + 92, y, M_L + 92, y + 6.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text(`No. Pendaftaran : ${r.registration_no}`, M_L + 2, y + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Tgl. Daftar : ${(r.registered_at || '').slice(0, 10)}`, M_L + 94, y + 4.5);
  doc.text(`Gelombang : ${bundle.wave.name} (${bundle.wave.code})`, M_L + 2, y + 11.1);
  doc.text(`Status : ${r.registration_status.replace(/_/g, ' ')}`, M_L + 94, y + 11.1);
  drawQrVector(qrVerifyUrl, PAGE_W - M_R - 18, y - 1, 17);
  y += 16.5;

  drawSectionHeader('A. IDENTITAS CALON MURID');
  drawRow('1.', 'Nama Lengkap (sesuai Akta/Ijazah)', valueOrDots(r.full_name, 55));
  drawRow('2.', 'Nama Panggilan', valueOrDots(r.nickname, 40));
  drawCheckboxRow('3.', 'Jenis Kelamin', [
    { label: 'Laki-laki', checked: r.gender === 'Laki-laki' },
    { label: 'Perempuan', checked: r.gender === 'Perempuan' },
  ]);
  drawRow('4.', 'NISN (10 Digit)', valueOrDots(r.nisn, 25));
  drawRow('5.', 'NIK Calon Murid (16 Digit)', valueOrDots(r.student_nik, 35));
  drawRow('6.', 'Nomor Kartu Keluarga / KK (16 Digit)', valueOrDots(r.family_card_no, 35));
  drawRow(
    '7.',
    'Tempat & Tanggal Lahir',
    `Tempat : ${valueOrDots(r.birth_place, 20)}   |   Tgl. Lahir : ${valueOrDots(r.birth_date, 16)}`
  );
  drawRow('8.', 'Agama', valueOrDots(r.religion || 'Islam', 20));
  drawRow(
    '9.',
    'Anak ke- / Jumlah Saudara',
    `Anak ke- ${valueOrDots(r.child_order, 4)}  dari  ${valueOrDots(r.siblings_count, 4)}  bersaudara`
  );
  drawCheckboxRow('10.', 'Status dalam Keluarga', [
    { label: 'Anak Kandung', checked: isMatchOption(r.family_status, 'Anak Kandung') },
    { label: 'Anak Tiri', checked: isMatchOption(r.family_status, 'Anak Tiri') },
    { label: 'Anak Angkat', checked: isMatchOption(r.family_status, 'Anak Angkat') },
  ]);

  const addrText =
    `Jl./Dusun : ${valueOrDots(r.address_street, 20)} | RT : ${valueOrDots(r.address_rt, 3)} | RW : ${valueOrDots(r.address_rw, 3)} | ` +
    `Desa/Kel : ${valueOrDots(r.address_village, 12)} | Kec : ${valueOrDots(r.address_district, 12)} | Kab : ${valueOrDots(r.address_regency, 12)}` +
    (r.address_province ? ` | Prov : ${r.address_province}` : '') +
    (r.postal_code ? ` | Kode Pos : ${r.postal_code}` : '');
  drawRow('11.', 'Alamat Tempat Tinggal Lengkap', addrText);

  drawCheckboxRow('12.', 'Tempat Tinggal Bersama', [
    { label: 'Orang Tua', checked: isMatchOption(r.living_with, 'Orang Tua') },
    { label: 'Wali', checked: isMatchOption(r.living_with, 'Wali') },
    { label: 'Asrama/Pondok', checked: isMatchOption(r.living_with, 'Asrama') },
    { label: 'Lainnya', checked: isMatchOption(r.living_with, 'Lainnya') },
  ]);
  drawCheckboxRow('13.', 'Moda Transportasi ke Sekolah', [
    { label: 'Jalan Kaki', checked: isMatchOption(r.transport_mode, 'Jalan Kaki') },
    { label: 'Sepeda', checked: isMatchOption(r.transport_mode, 'Sepeda') },
    { label: 'Antar Jemput', checked: isMatchOption(r.transport_mode, 'Antar Jemput') },
    { label: 'Angkutan Umum', checked: isMatchOption(r.transport_mode, 'Angkutan') },
  ]);
  drawRow('14.', 'No. HP / WhatsApp Aktif', valueOrDots(r.parent_wa_phone, 25));

  y += 2.5;
  drawSectionHeader('B. DATA SEKOLAH ASAL (SD / MI SEDERAJAT)');
  drawRow('1.', 'Nama Sekolah Asal', valueOrDots(r.prev_school_name, 50));
  drawCheckboxRow('2.', 'Status Sekolah Asal', [
    { label: 'Negeri', checked: isMatchOption(r.prev_school_status, 'Negeri') },
    { label: 'Swasta', checked: isMatchOption(r.prev_school_status, 'Swasta') },
  ]);
  drawRow('3.', 'NPSN Sekolah Asal (8 Digit)', valueOrDots(r.prev_school_npsn, 22));
  drawRow('4.', 'Alamat Sekolah Asal', valueOrDots(r.prev_school_address, 50));
  drawRow('5.', 'Tahun Lulus', valueOrDots(r.graduation_year || bundle.academicYear.prefix_year, 8));
  drawRow(
    '6.',
    'Nomor Seri Ijazah / SKL',
    r.diploma_serial_no || '.................................... (dapat menyusul)'
  );

  y += 2.5;
  drawSectionHeader('C. DATA PERIODIK, KESEHATAN, KEBUTUHAN KHUSUS & KEAGAMAAN');
  drawRow(
    '1.',
    'Data Fisik & Golongan Darah',
    `Tinggi : ${valueOrDots(r.height_cm, 5)} cm  |  Berat : ${valueOrDots(r.weight_kg, 5)} kg  |  Lingk. Kepala : ${valueOrDots(r.head_circumference_cm, 5)} cm  |  Gol. Darah : ${valueOrDots(r.blood_type, 5)}`
  );
  drawRow('2.', 'Jarak Rumah ke Sekolah', `${valueOrDots(r.home_distance_km, 6)} km`);
  drawCheckboxRow('3.', 'Riwayat Penyakit Berat / Menahun', [
    {
      label: 'Tidak Ada',
      checked: !r.medical_history || isMatchOption(r.medical_history, 'Tidak Ada'),
    },
    {
      label: `Ada: ${!r.medical_history || isMatchOption(r.medical_history, 'Tidak Ada') ? '................' : r.medical_history}`,
      checked: Boolean(r.medical_history && !isMatchOption(r.medical_history, 'Tidak Ada')),
    },
  ]);
  drawCheckboxRow('4.', 'Alergi Khusus', [
    { label: 'Tidak Ada', checked: !r.allergies || isMatchOption(r.allergies, 'Tidak Ada') },
    {
      label: `Ada: ${!r.allergies || isMatchOption(r.allergies, 'Tidak Ada') ? '................' : r.allergies}`,
      checked: Boolean(r.allergies && !isMatchOption(r.allergies, 'Tidak Ada')),
    },
  ]);

  drawRow(
    '5.',
    'Kebutuhan Khusus Calon Murid',
    (vx, vy, maxW) => {
      let col = 0;
      let lineY = vy;
      SPMB_DAPODIK_REFS.kebutuhanKhusus.forEach((opt) => {
        const prefix = opt.split(':')[0];
        const checked = isMatchOption(r.special_needs, prefix);
        const cx = vx + col * (maxW / 2);
        drawCheckbox(cx, lineY, checked, prefix);
        col += 1;
        if (col >= 2) {
          col = 0;
          lineY += 4.1;
        }
      });
    },
    34
  );

  drawRow(
    '6.',
    'Alat Bantu & Penanganan Khusus',
    `Alat Bantu: ${valueOrDots(r.assistive_devices || 'Tidak Ada', 10)} | Terapi: ${valueOrDots(r.routine_therapy || 'Tidak Ada', 12)} | Catatan: ${valueOrDots(r.homeroom_notes, 20)}`
  );
  drawRow(
    '7.',
    'Jumlah Hafalan Al-Quran',
    `${valueOrDots(r.hafalan_juz, 4)} Juz   (Juz yang dihafal: ${valueOrDots(r.hafalan_details, 26)})`
  );
  drawCheckboxRow('8.', 'Kemampuan Membaca Al-Quran', [
    { label: 'Belum Lancar', checked: isMatchOption(r.quran_reading_level, 'Belum Lancar') },
    { label: 'Lancar', checked: isMatchOption(r.quran_reading_level, 'Lancar') && !isMatchOption(r.quran_reading_level, 'Belum') },
    { label: 'Tartil / Tajwid Baik', checked: isMatchOption(r.quran_reading_level, 'Tartil') },
  ]);

  y += 2.5;
  drawSectionHeader('D. DATA ORANG TUA / WALI');

  const drawParentSection = (
    subTitle: string,
    parent: {
      name: string;
      nik: string;
      birthPlace: string;
      birthDate: string | null;
      education: string;
      occupation: string;
      income: string;
      phone: string;
      status: string;
    }
  ) => {
    ensureSpace(46);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text(subTitle, M_L + 1, y + 4);
    y += 5;
    drawRow('1.', 'Nama Lengkap', valueOrDots(parent.name, 48));
    drawRow('2.', 'NIK (16 Digit)', valueOrDots(parent.nik, 35));
    drawRow(
      '3.',
      'Tempat, Tanggal Lahir',
      `${valueOrDots(parent.birthPlace, 20)}, ${valueOrDots(parent.birthDate, 18)}`
    );
    drawRow('4.', 'Pendidikan Terakhir', valueOrDots(parent.education, 30));
    drawRow('5.', 'Pekerjaan Utama', valueOrDots(parent.occupation, 35));
    drawCheckboxRow(
      '6.',
      'Penghasilan per Bulan',
      SPMB_DAPODIK_REFS.penghasilan.slice(1).map((lbl) => ({
        label: lbl,
        checked: isMatchOption(parent.income, lbl),
      }))
    );
    drawRow('7.', 'No. HP / WhatsApp', valueOrDots(parent.phone, 28));
    drawCheckboxRow('8.', 'Status Saat Ini', [
      { label: 'Masih Hidup', checked: isMatchOption(parent.status, 'Masih Hidup') },
      { label: 'Sudah Meninggal', checked: isMatchOption(parent.status, 'Meninggal') },
    ]);
  };

  drawParentSection('I. Data Ayah Kandung', {
    name: r.father_name,
    nik: r.father_nik,
    birthPlace: r.father_birth_place,
    birthDate: r.father_birth_date,
    education: r.father_education,
    occupation: r.father_occupation,
    income: r.father_income,
    phone: r.father_phone,
    status: r.father_status,
  });

  y += 1.5;
  drawParentSection('II. Data Ibu Kandung', {
    name: r.mother_name,
    nik: r.mother_nik,
    birthPlace: r.mother_birth_place,
    birthDate: r.mother_birth_date,
    education: r.mother_education,
    occupation: r.mother_occupation,
    income: r.mother_income,
    phone: r.mother_phone,
    status: r.mother_status,
  });

  y += 1.5;
  ensureSpace(28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('III. Data Wali (Diisi apabila tidak tinggal bersama orang tua kandung)', M_L + 1, y + 4);
  y += 5;
  drawRow('1.', 'Nama Lengkap Wali', valueOrDots(r.guardian_name, 48));
  drawRow('2.', 'Hubungan Keluarga', valueOrDots(r.guardian_relation, 35));
  drawRow('3.', 'Pekerjaan Wali', valueOrDots(r.guardian_occupation, 35));
  drawRow('4.', 'No. HP / WhatsApp Wali', valueOrDots(r.guardian_phone, 28));

  y += 2.5;
  drawSectionHeader('E. KELENGKAPAN BERKAS PENDAFTARAN & KONFIRMASI PEMBAYARAN');
  ensureSpace(24);
  const pairs: Array<{ left: { key: SpmbDocKey; label: string }; right: { key: SpmbDocKey; label: string } }> = [
    {
      left: { key: 'AKTA_KELAHIRAN', label: 'Fotokopi Akta Kelahiran (1 lembar)' },
      right: { key: 'SKL_IJAZAH', label: 'Fotokopi SKL / Ijazah SD/MI (menyusul)' },
    },
    {
      left: { key: 'KARTU_KELUARGA', label: 'Fotokopi Kartu Keluarga / KK (1 lembar)' },
      right: { key: 'SERTIFIKAT_PRESTASI', label: 'Fotokopi Sertifikat / Piagam (opsional)' },
    },
    {
      left: { key: 'KTP_ORTU_WALI', label: 'Fotokopi KTP Orang Tua / Wali (1 lembar)' },
      right: { key: 'PAS_FOTO_3X4', label: 'Pas Foto 3x4 Terbaru' },
    },
  ];
  const halfW = CONTENT_W / 2;
  pairs.forEach((pair) => {
    doc.setDrawColor(148, 163, 184);
    doc.rect(M_L, y, halfW, 5.5);
    doc.rect(M_L + halfW, y, halfW, 5.5);
    drawCheckbox(M_L + 2, y + 3.9, hasUploadedFile(pair.left.key), pair.left.label);
    drawCheckbox(M_L + halfW + 2, y + 3.9, hasUploadedFile(pair.right.key), pair.right.label);
    y += 5.5;
  });

  const paySummary =
    pay?.method === 'TRANSFER_BANK'
      ? `TRANSFER BANK (${pay.sender_bank || '-'} a.n. ${pay.sender_name || '-'}, Tgl: ${pay.payment_date || '-'}) | Status: ${pay.verification_status}`
      : `BAYAR TUNAI DI SEKOLAH | Keterangan: ${pay?.cash_payment_note || '-'} | Status: ${pay?.verification_status || r.payment_status}`;
  drawRow('Bayar', 'Status & Keterangan Pembayaran', paySummary);

  y += 2.5;
  drawSectionHeader('F. PERNYATAAN ORANG TUA / WALI & CALON MURID');
  ensureSpace(46);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const statementText = `Yang bertanda tangan di bawah ini menyatakan bahwa seluruh data yang diisi pada formulir ini adalah benar dan dapat dipertanggungjawabkan. Apabila calon murid dinyatakan diterima di ${s.nama_sekolah}, kami bersedia mematuhi seluruh tata tertib, aturan akademik, serta program pembinaan karakter dan keislaman yang berlaku di sekolah.`;
  const statementLines = doc.splitTextToSize(statementText, CONTENT_W - 4) as string[];
  doc.text(statementLines, M_L + 2, y + 4);
  y += statementLines.length * 3.5 + 3.5;

  doc.text(
    `${r.declaration_place || s.tempat_ttd || 'Sinjai'}, ${r.declaration_date || (r.registered_at || '').slice(0, 10)}`,
    PAGE_W - M_R - 58,
    y
  );
  y += 3.5;

  const sigColW = CONTENT_W / 3;
  const sigTitles = [
    ['Mengetahui,', 'Orang Tua / Wali Calon Murid'],
    ['', 'Calon Murid'],
    ['Petugas Verifikasi,', `Panitia SPMB ${bundle.academicYear.prefix_year}`],
  ];
  const sigNames = [
    r.father_name || r.mother_name || r.guardian_name || '...........................................',
    r.full_name || '...........................................',
    r.verifier_name || '...........................................',
  ];

  sigTitles.forEach((lines, idx) => {
    const cx = M_L + idx * sigColW + sigColW / 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    lines.forEach((line, lIdx) => {
      if (line) doc.text(line, cx, y + lIdx * 3.5 + 2.5, { align: 'center' });
    });
    doc.setFont('helvetica', 'bold');
    doc.text(`( ${sigNames[idx].slice(0, 26)} )`, cx, y + 22.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text('Nama Terang & Tanda Tangan', cx, y + 26, { align: 'center' });
  });

  // Halaman 2: Kartu Bukti Pendaftaran & Verifikasi QR
  doc.addPage([215, 330], 'portrait');
  y = M_T;
  drawKopSurat();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    `KARTU BUKTI PENDAFTARAN & VERIFIKASI QR SPMB ${bundle.academicYear.code}`,
    PAGE_W / 2,
    y + 4,
    { align: 'center' }
  );
  y += 9;
  doc.setDrawColor(11, 30, 77);
  doc.setLineWidth(0.6);
  doc.rect(M_L, y, CONTENT_W, 56);
  drawQrVector(qrVerifyUrl, M_L + 6, y + 7, 40);
  doc.setFontSize(9.5);
  doc.text(`NO. PENDAFTARAN  : ${r.registration_no}`, M_L + 52, y + 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(`Nama Calon Murid  : ${r.full_name}`, M_L + 52, y + 17);
  doc.text(`Tempat, Tgl Lahir : ${r.birth_place}, ${r.birth_date}`, M_L + 52, y + 23);
  doc.text(`Gelombang         : ${bundle.wave.name}`, M_L + 52, y + 29);
  doc.text(`Status Pendaftaran: ${r.registration_status}`, M_L + 52, y + 35);
  doc.text(`Status Pembayaran : ${r.payment_status}`, M_L + 52, y + 41);
  const waText = s.wa_pelayanan.map((w) => `${w.nomor} (${w.nama})`).join(' / ');
  const waLines = doc.splitTextToSize(`WA Pelayanan      : ${waText}`, CONTENT_W - 56) as string[];
  doc.text(waLines, M_L + 52, y + 47);

  const safeSlug = r.full_name.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const fileName = `SPMB_${bundle.academicYear.prefix_year}_${r.registration_no.replace(/\//g, '_')}_${safeSlug || 'SISWA'}.pdf`;

  return {
    blob: doc.output('blob'),
    fileName,
  };
}
