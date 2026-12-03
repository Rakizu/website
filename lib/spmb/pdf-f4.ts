'use client';

import type { jsPDF } from 'jspdf';
import type { SpmbRegistrantBundle } from '@/lib/spmb/constants';
import {
  F4_BOX_SPEC,
  F4_TABLE_COLS,
  buildBlankPrintBundle,
  buildF4PrintContext,
  formatPaymentSummaryText,
  formatRupiahId,
  hasUploadedDoc,
  isMatchOption,
  splitTextIntoBoxRows,
  textToCharBoxes,
  type F4PrintAcademicMeta,
} from '@/lib/spmb/print-f4-context';

async function fetchImageDataUrl(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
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
  pageCount: number;
}

interface PdfImageAssets {
  yayasanLogo: string | null;
  schoolLogo: string | null;
  sigOrtu: string | null;
  sigSiswa: string | null;
  sigVerifikator: string | null;
}

function addPngSafe(
  doc: jsPDF,
  dataUrl: string | null,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return;
  try {
    const fmt = dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg') ? 'JPEG' : 'PNG';
    doc.addImage(dataUrl, fmt, x, y, w, h);
  } catch {
    // Skip non-decodable embedded image fallback
  }
}

function appendFourSheetF4Bundle(
  doc: jsPDF,
  bundle: SpmbRegistrantBundle,
  QRCodeMod: typeof import('qrcode'),
  assets: PdfImageAssets,
  originUrl?: string,
  mode: 'filled' | 'blank' = 'filled',
  startWithNewPage = false
) {
  if (startWithNewPage) {
    doc.addPage([215, 330], 'portrait');
  }

  const ctx = buildF4PrintContext(bundle, originUrl, mode);
  const r = bundle.registrant;
  const s = ctx.settings;
  const isBlank = ctx.isBlank;
  const sp = ctx.sp;

  // F4 Folio canonical layout: 215mm x 330mm, margins 11mm x 15mm -> 185mm content width
  const M_L = 15;
  const M_R = 15;
  const M_T = 11;
  const PAGE_W = 215;
  const CONTENT_W = 185;
  const C_NO = F4_TABLE_COLS.noMm;
  const C_LBL = F4_TABLE_COLS.labelMm;
  const C_SEP = F4_TABLE_COLS.sepMm;
  const C_VAL_X = M_L + C_NO + C_LBL + C_SEP; // 74.0mm
  const {
    counts: boxCounts,
    stdW,
    stdH,
    streetW,
    streetH,
    villageW,
    villageH,
    regionW,
    regionH,
    parentTtlW,
    parentTtlH,
    metricW,
    metricH,
  } = F4_BOX_SPEC;
  let y = M_T;

  const drawKopFormulir = () => {
    addPngSafe(doc, assets.yayasanLogo, M_L + 5.6, y + 0.5, 19.5, 17.8);
    addPngSafe(doc, assets.schoolLogo, PAGE_W - M_R - 5.6 - 19.8, y + 0.3, 19.8, 18.2);

    doc.setTextColor(0, 0, 0);
    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    doc.text(String(s.nama_yayasan || 'YAYASAN AT THORIQ AL JANNAH').toUpperCase(), PAGE_W / 2, y + 4.1, {
      align: 'center',
    });

    doc.setFont('times', 'bold');
    doc.setFontSize(17.5);
    doc.text(String(s.nama_sekolah || 'SMP IT THORIQUL JANNAH').toUpperCase(), PAGE_W / 2, y + 9.6, {
      align: 'center',
    });

    doc.setFont('times', 'normal');
    doc.setFontSize(9.5);
    doc.text('Alamat : Jl. Lamatti, Kel. Bongki, Kec. Sinjai Utara, Kab. Sinjai', PAGE_W / 2, y + 13.7, {
      align: 'center',
    });

    const emailStr = `Email: ${s.email || 'smpitthoriquljannah@gmail.com'} | Website: `;
    const webStr = s.website || 'smpit-thoriquljannah.sch.id';
    const wEmail = doc.getTextWidth(emailStr);
    const wWeb = doc.getTextWidth(webStr);
    const startLine4X = PAGE_W / 2 - (wEmail + wWeb) / 2;
    doc.text(emailStr, startLine4X, y + 17.7);
    doc.setTextColor(0, 123, 184);
    doc.text(webStr, startLine4X + wEmail, y + 17.7);

    y += 19.6;
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.5);
    doc.line(M_L + 0.5, y + 0.55, PAGE_W - M_R + 0.5, y + 0.55);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.95);
    doc.line(M_L, y, PAGE_W - M_R, y);
    doc.setTextColor(26, 26, 26);
    y += 2.6;
  };

  const drawBanner = (titleText: string) => {
    doc.setFillColor(30, 58, 95); // #1E3A5F
    doc.rect(M_L, y, CONTENT_W, 5.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text(titleText, M_L + 2.1, y + 3.65);
    doc.setTextColor(26, 26, 26);
    y += 5.45;
  };

  const drawCharBoxRow = (
    startX: number,
    topY: number,
    charsArr: string[],
    boxWm: number,
    boxHm: number,
    colorRgb: [number, number, number] = [26, 26, 26],
    isBoldText = false
  ): number => {
    doc.setLineWidth(0.24);
    let cx = startX;
    for (let i = 0; i < charsArr.length; i += 1) {
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(74, 107, 130); // #4A6B82
      doc.rect(cx, topY, boxWm, boxHm, 'FD');
      const ch = charsArr[i];
      if (ch && ch !== ' ') {
        doc.setFont('helvetica', isBoldText ? 'bold' : 'normal');
        doc.setFontSize(boxWm <= 3.62 || boxHm < 3.88 ? 7.2 : 7.9);
        doc.setTextColor(colorRgb[0], colorRgb[1], colorRgb[2]);
        doc.text(String(ch), cx + boxWm / 2, topY + boxHm - 0.95, { align: 'center' });
      }
      cx += boxWm;
    }
    doc.setTextColor(26, 26, 26);
    return cx;
  };

  const drawCheckbox = (
    cx: number,
    baseLineY: number,
    checked: boolean,
    labelText: string,
    fontSizePt = 8.4
  ) => {
    doc.setDrawColor(26, 26, 26);
    doc.setLineWidth(0.24);
    doc.rect(cx, baseLineY - 2.35, 2.5, 2.5);
    if (checked) {
      doc.setLineWidth(0.42);
      doc.line(cx + 0.4, baseLineY - 1.05, cx + 1.05, baseLineY - 0.2);
      doc.line(cx + 1.05, baseLineY - 0.2, cx + 2.2, baseLineY - 2.05);
      doc.setLineWidth(0.24);
    }
    if (labelText) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(fontSizePt);
      doc.setTextColor(26, 26, 26);
      doc.text(labelText, cx + 3.6, baseLineY);
    }
  };

  const drawLabelPrefix = (
    noStr: string,
    labelStr: string,
    rowCenterY: number,
    subLabelStr?: string
  ) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4);
    doc.setTextColor(26, 26, 26);
    doc.text(noStr, M_L + 0.3, rowCenterY);
    doc.text(labelStr, M_L + C_NO + 0.3, rowCenterY);
    if (subLabelStr) {
      doc.setFontSize(7.4);
      doc.text(subLabelStr, M_L + C_NO + 0.3, rowCenterY + 3.4);
      doc.setFontSize(8.4);
    }
    doc.text(':', M_L + C_NO + C_LBL + C_SEP / 2, rowCenterY, { align: 'center' });
  };

  const drawQrVector = (qrText: string, x: number, topY: number, sizeMm: number) => {
    const qr = QRCodeMod.create(qrText, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    const cell = sizeMm / n;
    doc.setFillColor(255, 255, 255);
    doc.rect(x - 0.5, topY - 0.5, sizeMm + 1.0, sizeMm + 1.0, 'F');
    doc.setFillColor(15, 23, 42);
    for (let row = 0; row < n; row += 1) {
      for (let col = 0; col < n; col += 1) {
        if (qr.modules.get(row, col)) {
          doc.rect(x + col * cell, topY + row * cell, cell + 0.04, cell + 0.04, 'F');
        }
      }
    }
  };

  // ================= SHEET 1: KOP + HEADER + BAGIAN A, B, C =================
  drawKopFormulir();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.8);
  doc.setTextColor(30, 58, 95);
  doc.text(
    `FORMULIR PENDAFTARAN SISTEM PENERIMAAN MURID BARU (SPMB) TAHUN AJARAN ${ctx.academicYearCode.replace('/', ' / ')}`,
    PAGE_W / 2,
    y + 3.2,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.8);
  doc.setTextColor(43, 84, 126);
  doc.text(
    'Petunjuk Pengisian: Isilah dengan HURUF KAPITAL menggunakan pulpen hitam (1 huruf/angka per kotak, beri 1 kotak kosong antar kata).',
    PAGE_W / 2,
    y + 7.2,
    { align: 'center' }
  );
  y += 9.8;

  const hdrTopY = y;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(26, 26, 26);
  doc.text('No. Pendaftaran :', M_L + 0.2, hdrTopY + 3.2);
  let nx = drawCharBoxRow(M_L + 25.5, hdrTopY + 0.2, ctx.noParts.yearChars, 3.85, 3.85, [30, 58, 95], true);
  doc.setFont('helvetica', 'normal');
  doc.text('/', nx + 1.4, hdrTopY + 3.2, { align: 'center' });
  nx = drawCharBoxRow(nx + 2.8, hdrTopY + 0.2, ctx.noParts.codeChars, 3.85, 3.85, [30, 58, 95], true);
  doc.setFont('helvetica', 'normal');
  doc.text('/', nx + 1.4, hdrTopY + 3.2, { align: 'center' });
  const seqBoxW = ctx.noParts.seqChars.length > 4 ? 3.3 : 3.85;
  drawCharBoxRow(nx + 2.8, hdrTopY + 0.2, ctx.noParts.seqChars, seqBoxW, 3.85, [30, 58, 95], true);

  const tglLabelX = M_L + 95;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.text('Tgl. Daftar :', tglLabelX, hdrTopY + 3.2);
  let dx = drawCharBoxRow(
    tglLabelX + 17.5,
    hdrTopY + 0.2,
    ctx.tglParts.dayChars,
    3.85,
    3.85,
    [30, 58, 95],
    ctx.tglParts.hasValue
  );
  doc.setFont('helvetica', 'normal');
  doc.text('-', dx + 1.3, hdrTopY + 3.2, { align: 'center' });
  dx = drawCharBoxRow(
    dx + 2.6,
    hdrTopY + 0.2,
    ctx.tglParts.monthChars,
    3.85,
    3.85,
    [30, 58, 95],
    ctx.tglParts.hasValue
  );
  doc.setFont('helvetica', 'normal');
  doc.text('-', dx + 1.3, hdrTopY + 3.2, { align: 'center' });
  drawCharBoxRow(dx + 2.6, hdrTopY + 0.2, ctx.tglParts.yearChars, 3.85, 3.85, [30, 58, 95], true);

  const gelY = hdrTopY + 9.2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.6);
  doc.setTextColor(30, 58, 95);
  doc.text('Gelombang Pendaftaran :', M_L + 0.2, gelY);
  drawCheckbox(M_L + 38.5, gelY, ctx.waveFlags.inden, 'Inden', 8.6);
  drawCheckbox(M_L + 58.5, gelY, ctx.waveFlags.gel1, 'Gelombang I', 8.6);
  drawCheckbox(M_L + 87.5, gelY, ctx.waveFlags.gel2, 'Gelombang II', 8.6);

  const qrSideMm = 15;
  const qrStampX = PAGE_W - M_R - 17;
  drawQrVector(ctx.qrUrl, qrStampX, hdrTopY - 0.5, qrSideMm);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(4.7);
  doc.setTextColor(30, 58, 95);
  doc.text(ctx.qrCaption[0], qrStampX + qrSideMm / 2, hdrTopY + qrSideMm + 1.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(4.3);
  doc.text(ctx.qrCaption[1], qrStampX + qrSideMm / 2, hdrTopY + qrSideMm + 3.4, { align: 'center' });
  doc.setTextColor(26, 26, 26);

  y = hdrTopY + 19.2;

  // BAGIAN A (1..14)
  drawBanner('A. IDENTITAS CALON MURID');

  const namaRowsPdf = splitTextIntoBoxRows(
    isBlank ? '' : r.full_name,
    boxCounts.studentNamePerRow,
    2
  );
  drawLabelPrefix('1.', 'Nama Lengkap (sesuai Akta/Ijazah)', y + 4.7);
  drawCharBoxRow(C_VAL_X, y + 0.3, namaRowsPdf[0], stdW, stdH);
  drawCharBoxRow(C_VAL_X, y + 0.3 + stdH, namaRowsPdf[1], stdW, stdH);
  y += 9.1;

  drawLabelPrefix('2.', 'Nama Panggilan', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.3, textToCharBoxes(isBlank ? '' : r.nickname, boxCounts.nickname), stdW, stdH);
  y += 4.95;

  drawLabelPrefix('3.', 'Jenis Kelamin', y + 3.2);
  drawCheckbox(C_VAL_X, y + 3.2, !isBlank && r.gender === 'Laki-laki', 'Laki-laki', 8.4);
  drawCheckbox(C_VAL_X + 29, y + 3.2, !isBlank && r.gender === 'Perempuan', 'Perempuan', 8.4);
  y += 4.95;

  drawLabelPrefix('4.', 'NISN (10 Digit)', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.3, textToCharBoxes(isBlank ? '' : r.nisn, boxCounts.nisn), stdW, stdH);
  y += 4.95;

  drawLabelPrefix('5.', 'NIK Calon Murid (16 Digit)', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.3, textToCharBoxes(isBlank ? '' : r.student_nik, boxCounts.nik), stdW, stdH);
  y += 4.95;

  drawLabelPrefix('6.', 'Nomor Kartu Keluarga / KK (16 Digit)', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.3, textToCharBoxes(isBlank ? '' : r.family_card_no, boxCounts.kk), stdW, stdH);
  y += 4.95;

  drawLabelPrefix('7.', 'Tempat & Tanggal Lahir', y + 3.1);
  doc.text('Tempat :', C_VAL_X, y + 3.0);
  drawCharBoxRow(C_VAL_X + 12.8, y + 0.2, textToCharBoxes(isBlank ? '' : r.birth_place, boxCounts.birthPlace), stdW, stdH);
  doc.text('Tgl. Lahir :', C_VAL_X, y + 7.5);
  let dobX = drawCharBoxRow(C_VAL_X + 14.5, y + 4.7, ctx.dobParts.dayChars, stdW, stdH);
  doc.text('-', dobX + 1.2, y + 7.5, { align: 'center' });
  dobX = drawCharBoxRow(dobX + 2.4, y + 4.7, ctx.dobParts.monthChars, stdW, stdH);
  doc.text('-', dobX + 1.2, y + 7.5, { align: 'center' });
  drawCharBoxRow(
    dobX + 2.4,
    y + 4.7,
    ctx.dobParts.yearChars,
    stdW,
    stdH,
    ctx.dobParts.hasValue ? [26, 26, 26] : [30, 58, 95],
    !ctx.dobParts.hasValue
  );
  y += 9.3;

  drawLabelPrefix('8.', 'Agama', y + 3.1);
  doc.setFont('helvetica', !isBlank && r.religion && r.religion !== 'Islam' ? 'bold' : 'normal');
  doc.text(isBlank ? 'Islam' : r.religion || 'Islam', C_VAL_X, y + 3.1);
  y += 4.8;

  drawLabelPrefix('9.', 'Anak ke- / Jumlah Saudara', y + 3.1);
  doc.text('Anak ke-', C_VAL_X, y + 3.1);
  const akX = drawCharBoxRow(C_VAL_X + 13.0, y + 0.25, textToCharBoxes(isBlank ? '' : r.child_order, boxCounts.childCount), stdW, stdH);
  doc.text('dari', akX + 1.6, y + 3.1);
  const sdX = drawCharBoxRow(akX + 8.0, y + 0.25, textToCharBoxes(isBlank ? '' : r.siblings_count, boxCounts.childCount), stdW, stdH);
  doc.text('bersaudara', sdX + 1.6, y + 3.1);
  y += 4.95;

  drawLabelPrefix('10.', 'Status dalam Keluarga', y + 3.1);
  drawCheckbox(C_VAL_X, y + 3.1, !isBlank && isMatchOption(r.family_status, 'Anak Kandung'), 'Anak Kandung', 8.4);
  drawCheckbox(C_VAL_X + 31, y + 3.1, !isBlank && isMatchOption(r.family_status, 'Anak Tiri'), 'Anak Tiri', 8.4);
  drawCheckbox(C_VAL_X + 55, y + 3.1, !isBlank && isMatchOption(r.family_status, 'Anak Angkat'), 'Anak Angkat', 8.4);
  y += 4.95;

  drawLabelPrefix('11.', 'Alamat Tempat Tinggal Lengkap', y + 3.1);
  doc.text('Jl./Dusun :', C_VAL_X, y + 3.0);
  drawCharBoxRow(C_VAL_X + 15.6, y + 0.2, textToCharBoxes(isBlank ? '' : r.address_street, boxCounts.addressStreet), streetW, streetH);
  doc.text('RT :', C_VAL_X, y + 7.5);
  let rtwX = drawCharBoxRow(C_VAL_X + 6.2, y + 4.6, textToCharBoxes(isBlank ? '' : r.address_rt, boxCounts.addressRtRw), villageW, villageH);
  doc.text('RW :', rtwX + 1.4, y + 7.5);
  rtwX = drawCharBoxRow(rtwX + 8.6, y + 4.6, textToCharBoxes(isBlank ? '' : r.address_rw, boxCounts.addressRtRw), villageW, villageH);
  doc.text('Desa/Kel :', rtwX + 1.5, y + 7.5);
  drawCharBoxRow(rtwX + 16.5, y + 4.6, textToCharBoxes(isBlank ? '' : r.address_village, boxCounts.addressVillage), villageW, villageH);
  doc.text('Kec :', C_VAL_X, y + 12.0);
  const kkX = drawCharBoxRow(C_VAL_X + 8.0, y + 9.1, textToCharBoxes(isBlank ? '' : r.address_district, boxCounts.addressDistrict), regionW, regionH);
  doc.text('Kab :', kkX + 1.4, y + 12.0);
  drawCharBoxRow(kkX + 9.6, y + 9.1, textToCharBoxes(isBlank ? '' : r.address_regency, boxCounts.addressRegency), regionW, regionH);
  y += 13.8;

  drawLabelPrefix('12.', 'Tempat Tinggal Bersama', y + 3.1);
  drawCheckbox(C_VAL_X, y + 3.1, !isBlank && isMatchOption(r.living_with, 'Orang Tua'), 'Orang Tua', 8.4);
  drawCheckbox(C_VAL_X + 24, y + 3.1, !isBlank && isMatchOption(r.living_with, 'Wali'), 'Wali', 8.4);
  drawCheckbox(C_VAL_X + 40, y + 3.1, !isBlank && isMatchOption(r.living_with, 'Asrama/Pondok'), 'Asrama/Pondok', 8.4);
  drawCheckbox(
    C_VAL_X + 71.5,
    y + 3.1,
    !isBlank && Boolean(ctx.tinggalOther),
    `Lainnya: ${ctx.tinggalOther || '.......................'}`,
    8.4
  );
  y += 4.9;

  drawLabelPrefix('13.', 'Moda Transportasi ke Sekolah', y + 3.1);
  drawCheckbox(C_VAL_X, y + 3.1, !isBlank && isMatchOption(r.transport_mode, 'Jalan Kaki'), 'Jalan Kaki', 8.4);
  drawCheckbox(C_VAL_X + 24, y + 3.1, !isBlank && isMatchOption(r.transport_mode, 'Sepeda'), 'Sepeda', 8.4);
  drawCheckbox(C_VAL_X + 44, y + 3.1, !isBlank && isMatchOption(r.transport_mode, 'Antar Jemput'), 'Antar Jemput', 8.4);
  drawCheckbox(C_VAL_X + 71.5, y + 3.1, !isBlank && isMatchOption(r.transport_mode, 'Angkutan Umum'), 'Angkutan Umum', 8.4);
  y += 4.9;

  drawLabelPrefix('14.', 'No. HP / WhatsApp Aktif', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : r.parent_wa_phone, boxCounts.phone), stdW, stdH);
  y += 6.0;

  // BAGIAN B (1..6)
  drawBanner('B. DATA SEKOLAH ASAL (SD / MI SEDERAJAT)');

  drawLabelPrefix('1.', 'Nama Sekolah Asal', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : r.prev_school_name, boxCounts.prevSchoolName), stdW, stdH);
  y += 4.95;

  drawLabelPrefix('2.', 'Status Sekolah Asal', y + 3.1);
  drawCheckbox(C_VAL_X, y + 3.1, !isBlank && isMatchOption(r.prev_school_status, 'Negeri'), 'Negeri', 8.4);
  drawCheckbox(C_VAL_X + 29, y + 3.1, !isBlank && isMatchOption(r.prev_school_status, 'Swasta'), 'Swasta', 8.4);
  y += 4.9;

  drawLabelPrefix('3.', 'NPSN Sekolah Asal (8 Digit)', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : r.prev_school_npsn, boxCounts.prevSchoolNpsn), stdW, stdH);
  y += 4.95;

  drawLabelPrefix('4.', 'Alamat Sekolah Asal', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : r.prev_school_address, boxCounts.prevSchoolAddress), stdW, stdH);
  y += 4.95;

  drawLabelPrefix('5.', 'Tahun Lulus', y + 3.1);
  const thnCharsPdf = textToCharBoxes(isBlank ? '' : r.graduation_year, boxCounts.graduationYear, ctx.prefixYear.split(''));
  const thnIsDefault = isBlank || !String(r.graduation_year || '').trim();
  drawCharBoxRow(
    C_VAL_X,
    y + 0.25,
    thnCharsPdf,
    stdW,
    stdH,
    thnIsDefault ? [30, 58, 95] : [26, 26, 26],
    thnIsDefault
  );
  y += 4.95;

  drawLabelPrefix('6.', 'Nomor Seri Ijazah / SKL', y + 3.1);
  const sklEndX = drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : r.diploma_serial_no, boxCounts.diplomaSerial), stdW, stdH);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.text('(dapat menyusul)', sklEndX + 2.0, y + 3.0);
  y += 6.0;

  // BAGIAN C (1..8)
  drawBanner('C. DATA PERIODIK, KESEHATAN, KEBUTUHAN KHUSUS & KEAGAMAAN');

  drawLabelPrefix('1.', 'Data Fisik & Golongan Darah', y + 3.0);
  doc.text('Tinggi :', C_VAL_X, y + 3.0);
  let fx = drawCharBoxRow(C_VAL_X + 11.4, y + 0.2, textToCharBoxes(isBlank ? '' : r.height_cm, boxCounts.heightWeight), metricW, metricH);
  doc.text('cm | Berat :', fx + 1.1, y + 3.0);
  fx = drawCharBoxRow(fx + 17.5, y + 0.2, textToCharBoxes(isBlank ? '' : r.weight_kg, boxCounts.heightWeight), metricW, metricH);
  doc.text('kg | Lingk. Kepala :', fx + 1.1, y + 3.0);
  fx = drawCharBoxRow(fx + 26.2, y + 0.2, textToCharBoxes(isBlank ? '' : r.head_circumference_cm, boxCounts.headBlood), metricW, metricH);
  doc.text('cm | Gol. Darah :', fx + 1.1, y + 3.0);
  drawCharBoxRow(fx + 24.4, y + 0.2, textToCharBoxes(isBlank ? '' : r.blood_type, boxCounts.headBlood), metricW, metricH);
  y += 4.9;

  drawLabelPrefix('2.', 'Jarak rumah ke sekolah', y + 3.0);
  const jrkX = drawCharBoxRow(C_VAL_X, y + 0.2, textToCharBoxes(isBlank ? '' : r.home_distance_km, boxCounts.distanceKm), metricW, metricH);
  doc.text('km', jrkX + 1.5, y + 3.0);
  y += 4.9;

  drawLabelPrefix('3.', 'Riwayat Penyakit Berat / Menahun', y + 3.0);
  drawCheckbox(
    C_VAL_X,
    y + 3.0,
    !isBlank && (!ctx.penyakitVal || isMatchOption(ctx.penyakitVal, 'Tidak Ada')),
    'Tidak Ada',
    8.5
  );
  drawCheckbox(
    C_VAL_X + 24,
    y + 3.0,
    ctx.hasPenyakitAda,
    `Ada, sebutkan: ${ctx.hasPenyakitAda ? ctx.penyakitVal : '.'.repeat(55)}`,
    8.5
  );
  y += 4.9;

  drawLabelPrefix('4.', 'Alergi Khusus (Makanan/Obat/dll.)', y + 3.0);
  drawCheckbox(
    C_VAL_X,
    y + 3.0,
    !isBlank && (!ctx.alergiVal || isMatchOption(ctx.alergiVal, 'Tidak Ada')),
    'Tidak Ada',
    8.5
  );
  drawCheckbox(
    C_VAL_X + 24,
    y + 3.0,
    ctx.hasAlergiAda,
    `Ada, sebutkan: ${ctx.hasAlergiAda ? ctx.alergiVal : '.'.repeat(55)}`,
    8.5
  );
  y += 4.9;

  drawLabelPrefix('5.', 'Kebutuhan Khusus Calon Murid', y + 3.1, '(Dapat mencentang lebih dari satu)');
  let ky = y + 3.0;
  const lineStepK = 3.55;
  drawCheckbox(C_VAL_X, ky, !isBlank && (!ctx.kebVal || isMatchOption(ctx.kebVal, 'Tidak Ada')), 'Tidak Ada', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && isMatchOption(ctx.kebVal, 'Netra'), 'Netra (A): hambatan penglihatan (termasuk rabun berat / butuh duduk depan)', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && isMatchOption(ctx.kebVal, 'Rungu'), 'Rungu (B): hambatan pendengaran', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && isMatchOption(ctx.kebVal, 'Grahita Ringan'), 'Grahita Ringan (C) /', 8.2);
  drawCheckbox(C_VAL_X + 35, ky, !isBlank && isMatchOption(ctx.kebVal, 'Grahita Sedang'), 'Grahita Sedang (C1): hambatan intelektual', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && isMatchOption(ctx.kebVal, 'Daksa Ringan'), 'Daksa Ringan (D) /', 8.2);
  drawCheckbox(C_VAL_X + 33, ky, !isBlank && isMatchOption(ctx.kebVal, 'Daksa Sedang'), 'Daksa Sedang (D1): hambatan fisik / motorik', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && isMatchOption(ctx.kebVal, 'Laras'), 'Laras (E): hambatan emosi dan perilaku', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && isMatchOption(ctx.kebVal, 'Wicara'), 'Wicara (F): hambatan bicara / komunikasi', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && isMatchOption(ctx.kebVal, 'Hiperaktif'), 'Hiperaktif (H) / ADHD', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && isMatchOption(ctx.kebVal, 'Cerdas Istimewa'), 'Cerdas Istimewa (I) /', 8.2);
  drawCheckbox(C_VAL_X + 36, ky, !isBlank && isMatchOption(ctx.kebVal, 'Bakat Istimewa'), 'Bakat Istimewa (J)', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && isMatchOption(ctx.kebVal, 'Kesulitan Belajar'), 'Kesulitan Belajar Spesifik (K) (misalnya disleksia, diskalkulia, disgrafia)', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && isMatchOption(ctx.kebVal, 'Autis'), 'Autis (Q)', 8.2);
  ky += lineStepK;
  drawCheckbox(C_VAL_X, ky, !isBlank && Boolean(ctx.kebOther), `Lainnya, sebutkan: ${ctx.kebOther || '.'.repeat(78)}`, 8.2);
  y = ky + 2.2;

  drawLabelPrefix('6.', 'Alat Bantu & Penanganan Khusus', y + 3.0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.text('Alat Bantu:', C_VAL_X, y + 3.0);
  drawCheckbox(C_VAL_X + 15.5, y + 3.0, !isBlank && (!ctx.alatVal || isMatchOption(ctx.alatVal, 'Tidak Ada')), 'Tidak Ada', 7.6);
  drawCheckbox(C_VAL_X + 32.5, y + 3.0, !isBlank && isMatchOption(ctx.alatVal, 'Kacamata'), 'Kacamata', 7.6);
  drawCheckbox(C_VAL_X + 50.0, y + 3.0, !isBlank && isMatchOption(ctx.alatVal, 'Alat Bantu Dengar'), 'Alat Bantu Dengar', 7.6);
  drawCheckbox(C_VAL_X + 76.5, y + 3.0, !isBlank && isMatchOption(ctx.alatVal, 'Kursi Roda'), 'Kursi Roda/Tongkat', 7.6);
  drawCheckbox(
    C_VAL_X + 105.0,
    y + 3.0,
    !isBlank && Boolean(ctx.alatOther),
    `Lainnya: ${String(ctx.alatOther || '...').slice(0, 10)}`,
    7.5
  );

  doc.setFontSize(8.2);
  doc.text('Terapi / Pendampingan Rutin:', C_VAL_X, y + 6.9);
  drawCheckbox(C_VAL_X + 41.5, y + 6.9, !isBlank && (!ctx.terapiVal || isMatchOption(ctx.terapiVal, 'Tidak Ada')), 'Tidak Ada', 8.1);
  drawCheckbox(
    C_VAL_X + 60,
    y + 6.9,
    ctx.hasTerapiAda,
    `Ada, sebutkan: ${ctx.hasTerapiAda ? ctx.terapiVal : '.'.repeat(38)}`,
    8.1
  );

  doc.text(
    `Catatan Khusus untuk Guru / Wali Kelas: ${!isBlank && r.homeroom_notes ? r.homeroom_notes : '.'.repeat(58)}`,
    C_VAL_X,
    y + 10.8
  );
  y += 12.6;

  drawLabelPrefix('7.', "Jumlah Hafalan Al-Qur'an", y + 3.0);
  const jzX = drawCharBoxRow(C_VAL_X, y + 0.2, textToCharBoxes(isBlank ? '' : r.hafalan_juz, boxCounts.hafalanJuz), stdW, stdH);
  doc.setFontSize(8.3);
  doc.text(
    `Juz   (Juz yang dihafal: ${!isBlank && r.hafalan_details ? r.hafalan_details : '.'.repeat(58)})`,
    jzX + 1.8,
    y + 3.0
  );
  y += 5.0;

  drawLabelPrefix('8.', "Kemampuan Membaca Al-Qur'an", y + 3.1);
  drawCheckbox(C_VAL_X, y + 3.1, !isBlank && isMatchOption(r.quran_reading_level, 'Belum Lancar'), 'Belum Lancar', 8.5);
  drawCheckbox(
    C_VAL_X + 30,
    y + 3.1,
    !isBlank && isMatchOption(r.quran_reading_level, 'Lancar') && !isMatchOption(r.quran_reading_level, 'Belum'),
    'Lancar',
    8.5
  );
  drawCheckbox(C_VAL_X + 52, y + 3.1, !isBlank && isMatchOption(r.quran_reading_level, 'Tartil'), 'Tartil / Tajwid Baik', 8.5);

  // ================= SHEET 2: BAGIAN D, E, F =================
  doc.addPage([215, 330], 'portrait');
  y = M_T;
  drawBanner('D. DATA ORANG TUA / WALI');

  const drawParentFullBlock = (
    subTitle: string,
    roleLabel: string,
    parent: {
      name: string;
      nik: string;
      birthPlace: string;
      ttlParts: { dayChars: string[]; monthChars: string[]; yearChars: string[] };
      education: string;
      occupation: string;
      income: string;
      phone: string;
      status: string;
    }
  ) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 58, 95);
    doc.text(subTitle, M_L, y + 3.8);
    y += 5.1;

    drawLabelPrefix('1.', `Nama Lengkap ${roleLabel}`, y + 3.1);
    drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : parent.name, boxCounts.parentName), stdW, stdH);
    y += 4.95;

    drawLabelPrefix('2.', `NIK ${roleLabel} (16 Digit)`, y + 3.1);
    drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : parent.nik, boxCounts.nik), stdW, stdH);
    y += 4.95;

    drawLabelPrefix('3.', 'Tempat, Tanggal Lahir', y + 3.0);
    let tx = drawCharBoxRow(C_VAL_X, y + 0.2, textToCharBoxes(isBlank ? '' : parent.birthPlace, boxCounts.parentBirthPlace), parentTtlW, parentTtlH);
    doc.text(',', tx + 1.1, y + 3.0, { align: 'center' });
    tx = drawCharBoxRow(tx + 2.3, y + 0.2, parent.ttlParts.dayChars, parentTtlW, parentTtlH);
    doc.text('-', tx + 1.1, y + 3.0, { align: 'center' });
    tx = drawCharBoxRow(tx + 2.3, y + 0.2, parent.ttlParts.monthChars, parentTtlW, parentTtlH);
    doc.text('-', tx + 1.1, y + 3.0, { align: 'center' });
    drawCharBoxRow(tx + 2.3, y + 0.2, parent.ttlParts.yearChars, parentTtlW, parentTtlH);
    y += 4.9;

    drawLabelPrefix('4.', 'Pendidikan Terakhir', y + 3.1);
    drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : parent.education, boxCounts.parentEducation), stdW, stdH);
    y += 4.95;

    drawLabelPrefix('5.', 'Pekerjaan Utama', y + 3.1);
    drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : parent.occupation, boxCounts.parentOccupation), stdW, stdH);
    y += 4.95;

    drawLabelPrefix('6.', 'Penghasilan per Bulan', y + 3.1);
    drawCheckbox(C_VAL_X, y + 3.1, !isBlank && isMatchOption(parent.income, '< Rp 1'), '< Rp 1.000.000', 8.4);
    drawCheckbox(
      C_VAL_X + 31,
      y + 3.1,
      !isBlank && (isMatchOption(parent.income, '1 - 3') || isMatchOption(parent.income, '1 – 3')),
      'Rp 1 - 3 Juta',
      8.4
    );
    drawCheckbox(
      C_VAL_X + 61,
      y + 3.1,
      !isBlank && (isMatchOption(parent.income, '3 - 5') || isMatchOption(parent.income, '3 – 5')),
      'Rp 3 - 5 Juta',
      8.4
    );
    drawCheckbox(C_VAL_X + 91, y + 3.1, !isBlank && isMatchOption(parent.income, '> Rp 5'), '> Rp 5.000.000', 8.4);
    y += 4.9;

    drawLabelPrefix('7.', `No. HP / WhatsApp ${roleLabel}`, y + 3.1);
    drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : parent.phone, boxCounts.phone), stdW, stdH);
    y += 4.95;

    drawLabelPrefix('8.', `Status ${roleLabel}`, y + 3.1);
    drawCheckbox(C_VAL_X, y + 3.1, !isBlank && isMatchOption(parent.status, 'Masih Hidup'), 'Masih Hidup', 8.4);
    drawCheckbox(C_VAL_X + 34, y + 3.1, !isBlank && isMatchOption(parent.status, 'Meninggal'), 'Sudah Meninggal', 8.4);
    y += 5.5;
  };

  drawParentFullBlock('I. Data Ayah Kandung', 'Ayah', {
    name: r.father_name,
    nik: r.father_nik,
    birthPlace: r.father_birth_place,
    ttlParts: ctx.ayahTtlParts,
    education: r.father_education,
    occupation: r.father_occupation,
    income: r.father_income,
    phone: r.father_phone,
    status: r.father_status,
  });
  y += 1.2;
  drawParentFullBlock('II. Data Ibu Kandung', 'Ibu', {
    name: r.mother_name,
    nik: r.mother_nik,
    birthPlace: r.mother_birth_place,
    ttlParts: ctx.ibuTtlParts,
    education: r.mother_education,
    occupation: r.mother_occupation,
    income: r.mother_income,
    phone: r.mother_phone,
    status: r.mother_status,
  });
  y += 1.2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 95);
  doc.text('III. Data Wali (Diisi apabila calon murid tidak tinggal bersama orang tua kandung)', M_L, y + 3.8);
  y += 5.1;

  drawLabelPrefix('1.', 'Nama Lengkap Wali', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : r.guardian_name, boxCounts.parentName), stdW, stdH);
  y += 4.95;

  drawLabelPrefix('2.', 'Hubungan Keluarga', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : r.guardian_relation, boxCounts.guardianRelation), stdW, stdH);
  y += 4.95;

  drawLabelPrefix('3.', 'Pekerjaan Wali', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : r.guardian_occupation, boxCounts.parentOccupation), stdW, stdH);
  y += 4.95;

  drawLabelPrefix('4.', 'No. HP / WhatsApp Wali', y + 3.1);
  drawCharBoxRow(C_VAL_X, y + 0.25, textToCharBoxes(isBlank ? '' : r.guardian_phone, boxCounts.phone), stdW, stdH);
  y += 6.8;

  // BAGIAN E (2 borderless columns, 5 items)
  drawBanner('E. KELENGKAPAN BERKAS PENDAFTARAN (DIISI OLEH PANITIA)');
  const eRows = [
    [
      { key: 'AKTA_KELAHIRAN' as const, txt: 'Fotokopi Akta Kelahiran (1 lembar)' },
      { key: 'SKL_IJAZAH' as const, txt: 'Fotokopi SKL / Ijazah SD/MI (menyusul jika belum terbit)' },
    ],
    [
      { key: 'KARTU_KELUARGA' as const, txt: 'Fotokopi Kartu Keluarga / KK (1 lembar)' },
      { key: 'SERTIFIKAT_PRESTASI' as const, txt: 'Fotokopi Sertifikat Prestasi / Piagam Tahfidz (jika ada)' },
    ],
    [{ key: 'KTP_ORTU_WALI' as const, txt: 'Fotokopi KTP Orang Tua / Wali (1 lembar)' }, null],
  ];
  eRows.forEach((pair) => {
    const left = pair[0];
    const right = pair[1];
    if (left) {
      drawCheckbox(M_L + 0.5, y + 3.6, !isBlank && hasUploadedDoc(ctx.files, left.key), left.txt, 8.4);
    }
    if (right) {
      drawCheckbox(M_L + 93, y + 3.6, !isBlank && hasUploadedDoc(ctx.files, right.key), right.txt, 8.4);
    }
    y += 5.2;
  });
  y += 2.2;

  // BAGIAN F
  drawBanner('F. PERNYATAAN ORANG TUA / WALI & CALON MURID');
  y += 1.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(26, 26, 26);
  const quoteText = `Yang bertanda tangan di bawah ini menyatakan bahwa seluruh data yang diisi pada formulir ini adalah benar dan dapat dipertanggungjawabkan. Apabila calon murid dinyatakan diterima di ${s.nama_sekolah || 'SMP IT Thoriqul Jannah'}, kami bersedia mematuhi seluruh tata tertib, aturan akademik, serta program pembinaan karakter dan keislaman yang berlaku di sekolah.`;
  const quoteLines = doc.splitTextToSize(quoteText, CONTENT_W) as string[];
  doc.text(quoteLines, M_L, y + 3.2);
  y += quoteLines.length * 3.8 + 2.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text(sp.tanggalPernyataan, PAGE_W - M_R, y + 2, { align: 'right' });
  y += 6.5;

  const sigColW = CONTENT_W / 3;
  const sigTitles = [
    ['Mengetahui,', 'Orang Tua / Wali Calon Murid'],
    ['Calon Murid', ''],
    ['Petugas Verifikasi,', `Panitia SPMB ${ctx.prefixYear}`],
  ];
  const sigImgs = isBlank ? [null, null, null] : [assets.sigOrtu, assets.sigSiswa, assets.sigVerifikator];
  const sigNames = isBlank
    ? ['............................................', '............................................', '............................................']
    : [
        r.father_name || r.mother_name || r.guardian_name || '............................................',
        r.full_name || '............................................',
        r.verifier_name || '............................................',
      ];
  sigTitles.forEach((parts, idx) => {
    const cx = M_L + idx * sigColW + sigColW / 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    parts.forEach((part, lineIdx) => {
      if (part) doc.text(part, cx, y + lineIdx * 3.7, { align: 'center' });
    });
    addPngSafe(doc, sigImgs[idx], cx - 15, y + 6, 30, 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    const sigLines = doc.splitTextToSize(`( ${String(sigNames[idx])} )`, sigColW - 4);
    doc.text(sigLines, cx, y + 20.3, { align: 'center' });
    doc.setFontSize(8);
    doc.text('Nama Terang & Tanda Tangan', cx, y + 20.3 + Math.max(1, sigLines.length) * 3.4, { align: 'center' });
  });

  // ================= SHEET 3: KARTU BUKTI PENDAFTARAN, QR & PEMBAYARAN =================
  doc.addPage([215, 330], 'portrait');
  y = M_T;
  drawKopFormulir();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 58, 95);
  doc.text(
    `KARTU BUKTI PENDAFTARAN, VERIFIKASI QR & PEMBAYARAN SPMB ${ctx.academicYearCode}`,
    PAGE_W / 2,
    y + 4,
    { align: 'center' }
  );
  y += 9;
  doc.setDrawColor(30, 58, 95);
  doc.setLineWidth(0.6);
  doc.rect(M_L, y, CONTENT_W, 74);
  drawQrVector(ctx.qrUrl, M_L + 6, y + 6, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.text(ctx.qrCaption[0], M_L + 25, y + 48.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.text(ctx.qrCaption[1], M_L + 25, y + 52, { align: 'center' });

  doc.setTextColor(26, 26, 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`NO. PENDAFTARAN   : ${r.registration_no || '-'}`, M_L + 52, y + 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Waktu Keluar      : ${ctx.qrCaption[1]}`, M_L + 52, y + 16.5);
  doc.text(
    `Nama Calon Murid  : ${isBlank ? '.'.repeat(50) : r.full_name || '-'}`,
    M_L + 52,
    y + 23
  );
  const ttlDisplay = isBlank
    ? '.'.repeat(50)
    : [r.birth_place, r.birth_date].filter(Boolean).join(', ') || '-';
  doc.text(
    `Tempat, Tgl Lahir : ${ttlDisplay}`,
    M_L + 52,
    y + 29.5
  );
  doc.text(`Gelombang         : ${ctx.waveName || '-'}`, M_L + 52, y + 36);
  doc.text(`Status Pendaftaran: ${r.registration_status || '-'}`, M_L + 52, y + 42.5);
  doc.text(
    `Pas Foto 3x4      : ${!isBlank && hasUploadedDoc(ctx.files, 'PAS_FOTO_3X4') ? 'SUDAH DIUNGGAH' : 'MENYUSUL / DIBAWA SAAT VERIFIKASI'}`,
    M_L + 52,
    y + 49
  );
  const nominalText = formatRupiahId(s.nominal_pendaftaran || 150000).replace(',-', '');
  const paySummary = isBlank
    ? `Metode: [ ] Transfer Bank (${nominalText}) | [ ] Bayar Tunai di Sekolah`
    : formatPaymentSummaryText(ctx.payment, r.payment_status, s.nominal_pendaftaran || 150000);
  const payLines = doc.splitTextToSize(`Pembayaran        : ${paySummary}`, CONTENT_W - 56) as string[];
  doc.text(payLines, M_L + 52, y + 55.5);
  const panitiaLines = doc.splitTextToSize(`Panitia Pelayanan : ${ctx.panitiaPelayananText}`, CONTENT_W - 56) as string[];
  doc.text(panitiaLines, M_L + 52, y + 66.5);

  // ================= SHEET 4: SURAT PERNYATAAN PESERTA DIDIK BARU 1:1 .docx =================
  doc.addPage([215, 330], 'portrait');
  y = M_T;
  const SP_L = 16;
  const SP_W = PAGE_W - SP_L * 2; // 183mm
  addPngSafe(doc, assets.yayasanLogo, SP_L + 1, y, 20, 18.8);
  addPngSafe(doc, assets.schoolLogo, PAGE_W - SP_L - 21, y, 20, 18.8);

  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(20, 69, 47); // #14452F
  doc.text(String(s.nama_yayasan || 'YAYASAN AT THORIQ AL JANNAH').toUpperCase(), PAGE_W / 2, y + 3.8, {
    align: 'center',
  });
  doc.setFontSize(7.5);
  doc.setTextColor(17, 17, 17);
  doc.text('SK KEMENKUMHAM REPUBLIK INDONESIA NOMOR AHU 0015895.AH.01.04 TAHUN 2017', PAGE_W / 2, y + 7.5, {
    align: 'center',
  });
  doc.text('AKTA NOTARIS M. ERWIN SYUKRI, S.H., M.KN. NOMOR 84', PAGE_W / 2, y + 10.7, { align: 'center' });
  doc.setFontSize(13);
  doc.setTextColor(20, 69, 47);
  doc.text(String(s.nama_sekolah || 'SMPIT THORIQUL JANNAH').toUpperCase(), PAGE_W / 2, y + 15.2, {
    align: 'center',
  });
  doc.setFont('times', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(17, 17, 17);
  doc.text('Jl. Lamatti, Kel. Bongki, Kec. Sinjai Utara, Kab. Sinjai, Kode Pos 92615', PAGE_W / 2, y + 18.8, {
    align: 'center',
  });

  y += 20.8;
  doc.setDrawColor(20, 69, 47);
  doc.setLineWidth(0.55);
  doc.line(SP_L, y, PAGE_W - SP_L, y);
  doc.line(SP_L, y + 1.0, PAGE_W - SP_L, y + 1.0);
  y += 4.5;

  const spBoxW = 55;
  const spBoxX = PAGE_W - SP_L - spBoxW;
  doc.setFillColor(240, 247, 244); // #F0F7F4
  doc.setDrawColor(20, 69, 47);
  doc.setLineWidth(0.24);
  doc.rect(spBoxX, y, spBoxW, 6.2, 'FD');
  doc.setFont('times', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 69, 47);
  doc.text('No. SPMB : ', spBoxX + 1.5, y + 4.3);
  doc.setFont('times', sp.noSpmb ? 'bold' : 'normal');
  doc.setTextColor(17, 17, 17);
  doc.text(sp.noSpmb || '...........................', spBoxX + 18.8, y + 4.3);
  y += 12.2;

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(17, 17, 17);
  const spTitle = 'SURAT PERNYATAAN PESERTA DIDIK BARU';
  doc.text(spTitle, PAGE_W / 2, y, { align: 'center' });
  const spTitleW = doc.getTextWidth(spTitle);
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.3);
  doc.line(PAGE_W / 2 - spTitleW / 2, y + 0.7, PAGE_W / 2 + spTitleW / 2, y + 0.7);
  y += 5.0;
  doc.setFontSize(10);
  doc.text(`TAHUN PELAJARAN ${sp.tahunPelajaran}`, PAGE_W / 2, y, { align: 'center' });
  y += 8.0;

  doc.setFont('times', 'normal');
  doc.setFontSize(10.2);
  doc.text('Saya yang bertanda tangan di bawah ini:', SP_L, y);
  y += 5.5;

  const spLblW = 45;
  const spSepW = 4;
  const spValW = SP_W - spLblW - spSepW;
  const drawSpRow = (
    label: string,
    valText: string,
    customFn?: (vx: number, vy: number) => void
  ) => {
    let rh = 6.2;
    let lines: string[] = [];
    if (!customFn) {
      const t = String(valText || '');
      lines = t ? (doc.splitTextToSize(t, spValW - 2) as string[]) : [];
      rh = Math.max(6.2, (lines.length || 1) * 4.5 + 1.7);
    }
    doc.setFont('times', 'normal');
    doc.setFontSize(10.2);
    doc.setTextColor(17, 17, 17);
    doc.text(label, SP_L + 0.35, y + 4.3);
    doc.text(':', SP_L + spLblW + 0.35, y + 4.3);
    if (customFn) {
      customFn(SP_L + spLblW + spSepW + 0.4, y + 4.3);
    } else if (lines.length > 0) {
      doc.setFont('times', 'bold');
      doc.text(lines, SP_L + spLblW + spSepW + 0.4, y + 4.3);
    }
    doc.setDrawColor(102, 102, 102);
    doc.setLineWidth(0.24);
    const lineY = y + rh - 0.6;
    const vxStart = SP_L + spLblW + spSepW;
    for (let dxDot = vxStart; dxDot < vxStart + spValW; dxDot += 1.5) {
      doc.line(dxDot, lineY, Math.min(dxDot + 0.6, vxStart + spValW), lineY);
    }
    y += rh;
  };

  drawSpRow('Nama Lengkap Siswa', sp.namaSiswa);
  drawSpRow('Jenis Kelamin', '', (vx, vy) => {
    doc.setFont('times', sp.jenisKelamin === 'Laki-laki' ? 'bold' : 'normal');
    doc.text('Laki-laki', vx, vy);
    if (sp.jenisKelamin === 'Perempuan') {
      doc.setDrawColor(17, 17, 17);
      doc.line(vx - 0.4, vy - 1.2, vx + 15.2, vy - 1.2);
    }
    doc.setFont('times', 'normal');
    doc.text('/', vx + 16.5, vy);
    doc.setFont('times', sp.jenisKelamin === 'Perempuan' ? 'bold' : 'normal');
    doc.text('Perempuan', vx + 19.5, vy);
    if (sp.jenisKelamin === 'Laki-laki') {
      doc.setDrawColor(17, 17, 17);
      doc.line(vx + 19.0, vy - 1.2, vx + 38.0, vy - 1.2);
    }
    doc.setFont('times', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(85, 85, 85);
    doc.text('(coret yang tidak perlu)', vx + 41.5, vy);
    doc.setTextColor(17, 17, 17);
  });
  drawSpRow('Nama Orang Tua / Wali', sp.ortuNama);
  drawSpRow('Pekerjaan / Hubungan', '', (vx, vy) => {
    if (sp.pekerjaanHubungan) {
      doc.setFont('times', 'bold');
      doc.setFontSize(10.2);
      doc.text(sp.pekerjaanHubungan, vx, vy);
    }
    doc.setFont('times', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(85, 85, 85);
    doc.text('(isi hubungan jika wali)', SP_L + spLblW + spSepW + 78, vy);
    doc.setTextColor(17, 17, 17);
  });
  drawSpRow('Alamat Lengkap', sp.alamatLengkap);
  drawSpRow('No. Telepon / HP (WA)', sp.noHpWa);
  y += 5.8;

  doc.setFont('times', 'normal');
  doc.setFontSize(10.2);
  doc.text(
    'Dengan sungguh-sungguh, penuh kesadaran, dan atas persetujuan orang tua/wali, saya menyatakan bersedia:',
    SP_L,
    y
  );
  y += 5.5;

  const drawSpPoint = (numStr: string, bodyStr: string, indentMm = 0, boldNum = true) => {
    const numW = 5.5;
    doc.setFont('times', boldNum ? 'bold' : 'normal');
    doc.setFontSize(10.2);
    doc.text(numStr, SP_L + indentMm, y);
    doc.setFont('times', 'normal');
    const wrapped = doc.splitTextToSize(bodyStr, SP_W - indentMm - numW) as string[];
    doc.text(wrapped, SP_L + indentMm + numW, y);
    y += wrapped.length * 4.5 + 1.6;
  };

  drawSpPoint('1.', 'Belajar dengan tekun serta menjaga nama baik diri sendiri, keluarga, dan sekolah.', 1.5, true);
  drawSpPoint(
    '2.',
    'Menaati Tata Tertib Sekolah serta mengikuti kegiatan intrakurikuler, kokurikuler, ekstrakurikuler, dan OSIS.',
    1.5,
    true
  );
  drawSpPoint('3.', 'Melengkapi buku pelajaran pribadi yang ditetapkan dan tidak disediakan sekolah.', 1.5, true);
  drawSpPoint('4.', 'Menerima sanksi sekolah apabila melanggar ketentuan, hingga dikembalikan kepada orang tua.', 1.5, true);
  drawSpPoint(
    '5.',
    `Memenuhi kewajiban biaya pendidikan bulanan Tahun Pelajaran ${sp.tahunPelajaran} kepada Yayasan At Thoriq Al Jannah (yang ditanggung oleh orang tua/wali) dengan rincian:`,
    1.5,
    true
  );

  const feeX = SP_L + 7;
  const fCol1 = 68;
  const fCol2 = 42;
  const fCol3 = 52;
  const feeRows: Array<[string, string, string, boolean]> = [
    ['SPP Bulanan', formatRupiahId(sp.sppRp), 'per bulan', false],
    ['Ekstrakurikuler', formatRupiahId(sp.ekskulRp), 'per bulan', false],
    ['Total Kewajiban Bulanan', formatRupiahId(sp.totalBulananRp), 'per bulan', true],
  ];
  feeRows.forEach(([lbl, amt, unit, isTotal]) => {
    if (isTotal) {
      doc.setFillColor(238, 246, 241); // #EEF6F1
      doc.rect(feeX, y, fCol1 + fCol2 + fCol3, 5.8, 'F');
    }
    doc.setDrawColor(191, 191, 191);
    doc.setLineWidth(0.2);
    doc.rect(feeX, y, fCol1, 5.8);
    doc.rect(feeX + fCol1, y, fCol2, 5.8);
    doc.rect(feeX + fCol1 + fCol2, y, fCol3, 5.8);
    if (isTotal) {
      doc.setDrawColor(20, 69, 47);
      doc.setLineWidth(0.32);
      doc.line(feeX, y + 5.8, feeX + fCol1 + fCol2 + fCol3, y + 5.8);
    }
    doc.setFont('times', isTotal ? 'bold' : 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(isTotal ? 20 : 17, isTotal ? 69 : 17, isTotal ? 47 : 17);
    doc.text(lbl, feeX + 1.8, y + 4.1);
    doc.text(amt, feeX + fCol1 + fCol2 - 1.8, y + 4.1, { align: 'right' });
    doc.text(unit, feeX + fCol1 + fCol2 + fCol3 / 2, y + 4.1, { align: 'center' });
    y += 5.8;
  });
  y += 4.0;

  doc.setFont('times', 'bolditalic');
  doc.setFontSize(9.5);
  doc.setTextColor(155, 28, 28); // #9B1C1C
  doc.text('Pembayaran dilakukan mulai tanggal 1 dan paling lambat tanggal 10 setiap bulan berjalan.', SP_L + 6, y);
  doc.setTextColor(17, 17, 17);
  y += 5.2;

  drawSpPoint('6.', 'Mengikuti ketentuan administrasi apabila mengundurkan diri sebagai peserta didik:', 1.5, true);
  drawSpPoint(
    'a.',
    `Menanggung biaya administrasi 50%, jika mengundurkan diri setelah pengembalian formulir s.d. Maret ${sp.prefixYear}.`,
    6.5,
    false
  );
  drawSpPoint(
    'b.',
    `Menanggung biaya administrasi 75%, jika mengundurkan diri pada rentang April - Juni ${sp.prefixYear}.`,
    6.5,
    false
  );
  drawSpPoint(
    'c.',
    `Uang pangkal tidak dapat ditarik kembali, jika mengundurkan diri mulai tanggal 1 Juli ${sp.prefixYear}.`,
    6.5,
    false
  );
  y += 3.5;

  doc.setFont('times', 'normal');
  doc.setFontSize(10.2);
  doc.text(
    'Demikian surat pernyataan ini saya buat dengan sebenar-benarnya untuk dilaksanakan sebagaimana mestinya.',
    SP_L,
    y
  );
  y += 7.5;

  doc.text(sp.tanggalPernyataan, PAGE_W - SP_L - 6, y, { align: 'right' });
  y += 6.2;

  const spLeftCx = SP_L + 45.7;
  const spRightCx = PAGE_W - SP_L - 45.7;
  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.text('Mengetahui dan Menyetujui,', spLeftCx, y, { align: 'center' });
  doc.text('Yang Membuat Pernyataan,', spRightCx, y, { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(10.2);
  doc.text('Orang Tua / Wali', spLeftCx, y + 4.4, { align: 'center' });
  doc.text('Peserta Didik', spRightCx, y + 4.4, { align: 'center' });

  if (!isBlank) {
    addPngSafe(doc, assets.sigOrtu, spLeftCx - 16, y + 6.5, 32, 12.5);
    addPngSafe(doc, assets.sigSiswa, spRightCx - 16, y + 6.5, 32, 12.5);
  }

  doc.setFont('times', 'bold');
  doc.setFontSize(9.5);
  const ortuSigLines = doc.splitTextToSize(
    `(${sp.ortuNama ? ` ${sp.ortuNama} ` : '........................................................'})`,
    84
  );
  const siswaSigLines = doc.splitTextToSize(
    `(${sp.namaSiswa ? ` ${sp.namaSiswa} ` : '........................................................'})`,
    84
  );
  doc.text(ortuSigLines, spLeftCx, y + 21.5, { align: 'center' });
  doc.text(siswaSigLines, spRightCx, y + 21.5, { align: 'center' });
  const sigSubOffset = Math.max(ortuSigLines.length, siswaSigLines.length) * 3.8 + 0.5;
  doc.setFont('times', 'normal');
  doc.setFontSize(8.5);
  doc.text('Nama jelas dan tanda tangan', spLeftCx, y + 21.5 + sigSubOffset, { align: 'center' });
  doc.text('Nama jelas dan tanda tangan', spRightCx, y + 21.5 + sigSubOffset, { align: 'center' });
}

/**
 * Generates an official 4-sheet F4 Folio (215mm x 330mm) SPMB PDF matching PrintSpmbF4.html 1:1
 * (Sheet 1: Form A-C, Sheet 2: Form D-F, Sheet 3: QR Registration Card, Sheet 4: Surat Pernyataan).
 */
export async function generateSpmbF4Pdf(
  bundle: SpmbRegistrantBundle,
  originUrl?: string
): Promise<GeneratedF4Pdf> {
  const [{ jsPDF }, QRCodeMod, yayasanLogo, schoolLogo, sigOrtu, sigSiswa, sigVerifikator] =
    await Promise.all([
      import('jspdf'),
      import('qrcode'),
      fetchImageDataUrl('/uploads/yayasan-logo.png'),
      fetchImageDataUrl('/uploads/school-logo.png'),
      fetchImageDataUrl(bundle.signedSignatures?.ortuUrl),
      fetchImageDataUrl(bundle.signedSignatures?.siswaUrl),
      fetchImageDataUrl(bundle.signedSignatures?.verifikatorUrl),
    ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [215, 330],
  });

  appendFourSheetF4Bundle(
    doc,
    bundle,
    QRCodeMod,
    { yayasanLogo, schoolLogo, sigOrtu, sigSiswa, sigVerifikator },
    originUrl,
    'filled',
    false
  );

  const r = bundle.registrant;
  const safeSlug = String(r.full_name || '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const regNoSafe = String(r.registration_no || 'FORM').replace(/\//g, '_');
  const fileName = `SPMB_${bundle.academicYear.prefix_year}_${regNoSafe}_${safeSlug || 'SISWA'}.pdf`;

  return {
    blob: doc.output('blob'),
    fileName,
    pageCount: doc.getNumberOfPages(),
  };
}

/**
 * Generates an empty 4-sheet F4 Folio (215mm x 330mm) blank registration kit PDF for offline intake.
 */
export async function generateBlankSpmbF4Pdf(
  academicYear?: Partial<F4PrintAcademicMeta>,
  waveName = '',
  originUrl?: string
): Promise<GeneratedF4Pdf> {
  const [{ jsPDF }, QRCodeMod, yayasanLogo, schoolLogo] = await Promise.all([
    import('jspdf'),
    import('qrcode'),
    fetchImageDataUrl('/uploads/yayasan-logo.png'),
    fetchImageDataUrl('/uploads/school-logo.png'),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [215, 330],
  });

  const blankBundle = buildBlankPrintBundle(academicYear, waveName);
  appendFourSheetF4Bundle(
    doc,
    blankBundle,
    QRCodeMod,
    { yayasanLogo, schoolLogo, sigOrtu: null, sigSiswa: null, sigVerifikator: null },
    originUrl,
    'blank',
    false
  );

  const prefixYear = blankBundle.academicYear.prefix_year || '2027';
  return {
    blob: doc.output('blob'),
    fileName: `SPMB_${prefixYear}_BLANGKO_FORMULIR_F4.pdf`,
    pageCount: doc.getNumberOfPages(),
  };
}
