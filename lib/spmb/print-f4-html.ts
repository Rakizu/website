'use client';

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
  valueOrDots,
  type F4PrintAcademicMeta,
  type F4PrintContext,
} from '@/lib/spmb/print-f4-context';

function escapeHtml(raw: string | number | null | undefined): string {
  return String(raw === undefined || raw === null ? '' : raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildQrSvgFromMatrix(
  modules: { size: number; get: (row: number, col: number) => number | boolean },
  pxSize: number
): string {
  const n = modules.size;
  const cell = pxSize / n;
  let rects = '';
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (modules.get(r, c)) {
        rects += `<rect x="${(c * cell).toFixed(2)}" y="${(r * cell).toFixed(2)}" width="${(cell + 0.1).toFixed(2)}" height="${(cell + 0.1).toFixed(2)}" fill="#0F172A"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${pxSize}" viewBox="0 0 ${pxSize} ${pxSize}" role="img" aria-label="QR Verifikasi Pendaftaran"><rect width="${pxSize}" height="${pxSize}" fill="#FFFFFF"/>${rects}</svg>`;
}

const F4_PRINT_STYLES =
  '@page{size:215mm 330mm;margin:11mm 15mm;}' +
  '*{box-sizing:border-box;}' +
  'body{margin:0;padding:0;background:#E2E8F0;color:#1A1A1A;font-family:\'Carlito\',\'Calibri\',Arial,sans-serif;font-size:9pt;text-align:left;}' +
  '.f4-sheet{width:215mm;min-height:330mm;margin:6mm auto;padding:11mm 15mm;background:#FFFFFF;box-shadow:0 6px 24px rgba(15,23,42,0.14);}' +
  '.formulir-wrap .docx-sec{background:#1E3A5F;color:#FFFFFF;font-weight:bold;font-size:9.2pt;padding:0.9mm 2.1mm;margin:0 0 0.7mm 0;}' +
  '.docx-tbl{width:185mm;table-layout:fixed;border-collapse:collapse;border:none;font-size:8.4pt;line-height:1.2;}' +
  '.docx-tbl td{border:none;text-align:left;}' +
  '.sp-wrap{font-family:\'Times New Roman\',Times,serif;font-size:10.5pt;color:#111111;line-height:1.34;}' +
  '.sp-tbl{border-collapse:collapse;border:none;}' +
  '.sp-tbl td{border:none;text-align:left;}' +
  '.sp-li{display:flex;gap:1.5mm;margin-bottom:1.1mm;text-align:left;}' +
  '.sp-num{font-weight:bold;min-width:4.5mm;}' +
  '.sp-sub{display:flex;gap:1.5mm;padding-left:5mm;margin-bottom:0.8mm;text-align:left;}' +
  '.sp-sub span:first-child{min-width:4.5mm;}' +
  '.print-toolbar{position:sticky;top:0;z-index:20;padding:10px 16px;background:#0B1E4D;color:#FFFFFF;border-bottom:2px solid #c79a45;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-family:Arial,sans-serif;}' +
  '.print-btn{padding:9px 16px;font-weight:bold;font-size:13px;background:#c79a45;color:#141D33;border:none;border-radius:8px;cursor:pointer;}' +
  '@media print{body{background:#FFFFFF;}.f4-sheet{width:185mm;min-height:auto;margin:0 auto;padding:0;box-shadow:none;}.f4-sheet-break{page-break-before:always;break-before:page;}-webkit-print-color-adjust:exact;print-color-adjust:exact;.no-print{display:none!important;}}';

function wrapSpmbF4HtmlShell(
  documentTitle: string,
  toolbarRightLabel: string,
  sheetsBodyHtml: string
): string {
  return (
    `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${escapeHtml(documentTitle)}</title>` +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Carlito:ital,wght@0,400;0,700;1,400;1,700&display=swap">' +
    `<style>${F4_PRINT_STYLES}</style></head><body>` +
    '<div class="no-print print-toolbar">' +
    '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
    '<button type="button" onclick="window.print()" class="print-btn">Cetak / Simpan PDF Ukuran F4 (215mm x 330mm)</button>' +
    '<span style="font-size:12px;color:#E2E8F0;">Pilih kertas <strong>F4 / Folio (215 x 330 mm)</strong>, Margin <strong>Default / None</strong>, dan Scale <strong>100%</strong>.</span>' +
    '</div>' +
    `<span style="font-size:12px;color:#e3c179;font-weight:bold;">${escapeHtml(toolbarRightLabel)}</span>` +
    '</div>' +
    sheetsBodyHtml +
    '</body></html>'
  );
}

export function buildSpmbF4SheetsFragment(
  ctx: F4PrintContext,
  qrModules: { size: number; get: (row: number, col: number) => number | boolean },
  assetOriginUrl?: string,
  pageBreakFirstSheet = false
): string {
  const r = ctx.bundle.registrant;
  const s = ctx.settings;
  const isBlank = ctx.isBlank;
  const sp = ctx.sp;
  const origin =
    assetOriginUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  const yayasanLogoSrc = `${origin}/uploads/yayasan-logo.png`;
  const schoolLogoSrc = `${origin}/uploads/school-logo.png`;

  const logoLHtml = `<img src="${escapeHtml(yayasanLogoSrc)}" alt="Logo Yayasan" style="height:18.3mm;width:20.1mm;object-fit:contain;">`;
  const logoRHtml = `<img src="${escapeHtml(schoolLogoSrc)}" alt="Logo Sekolah" style="height:18.7mm;width:20.4mm;object-fit:contain;">`;

  const qrSvgHdr = buildQrSvgFromMatrix(qrModules, 56);
  const qrSvgCard = buildQrSvgFromMatrix(qrModules, 124);

  const { counts: boxCounts, stdW, stdH, streetW, streetH, villageW, villageH, regionW, regionH, parentTtlW, parentTtlH, metricW, metricH } = F4_BOX_SPEC;

  const renderBoxes = (
    charsArr: string[],
    wMm: number = stdW,
    hMm: number = stdH,
    isPrefilled = false
  ): string => {
    const boxW = Number(wMm || stdW).toFixed(2);
    const boxH = Number(hMm || stdH).toFixed(2);
    const fsPt = wMm <= 3.62 || hMm < 3.88 ? '7.2pt' : '7.9pt';
    const txtClr = isPrefilled ? '#1E3A5F' : '#1A1A1A';
    const cells = charsArr
      .map((ch) => {
        const display = ch && ch !== ' ' ? escapeHtml(ch) : '&nbsp;';
        return `<td style="width:${boxW}mm;height:${boxH}mm;min-width:${boxW}mm;max-width:${boxW}mm;border:0.7pt solid #4A6B82;background:#FFFFFF;text-align:center;vertical-align:middle;padding:0;font-size:${fsPt};font-weight:bold;color:${txtClr};line-height:1;">${display}</td>`;
      })
      .join('');
    return `<table style="display:inline-table;width:auto;border-collapse:collapse;margin:0;vertical-align:middle;"><tr>${cells}</tr></table>`;
  };

  const cb = (checked: boolean, lblHtml: string): string => {
    const mark = checked
      ? '<svg viewBox="0 0 12 12" style="width:2.3mm;height:2.3mm;display:block;"><path d="M2 6.3 L4.8 9 L10 2.8" fill="none" stroke="#111111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : '';
    return `<span style="display:inline-flex;align-items:center;gap:1.1mm;white-space:nowrap;"><span style="width:2.65mm;height:2.65mm;border:0.85pt solid #111111;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;box-sizing:border-box;">${mark}</span><span>${lblHtml}</span></span>`;
  };

  const formRow = (noStr: string, lblHtml: string, valHtml: string, topAlign = false): string => {
    const va = topAlign ? 'vertical-align:top;' : 'vertical-align:middle;';
    return `<tr><td style="width:${F4_TABLE_COLS.noMm}mm;padding:0.45mm 0.3mm;${va}">${escapeHtml(noStr)}</td><td style="width:${F4_TABLE_COLS.labelMm}mm;padding:0.45mm 0.3mm;${va}">${lblHtml}</td><td style="width:${F4_TABLE_COLS.sepMm}mm;text-align:center;padding:0.45mm 0.15mm;${va}">:</td><td style="width:${F4_TABLE_COLS.valueMm}mm;padding:0.45mm 0.3mm;${va}">${valHtml}</td></tr>`;
  };

  const kopFormulirHtml =
    '<div style="display:flex;align-items:center;justify-content:space-between;padding:0 5.5mm 1.2mm 5.5mm;border-bottom:3pt solid #000000;box-shadow:0 1.2px 0 rgba(0,0,0,0.22);margin-bottom:2.2mm;">' +
    `<div style="width:21mm;flex-shrink:0;text-align:left;">${logoLHtml}</div>` +
    '<div style="flex:1;text-align:center;font-family:\'Times New Roman\',Times,serif;color:#000000;line-height:1.15;">' +
    `<div style="font-size:11pt;font-weight:normal;">${escapeHtml((s.nama_yayasan || 'YAYASAN AT THORIQ AL JANNAH').toUpperCase())}</div>` +
    `<div style="font-size:17.5pt;font-weight:bold;letter-spacing:0.2px;">${escapeHtml((s.nama_sekolah || 'SMP IT THORIQUL JANNAH').toUpperCase())}</div>` +
    '<div style="font-size:9.5pt;">Alamat : Jl. Lamatti, Kel. Bongki, Kec. Sinjai Utara, Kab. Sinjai</div>' +
    `<div style="font-size:9.5pt;">Email: <span style="color:#0563C1;text-decoration:underline;">${escapeHtml(s.email || 'smpitthoriquljannah@gmail.com')}</span> | Website: <span style="color:#007BB8;">${escapeHtml(s.website || 'smpit-thoriquljannah.sch.id')}</span></div>` +
    '</div>' +
    `<div style="width:21mm;flex-shrink:0;text-align:right;">${logoRHtml}</div>` +
    '</div>';

  const seqBoxW = ctx.noParts.seqChars.length > 4 ? 3.35 : 3.9;
  const thnDefault = isBlank || !String(r.graduation_year || '').trim();
  const namaRowsHtml = splitTextIntoBoxRows(
    isBlank ? '' : r.full_name,
    boxCounts.studentNamePerRow,
    2
  );

  const parentBlockHtml = (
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
  ): string => {
    return (
      `<div style="font-size:9pt;font-weight:bold;color:#1E3A5F;margin:1.2mm 0 0.7mm 0;">${escapeHtml(subTitle)}</div>` +
      '<table class="docx-tbl">' +
      formRow('1.', `Nama Lengkap ${escapeHtml(roleLabel)}`, renderBoxes(textToCharBoxes(isBlank ? '' : parent.name, boxCounts.parentName), stdW, stdH)) +
      formRow('2.', `NIK ${escapeHtml(roleLabel)} (16 Digit)`, renderBoxes(textToCharBoxes(isBlank ? '' : parent.nik, boxCounts.nik), stdW, stdH)) +
      formRow(
        '3.',
        'Tempat, Tanggal Lahir',
        `<div style="display:flex;align-items:center;gap:1.05mm;white-space:nowrap;">${renderBoxes(textToCharBoxes(isBlank ? '' : parent.birthPlace, boxCounts.parentBirthPlace), parentTtlW, parentTtlH)}<span>,</span>${renderBoxes(parent.ttlParts.dayChars, parentTtlW, parentTtlH)}<span>-</span>${renderBoxes(parent.ttlParts.monthChars, parentTtlW, parentTtlH)}<span>-</span>${renderBoxes(parent.ttlParts.yearChars, parentTtlW, parentTtlH)}</div>`
      ) +
      formRow('4.', 'Pendidikan Terakhir', renderBoxes(textToCharBoxes(isBlank ? '' : parent.education, boxCounts.parentEducation), stdW, stdH)) +
      formRow('5.', 'Pekerjaan Utama', renderBoxes(textToCharBoxes(isBlank ? '' : parent.occupation, boxCounts.parentOccupation), stdW, stdH)) +
      formRow(
        '6.',
        'Penghasilan per Bulan',
        '<div style="display:flex;gap:5.5mm;flex-wrap:nowrap;align-items:center;">' +
          cb(!isBlank && isMatchOption(parent.income, '< Rp 1'), '&lt; Rp 1.000.000') +
          cb(!isBlank && (isMatchOption(parent.income, '1 - 3') || isMatchOption(parent.income, '1 – 3')), 'Rp 1 - 3 Juta') +
          cb(!isBlank && (isMatchOption(parent.income, '3 - 5') || isMatchOption(parent.income, '3 – 5')), 'Rp 3 - 5 Juta') +
          cb(!isBlank && isMatchOption(parent.income, '> Rp 5'), '&gt; Rp 5.000.000') +
          '</div>'
      ) +
      formRow('7.', `No. HP / WhatsApp ${escapeHtml(roleLabel)}`, renderBoxes(textToCharBoxes(isBlank ? '' : parent.phone, boxCounts.phone), stdW, stdH)) +
      formRow(
        '8.',
        `Status ${escapeHtml(roleLabel)}`,
        '<div style="display:flex;gap:10mm;align-items:center;">' +
          cb(!isBlank && isMatchOption(parent.status, 'Masih Hidup'), 'Masih Hidup') +
          cb(!isBlank && isMatchOption(parent.status, 'Meninggal'), 'Sudah Meninggal') +
          '</div>'
      ) +
      '</table>'
    );
  };

  const formPage1Html =
    `<section class="f4-sheet${pageBreakFirstSheet ? ' f4-sheet-break' : ''} formulir-wrap">` +
    kopFormulirHtml +
    `<div style="text-align:center;font-size:11pt;font-weight:bold;color:#1E3A5F;line-height:1.15;">FORMULIR PENDAFTARAN SISTEM PENERIMAAN MURID BARU (SPMB) TAHUN AJARAN ${escapeHtml(ctx.academicYearCode.replace('/', ' / '))}</div>` +
    '<div style="text-align:center;font-size:7.8pt;font-style:italic;color:#2B547E;margin:0.5mm 0 2.0mm 0;">Petunjuk Pengisian: Isilah dengan HURUF KAPITAL menggunakan pulpen hitam (1 huruf/angka per kotak, beri 1 kotak kosong antar kata).</div>' +
    '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:2mm;margin-bottom:1.8mm;">' +
    '<div style="flex:1;min-width:0;">' +
    '<div style="display:flex;align-items:center;gap:4.5mm;flex-wrap:nowrap;margin-bottom:1.6mm;">' +
    `<div style="display:inline-flex;align-items:center;gap:1.1mm;white-space:nowrap;"><span style="margin-right:1mm;">No. Pendaftaran :</span>${renderBoxes(ctx.noParts.yearChars, 3.85, 3.85, true)}<span>/</span>${renderBoxes(ctx.noParts.codeChars, 3.85, 3.85, true)}<span>/</span>${renderBoxes(ctx.noParts.seqChars, seqBoxW, 3.85, true)}</div>` +
    `<div style="display:inline-flex;align-items:center;gap:1.1mm;white-space:nowrap;"><span style="margin-right:1mm;">Tgl. Daftar :</span>${renderBoxes(ctx.tglParts.dayChars, 3.85, 3.85, ctx.tglParts.hasValue)}<span>-</span>${renderBoxes(ctx.tglParts.monthChars, 3.85, 3.85, ctx.tglParts.hasValue)}<span>-</span>${renderBoxes(ctx.tglParts.yearChars, 3.85, 3.85, true)}</div>` +
    '</div>' +
    `<div style="display:flex;align-items:center;gap:6mm;white-space:nowrap;"><strong style="color:#1E3A5F;">Gelombang Pendaftaran :</strong>${cb(ctx.waveFlags.inden, 'Inden')}${cb(ctx.waveFlags.gel1, 'Gelombang I')}${cb(ctx.waveFlags.gel2, 'Gelombang II')}</div>` +
    '</div>' +
    `<div style="width:18mm;flex-shrink:0;text-align:center;line-height:1.1;">${qrSvgHdr}<div style="font-size:4.8pt;font-weight:bold;color:#1E3A5F;margin-top:0.4mm;">${escapeHtml(ctx.qrCaption[0])}</div><div style="font-size:4.2pt;color:#475569;">${escapeHtml(ctx.qrCaption[1])}</div></div>` +
    '</div>' +
    '<div class="docx-sec">A. IDENTITAS CALON MURID</div>' +
    '<table class="docx-tbl" style="margin-bottom:1.4mm;">' +
    formRow(
      '1.',
      'Nama Lengkap (sesuai Akta/Ijazah)',
      `<div style="display:flex;flex-direction:column;gap:0;">${renderBoxes(namaRowsHtml[0], stdW, stdH)}<div style="margin-top:-0.7pt;">${renderBoxes(namaRowsHtml[1], stdW, stdH)}</div></div>`
    ) +
    formRow('2.', 'Nama Panggilan', renderBoxes(textToCharBoxes(isBlank ? '' : r.nickname, boxCounts.nickname), stdW, stdH)) +
    formRow(
      '3.',
      'Jenis Kelamin',
      `<div style="display:flex;gap:10mm;align-items:center;">${cb(!isBlank && r.gender === 'Laki-laki', 'Laki-laki')}${cb(!isBlank && r.gender === 'Perempuan', 'Perempuan')}</div>`
    ) +
    formRow('4.', 'NISN (10 Digit)', renderBoxes(textToCharBoxes(isBlank ? '' : r.nisn, boxCounts.nisn), stdW, stdH)) +
    formRow('5.', 'NIK Calon Murid (16 Digit)', renderBoxes(textToCharBoxes(isBlank ? '' : r.student_nik, boxCounts.nik), stdW, stdH)) +
    formRow('6.', 'Nomor Kartu Keluarga / KK (16 Digit)', renderBoxes(textToCharBoxes(isBlank ? '' : r.family_card_no, boxCounts.kk), stdW, stdH)) +
    formRow(
      '7.',
      'Tempat &amp; Tanggal Lahir',
      `<div style="display:flex;flex-direction:column;gap:0.7mm;"><div style="display:flex;align-items:center;gap:1.1mm;white-space:nowrap;"><span>Tempat :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.birth_place, boxCounts.birthPlace), stdW, stdH)}</div><div style="display:flex;align-items:center;gap:1.1mm;white-space:nowrap;"><span>Tgl. Lahir :</span>${renderBoxes(ctx.dobParts.dayChars, stdW, stdH)}<span>-</span>${renderBoxes(ctx.dobParts.monthChars, stdW, stdH)}<span>-</span>${renderBoxes(ctx.dobParts.yearChars, stdW, stdH, !ctx.dobParts.hasValue)}</div></div>`,
      true
    ) +
    formRow('8.', 'Agama', escapeHtml(isBlank ? 'Islam' : r.religion || 'Islam')) +
    formRow(
      '9.',
      'Anak ke- / Jumlah Saudara',
      `<div style="display:flex;align-items:center;gap:1.5mm;white-space:nowrap;"><span>Anak ke-</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.child_order, boxCounts.childCount), stdW, stdH)}<span>dari</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.siblings_count, boxCounts.childCount), stdW, stdH)}<span>bersaudara</span></div>`
    ) +
    formRow(
      '10.',
      'Status dalam Keluarga',
      `<div style="display:flex;gap:7mm;align-items:center;">${cb(!isBlank && isMatchOption(r.family_status, 'Anak Kandung'), 'Anak Kandung')}${cb(!isBlank && isMatchOption(r.family_status, 'Anak Tiri'), 'Anak Tiri')}${cb(!isBlank && isMatchOption(r.family_status, 'Anak Angkat'), 'Anak Angkat')}</div>`
    ) +
    formRow(
      '11.',
      'Alamat Tempat Tinggal Lengkap',
      `<div style="display:flex;flex-direction:column;gap:0.7mm;"><div style="display:flex;align-items:center;gap:1.0mm;white-space:nowrap;"><span>Jl./Dusun :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.address_street, boxCounts.addressStreet), streetW, streetH)}</div><div style="display:flex;align-items:center;gap:0.95mm;white-space:nowrap;"><span>RT :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.address_rt, boxCounts.addressRtRw), villageW, villageH)}<span style="margin-left:0.9mm;">RW :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.address_rw, boxCounts.addressRtRw), villageW, villageH)}<span style="margin-left:0.9mm;">Desa/Kel :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.address_village, boxCounts.addressVillage), villageW, villageH)}</div><div style="display:flex;align-items:center;gap:0.95mm;white-space:nowrap;"><span>Kec :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.address_district, boxCounts.addressDistrict), regionW, regionH)}<span style="margin-left:0.9mm;">Kab :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.address_regency, boxCounts.addressRegency), regionW, regionH)}</div></div>`,
      true
    ) +
    formRow(
      '12.',
      'Tempat Tinggal Bersama',
      `<div style="display:flex;gap:4.5mm;align-items:center;flex-wrap:nowrap;">${cb(!isBlank && isMatchOption(r.living_with, 'Orang Tua'), 'Orang Tua')}${cb(!isBlank && isMatchOption(r.living_with, 'Wali'), 'Wali')}${cb(!isBlank && isMatchOption(r.living_with, 'Asrama/Pondok'), 'Asrama/Pondok')}${cb(!isBlank && Boolean(ctx.tinggalOther), `Lainnya: ${escapeHtml(ctx.tinggalOther || '.......................')}`)}</div>`
    ) +
    formRow(
      '13.',
      'Moda Transportasi ke Sekolah',
      `<div style="display:flex;gap:4.5mm;align-items:center;flex-wrap:nowrap;">${cb(!isBlank && isMatchOption(r.transport_mode, 'Jalan Kaki'), 'Jalan Kaki')}${cb(!isBlank && isMatchOption(r.transport_mode, 'Sepeda'), 'Sepeda')}${cb(!isBlank && isMatchOption(r.transport_mode, 'Antar Jemput'), 'Antar Jemput')}${cb(!isBlank && isMatchOption(r.transport_mode, 'Angkutan Umum'), 'Angkutan Umum')}</div>`
    ) +
    formRow('14.', 'No. HP / WhatsApp Aktif', renderBoxes(textToCharBoxes(isBlank ? '' : r.parent_wa_phone, boxCounts.phone), stdW, stdH)) +
    '</table>' +
    '<div class="docx-sec">B. DATA SEKOLAH ASAL (SD / MI SEDERAJAT)</div>' +
    '<table class="docx-tbl" style="margin-bottom:1.4mm;">' +
    formRow('1.', 'Nama Sekolah Asal', renderBoxes(textToCharBoxes(isBlank ? '' : r.prev_school_name, boxCounts.prevSchoolName), stdW, stdH)) +
    formRow(
      '2.',
      'Status Sekolah Asal',
      `<div style="display:flex;gap:10mm;align-items:center;">${cb(!isBlank && isMatchOption(r.prev_school_status, 'Negeri'), 'Negeri')}${cb(!isBlank && isMatchOption(r.prev_school_status, 'Swasta'), 'Swasta')}</div>`
    ) +
    formRow('3.', 'NPSN Sekolah Asal (8 Digit)', renderBoxes(textToCharBoxes(isBlank ? '' : r.prev_school_npsn, boxCounts.prevSchoolNpsn), stdW, stdH)) +
    formRow('4.', 'Alamat Sekolah Asal', renderBoxes(textToCharBoxes(isBlank ? '' : r.prev_school_address, boxCounts.prevSchoolAddress), stdW, stdH)) +
    formRow('5.', 'Tahun Lulus', renderBoxes(textToCharBoxes(isBlank ? '' : r.graduation_year, boxCounts.graduationYear, ctx.prefixYear.split('')), stdW, stdH, thnDefault)) +
    formRow(
      '6.',
      'Nomor Seri Ijazah / SKL',
      `<div style="display:flex;align-items:center;gap:1.8mm;white-space:nowrap;">${renderBoxes(textToCharBoxes(isBlank ? '' : r.diploma_serial_no, boxCounts.diplomaSerial), stdW, stdH)}<span>(dapat menyusul)</span></div>`
    ) +
    '</table>' +
    '<div class="docx-sec">C. DATA PERIODIK, KESEHATAN, KEBUTUHAN KHUSUS &amp; KEAGAMAAN</div>' +
    '<table class="docx-tbl">' +
    formRow(
      '1.',
      'Data Fisik &amp; Golongan Darah',
      `<div style="display:flex;align-items:center;gap:1.05mm;white-space:nowrap;"><span>Tinggi :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.height_cm, boxCounts.heightWeight), metricW, metricH)}<span>cm | Berat :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.weight_kg, boxCounts.heightWeight), metricW, metricH)}<span>kg | Lingk. Kepala :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.head_circumference_cm, boxCounts.headBlood), metricW, metricH)}<span>cm | Gol. Darah :</span>${renderBoxes(textToCharBoxes(isBlank ? '' : r.blood_type, boxCounts.headBlood), metricW, metricH)}</div>`
    ) +
    formRow(
      '2.',
      'Jarak rumah ke sekolah',
      `<div style="display:flex;align-items:center;gap:1.4mm;white-space:nowrap;">${renderBoxes(textToCharBoxes(isBlank ? '' : r.home_distance_km, boxCounts.distanceKm), metricW, metricH)}<span>km</span></div>`
    ) +
    formRow(
      '3.',
      'Riwayat Penyakit Berat / Menahun',
      `<div style="display:flex;align-items:center;gap:4.5mm;flex-wrap:nowrap;">${cb(!isBlank && (!ctx.penyakitVal || isMatchOption(ctx.penyakitVal, 'Tidak Ada')), 'Tidak Ada')}${cb(ctx.hasPenyakitAda, `Ada, sebutkan: ${escapeHtml(ctx.hasPenyakitAda ? ctx.penyakitVal : '.'.repeat(62))}`)}</div>`
    ) +
    formRow(
      '4.',
      'Alergi Khusus (Makanan/Obat/dll.)',
      `<div style="display:flex;align-items:center;gap:4.5mm;flex-wrap:nowrap;">${cb(!isBlank && (!ctx.alergiVal || isMatchOption(ctx.alergiVal, 'Tidak Ada')), 'Tidak Ada')}${cb(ctx.hasAlergiAda, `Ada, sebutkan: ${escapeHtml(ctx.hasAlergiAda ? ctx.alergiVal : '.'.repeat(62))}`)}</div>`
    ) +
    formRow(
      '5.',
      'Kebutuhan Khusus Calon Murid<br><span style="font-size:7.6pt;">(Dapat mencentang lebih dari satu)</span>',
      '<div style="display:flex;flex-direction:column;gap:0.35mm;font-size:8.3pt;line-height:1.25;">' +
        `<div>${cb(!isBlank && (!ctx.kebVal || isMatchOption(ctx.kebVal, 'Tidak Ada')), 'Tidak Ada')}</div>` +
        `<div>${cb(!isBlank && isMatchOption(ctx.kebVal, 'Netra'), 'Netra (A): hambatan penglihatan (termasuk rabun berat / butuh duduk depan)')}</div>` +
        `<div>${cb(!isBlank && isMatchOption(ctx.kebVal, 'Rungu'), 'Rungu (B): hambatan pendengaran')}</div>` +
        `<div style="display:flex;gap:2.5mm;align-items:center;">${cb(!isBlank && isMatchOption(ctx.kebVal, 'Grahita Ringan'), 'Grahita Ringan (C) /')}${cb(!isBlank && isMatchOption(ctx.kebVal, 'Grahita Sedang'), 'Grahita Sedang (C1): hambatan intelektual')}</div>` +
        `<div style="display:flex;gap:2.5mm;align-items:center;">${cb(!isBlank && isMatchOption(ctx.kebVal, 'Daksa Ringan'), 'Daksa Ringan (D) /')}${cb(!isBlank && isMatchOption(ctx.kebVal, 'Daksa Sedang'), 'Daksa Sedang (D1): hambatan fisik / motorik')}</div>` +
        `<div>${cb(!isBlank && isMatchOption(ctx.kebVal, 'Laras'), 'Laras (E): hambatan emosi dan perilaku')}</div>` +
        `<div>${cb(!isBlank && isMatchOption(ctx.kebVal, 'Wicara'), 'Wicara (F): hambatan bicara / komunikasi')}</div>` +
        `<div>${cb(!isBlank && isMatchOption(ctx.kebVal, 'Hiperaktif'), 'Hiperaktif (H) / ADHD')}</div>` +
        `<div style="display:flex;gap:2.5mm;align-items:center;">${cb(!isBlank && isMatchOption(ctx.kebVal, 'Cerdas Istimewa'), 'Cerdas Istimewa (I) /')}${cb(!isBlank && isMatchOption(ctx.kebVal, 'Bakat Istimewa'), 'Bakat Istimewa (J)')}</div>` +
        `<div>${cb(!isBlank && isMatchOption(ctx.kebVal, 'Kesulitan Belajar'), 'Kesulitan Belajar Spesifik (K) (misalnya disleksia, diskalkulia, disgrafia)')}</div>` +
        `<div>${cb(!isBlank && isMatchOption(ctx.kebVal, 'Autis'), 'Autis (Q)')}</div>` +
        `<div>${cb(!isBlank && Boolean(ctx.kebOther), `Lainnya, sebutkan: ${escapeHtml(ctx.kebOther || '.'.repeat(80))}`)}</div>` +
        '</div>',
      true
    ) +
    formRow(
      '6.',
      'Alat Bantu &amp; Penanganan Khusus',
      '<div style="display:flex;flex-direction:column;gap:0.45mm;font-size:7.65pt;line-height:1.25;">' +
        `<div style="display:flex;gap:1.45mm;align-items:center;flex-wrap:nowrap;white-space:nowrap;"><span>Alat Bantu:</span>${cb(!isBlank && (!ctx.alatVal || isMatchOption(ctx.alatVal, 'Tidak Ada')), 'Tidak Ada')}${cb(!isBlank && isMatchOption(ctx.alatVal, 'Kacamata'), 'Kacamata')}${cb(!isBlank && isMatchOption(ctx.alatVal, 'Alat Bantu Dengar'), 'Alat Bantu Dengar')}${cb(!isBlank && isMatchOption(ctx.alatVal, 'Kursi Roda'), 'Kursi Roda/Tongkat')}${cb(!isBlank && Boolean(ctx.alatOther), `Lainnya: ${escapeHtml(String(ctx.alatOther || '.....').slice(0, 10))}`)}</div>` +
        `<div style="display:flex;gap:2.5mm;align-items:center;flex-wrap:nowrap;"><span>Terapi / Pendampingan Rutin:</span>${cb(!isBlank && (!ctx.terapiVal || isMatchOption(ctx.terapiVal, 'Tidak Ada')), 'Tidak Ada')}${cb(ctx.hasTerapiAda, `Ada, sebutkan: ${escapeHtml(ctx.hasTerapiAda ? ctx.terapiVal : '.'.repeat(42))}`)}</div>` +
        `<div>Catatan Khusus untuk Guru / Wali Kelas: ${escapeHtml(!isBlank && r.homeroom_notes ? r.homeroom_notes : '.'.repeat(64))}</div>` +
        '</div>',
      true
    ) +
    formRow(
      '7.',
      "Jumlah Hafalan Al-Qur'an",
      `<div style="display:flex;align-items:center;gap:1.5mm;white-space:nowrap;">${renderBoxes(textToCharBoxes(isBlank ? '' : r.hafalan_juz, boxCounts.hafalanJuz), stdW, stdH)}<span>Juz &nbsp;&nbsp;(Juz yang dihafal: ${escapeHtml(!isBlank && r.hafalan_details ? r.hafalan_details : '.'.repeat(58))})</span></div>`
    ) +
    formRow(
      '8.',
      "Kemampuan Membaca Al-Qur'an",
      `<div style="display:flex;gap:8mm;align-items:center;">${cb(!isBlank && isMatchOption(r.quran_reading_level, 'Belum Lancar'), 'Belum Lancar')}${cb(!isBlank && isMatchOption(r.quran_reading_level, 'Lancar') && !isMatchOption(r.quran_reading_level, 'Belum'), 'Lancar')}${cb(!isBlank && isMatchOption(r.quran_reading_level, 'Tartil'), 'Tartil / Tajwid Baik')}</div>`
    ) +
    '</table>' +
    '</section>';

  const formPage2Html =
    '<section class="f4-sheet f4-sheet-break formulir-wrap">' +
    '<div class="docx-sec">D. DATA ORANG TUA / WALI</div>' +
    parentBlockHtml('I. Data Ayah Kandung', 'Ayah', {
      name: r.father_name,
      nik: r.father_nik,
      birthPlace: r.father_birth_place,
      ttlParts: ctx.ayahTtlParts,
      education: r.father_education,
      occupation: r.father_occupation,
      income: r.father_income,
      phone: r.father_phone,
      status: r.father_status,
    }) +
    parentBlockHtml('II. Data Ibu Kandung', 'Ibu', {
      name: r.mother_name,
      nik: r.mother_nik,
      birthPlace: r.mother_birth_place,
      ttlParts: ctx.ibuTtlParts,
      education: r.mother_education,
      occupation: r.mother_occupation,
      income: r.mother_income,
      phone: r.mother_phone,
      status: r.mother_status,
    }) +
    '<div style="font-size:9pt;font-weight:bold;color:#1E3A5F;margin:1.2mm 0 0.7mm 0;">III. Data Wali (Diisi apabila calon murid tidak tinggal bersama orang tua kandung)</div>' +
    '<table class="docx-tbl" style="margin-bottom:2mm;">' +
    formRow('1.', 'Nama Lengkap Wali', renderBoxes(textToCharBoxes(isBlank ? '' : r.guardian_name, boxCounts.parentName), stdW, stdH)) +
    formRow('2.', 'Hubungan Keluarga', renderBoxes(textToCharBoxes(isBlank ? '' : r.guardian_relation, boxCounts.guardianRelation), stdW, stdH)) +
    formRow('3.', 'Pekerjaan Wali', renderBoxes(textToCharBoxes(isBlank ? '' : r.guardian_occupation, boxCounts.parentOccupation), stdW, stdH)) +
    formRow('4.', 'No. HP / WhatsApp Wali', renderBoxes(textToCharBoxes(isBlank ? '' : r.guardian_phone, boxCounts.phone), stdW, stdH)) +
    '</table>' +
    '<div class="docx-sec">E. KELENGKAPAN BERKAS PENDAFTARAN (DIISI OLEH PANITIA)</div>' +
    '<table class="docx-tbl" style="margin-bottom:2.2mm;">' +
    `<tr><td style="width:92.5mm;padding:0.7mm 0.5mm;">${cb(!isBlank && hasUploadedDoc(ctx.files, 'AKTA_KELAHIRAN'), 'Fotokopi Akta Kelahiran (1 lembar)')}</td><td style="width:92.5mm;padding:0.7mm 0.5mm;">${cb(!isBlank && hasUploadedDoc(ctx.files, 'SKL_IJAZAH'), 'Fotokopi SKL / Ijazah SD/MI (menyusul jika belum terbit)')}</td></tr>` +
    `<tr><td style="padding:0.7mm 0.5mm;">${cb(!isBlank && hasUploadedDoc(ctx.files, 'KARTU_KELUARGA'), 'Fotokopi Kartu Keluarga / KK (1 lembar)')}</td><td style="padding:0.7mm 0.5mm;">${cb(!isBlank && hasUploadedDoc(ctx.files, 'SERTIFIKAT_PRESTASI'), 'Fotokopi Sertifikat Prestasi / Piagam Tahfidz (jika ada)')}</td></tr>` +
    `<tr><td style="padding:0.7mm 0.5mm;">${cb(!isBlank && hasUploadedDoc(ctx.files, 'KTP_ORTU_WALI'), 'Fotokopi KTP Orang Tua / Wali (1 lembar)')}</td><td style="padding:0.7mm 0.5mm;">&nbsp;</td></tr>` +
    '</table>' +
    '<div class="docx-sec">F. PERNYATAAN ORANG TUA / WALI &amp; CALON MURID</div>' +
    `<p style="margin:1.8mm 0 1.8mm 0;font-size:8.5pt;line-height:1.32;color:#1A1A1A;">Yang bertanda tangan di bawah ini menyatakan bahwa seluruh data yang diisi pada formulir ini adalah benar dan dapat dipertanggungjawabkan. Apabila calon murid dinyatakan diterima di ${escapeHtml(s.nama_sekolah || 'SMP IT Thoriqul Jannah')}, kami bersedia mematuhi seluruh tata tertib, aturan akademik, serta program pembinaan karakter dan keislaman yang berlaku di sekolah.</p>` +
    `<div style="text-align:right;font-size:9pt;font-weight:bold;color:#1A1A1A;margin:1.2mm 0 2.5mm 0;">${escapeHtml(sp.tanggalPernyataan)}</div>` +
    '<table class="docx-tbl" style="width:185mm;"><tr>' +
    '<td style="width:61.5mm;text-align:center;vertical-align:top;padding:0.5mm;">' +
    '<div style="font-size:8.5pt;font-weight:bold;min-height:8.2mm;line-height:1.22;margin-bottom:1.5mm;">Mengetahui,<br>Orang Tua / Wali Calon Murid</div>' +
    `<div style="height:12mm;display:flex;align-items:center;justify-content:center;">${ctx.ttdOrtuUrl ? `<img src="${escapeHtml(ctx.ttdOrtuUrl)}" alt="TTD Orang Tua" style="max-height:11.5mm;">` : ''}</div>` +
    `<div style="font-size:7.4pt;line-height:1.25;">( ${escapeHtml(isBlank ? '............................................' : valueOrDots(String(r.father_name || r.mother_name || r.guardian_name || ''), 26))}\u00A0)</div><div style="font-size:8pt;">Nama Terang &amp; Tanda Tangan</div>` +
    '</td>' +
    '<td style="width:62mm;text-align:center;vertical-align:top;padding:0.5mm;">' +
    '<div style="font-size:8.5pt;font-weight:bold;min-height:8.2mm;line-height:1.22;margin-bottom:1.5mm;">Calon Murid</div>' +
    `<div style="height:12mm;display:flex;align-items:center;justify-content:center;">${ctx.ttdSiswaUrl ? `<img src="${escapeHtml(ctx.ttdSiswaUrl)}" alt="TTD Calon Murid" style="max-height:11.5mm;">` : ''}</div>` +
    `<div style="font-size:7.4pt;line-height:1.25;">( ${escapeHtml(isBlank ? '............................................' : valueOrDots(String(r.full_name || ''), 26))}\u00A0)</div><div style="font-size:8pt;">Nama Terang &amp; Tanda Tangan</div>` +
    '</td>' +
    '<td style="width:61.5mm;text-align:center;vertical-align:top;padding:0.5mm;">' +
    `<div style="font-size:8.5pt;font-weight:bold;min-height:8.2mm;line-height:1.22;margin-bottom:1.5mm;">Petugas Verifikasi,<br>Panitia SPMB ${escapeHtml(ctx.prefixYear)}</div>` +
    `<div style="height:12mm;display:flex;align-items:center;justify-content:center;">${ctx.ttdVerifikatorUrl ? `<img src="${escapeHtml(ctx.ttdVerifikatorUrl)}" alt="TTD Petugas" style="max-height:11.5mm;">` : ''}</div>` +
    `<div style="font-size:7.4pt;line-height:1.25;">( ${escapeHtml(isBlank ? '............................................' : valueOrDots(String(r.verifier_name || ''), 26))}\u00A0)</div><div style="font-size:8pt;">Nama Terang &amp; Tanda Tangan</div>` +
    '</td>' +
    '</tr></table>' +
    '</section>';

  const nominalText = formatRupiahId(s.nominal_pendaftaran || 150000).replace(',-', '');
  const payText = isBlank
    ? `Metode: [ ] Transfer Bank (${nominalText}) | [ ] Bayar Tunai di Sekolah`
    : formatPaymentSummaryText(ctx.payment, r.payment_status, s.nominal_pendaftaran || 150000);

  const cardPageHtml =
    '<section class="f4-sheet f4-sheet-break formulir-wrap">' +
    kopFormulirHtml +
    `<div style="text-align:center;font-weight:bold;font-size:10.5pt;color:#1E3A5F;margin:4mm 0 5mm 0;">KARTU BUKTI PENDAFTARAN, VERIFIKASI QR &amp; PEMBAYARAN SPMB ${escapeHtml(ctx.academicYearCode)}</div>` +
    '<div style="border:2px solid #1E3A5F;padding:6mm;display:flex;gap:8mm;align-items:center;">' +
    `<div style="text-align:center;flex-shrink:0;">${qrSvgCard}<div style="font-size:7pt;font-weight:bold;margin-top:3px;color:#1E3A5F;">${escapeHtml(ctx.qrCaption[0])}<br><span style="font-weight:normal;">${escapeHtml(ctx.qrCaption[1])}</span></div></div>` +
    '<div style="line-height:1.7;font-size:9.2pt;">' +
    `<div><strong>NO. PENDAFTARAN :</strong> ${escapeHtml(r.registration_no || '-')}</div>` +
    `<div><strong>WAKTU KELUAR :</strong> ${escapeHtml(ctx.qrCaption[1])}</div>` +
    `<div><strong>NAMA CALON MURID :</strong> ${escapeHtml(isBlank ? '.'.repeat(50) : r.full_name || '-')}</div>` +
    `<div><strong>TEMPAT, TGL LAHIR :</strong> ${escapeHtml(isBlank ? '.'.repeat(50) : [r.birth_place, r.birth_date].filter(Boolean).join(', ') || '-')}</div>` +
    `<div><strong>GELOMBANG :</strong> ${escapeHtml(ctx.waveName || '-')}</div>` +
    `<div><strong>STATUS :</strong> ${escapeHtml(r.registration_status || '-')}</div>` +
    `<div><strong>PAS FOTO 3x4 :</strong> ${escapeHtml(!isBlank && hasUploadedDoc(ctx.files, 'PAS_FOTO_3X4') ? 'SUDAH DIUNGGAH' : 'MENYUSUL / DIBAWA SAAT VERIFIKASI')}</div>` +
    `<div><strong>PEMBAYARAN :</strong> ${escapeHtml(payText)}</div>` +
    `<div><strong>PANITIA PELAYANAN :</strong> ${escapeHtml(ctx.panitiaPelayananText)}</div>` +
    '</div>' +
    '</div>' +
    '</section>';

  const jkHtml =
    (sp.jenisKelamin === 'Perempuan'
      ? '<span style="text-decoration:line-through;">Laki-laki</span>'
      : '<strong>Laki-laki</strong>') +
    ' / ' +
    (sp.jenisKelamin === 'Laki-laki'
      ? '<span style="text-decoration:line-through;">Perempuan</span>'
      : sp.jenisKelamin === 'Perempuan'
        ? '<strong>Perempuan</strong>'
        : 'Perempuan') +
    ' &nbsp;&nbsp;<span style="font-size:8.5pt;font-style:italic;color:#555555;">(coret yang tidak perlu)</span>';

  const spFieldRow = (label: string, valHtml: string): string =>
    `<tr><td style="width:45mm;padding:0.9mm 0.35mm;vertical-align:bottom;">${escapeHtml(label)}</td><td style="width:4mm;padding:0.9mm 0.2mm;vertical-align:bottom;">:</td><td style="width:129mm;padding:0.9mm 0.35mm;border-bottom:0.75pt dotted #666666;vertical-align:bottom;">${valHtml}</td></tr>`;

  const spPageHtml =
    '<section class="f4-sheet f4-sheet-break sp-wrap">' +
    '<div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:1.2mm;border-bottom:3px double #14452F;margin-bottom:3mm;">' +
    `<div style="width:22mm;text-align:center;">${logoLHtml}</div>` +
    '<div style="flex:1;text-align:center;line-height:1.18;">' +
    `<div style="font-size:11pt;font-weight:bold;color:#14452F;">${escapeHtml((s.nama_yayasan || 'YAYASAN AT THORIQ AL JANNAH').toUpperCase())}</div>` +
    '<div style="font-size:7.5pt;font-weight:bold;color:#111111;">SK KEMENKUMHAM REPUBLIK INDONESIA NOMOR AHU 0015895.AH.01.04 TAHUN 2017<br>AKTA NOTARIS M. ERWIN SYUKRI, S.H., M.KN. NOMOR 84</div>' +
    `<div style="font-size:13pt;font-weight:bold;color:#14452F;">${escapeHtml((s.nama_sekolah || 'SMPIT THORIQUL JANNAH').toUpperCase())}</div>` +
    '<div style="font-size:8.5pt;font-style:italic;color:#111111;">Jl. Lamatti, Kel. Bongki, Kec. Sinjai Utara, Kab. Sinjai, Kode Pos 92615</div>' +
    '</div>' +
    `<div style="width:22mm;text-align:center;">${logoRHtml}</div>` +
    '</div>' +
    '<div style="display:flex;justify-content:flex-end;margin-bottom:4mm;">' +
    `<div style="width:54mm;background:#F0F7F4;border:0.75pt solid #14452F;padding:0.9mm 2mm;font-size:9pt;"><strong style="color:#14452F;">No. SPMB : </strong><span style="color:#111111;">${escapeHtml(sp.noSpmb || '...........................')}</span></div>` +
    '</div>' +
    '<div style="text-align:center;font-weight:bold;margin-bottom:4.5mm;color:#111111;">' +
    '<div style="font-size:12pt;text-decoration:underline;margin-bottom:0.8mm;">SURAT PERNYATAAN PESERTA DIDIK BARU</div>' +
    `<div style="font-size:10pt;">TAHUN PELAJARAN ${escapeHtml(sp.tahunPelajaran)}</div>` +
    '</div>' +
    '<p style="margin:0 0 2mm 0;">Saya yang bertanda tangan di bawah ini:</p>' +
    '<table class="sp-tbl" style="width:178mm;margin-bottom:4mm;">' +
    spFieldRow('Nama Lengkap Siswa', sp.namaSiswa ? `<strong>${escapeHtml(sp.namaSiswa)}</strong>` : '&nbsp;') +
    spFieldRow('Jenis Kelamin', jkHtml) +
    spFieldRow('Nama Orang Tua / Wali', sp.ortuNama ? `<strong>${escapeHtml(sp.ortuNama)}</strong>` : '&nbsp;') +
    spFieldRow(
      'Pekerjaan / Hubungan',
      `<div style="display:flex;justify-content:space-between;align-items:baseline;"><span>${sp.pekerjaanHubungan ? `<strong>${escapeHtml(sp.pekerjaanHubungan)}</strong>` : '&nbsp;'}</span><span style="font-size:8.5pt;font-style:italic;color:#555555;">(isi hubungan jika wali)</span></div>`
    ) +
    spFieldRow('Alamat Lengkap', sp.alamatLengkap ? `<strong>${escapeHtml(sp.alamatLengkap)}</strong>` : '&nbsp;') +
    spFieldRow('No. Telepon / HP (WA)', sp.noHpWa ? `<strong>${escapeHtml(sp.noHpWa)}</strong>` : '&nbsp;') +
    '</table>' +
    '<p style="margin:0 0 2mm 0;">Dengan sungguh-sungguh, penuh kesadaran, dan atas persetujuan orang tua/wali, saya menyatakan bersedia:</p>' +
    '<div style="padding-left:1.5mm;line-height:1.38;">' +
    '<div class="sp-li"><span class="sp-num">1.</span><span>Belajar dengan tekun serta menjaga nama baik diri sendiri, keluarga, dan sekolah.</span></div>' +
    '<div class="sp-li"><span class="sp-num">2.</span><span>Menaati Tata Tertib Sekolah serta mengikuti kegiatan intrakurikuler, kokurikuler, ekstrakurikuler, dan OSIS.</span></div>' +
    '<div class="sp-li"><span class="sp-num">3.</span><span>Melengkapi buku pelajaran pribadi yang ditetapkan dan tidak disediakan sekolah.</span></div>' +
    '<div class="sp-li"><span class="sp-num">4.</span><span>Menerima sanksi sekolah apabila melanggar ketentuan, hingga dikembalikan kepada orang tua.</span></div>' +
    `<div class="sp-li" style="margin-bottom:1.8mm;"><span class="sp-num">5.</span><span>Memenuhi kewajiban biaya pendidikan bulanan Tahun Pelajaran ${escapeHtml(sp.tahunPelajaran)} kepada Yayasan At Thoriq Al Jannah (yang ditanggung oleh orang tua/wali) dengan rincian:</span></div>` +
    '</div>' +
    '<table style="width:162mm;margin:1mm 0 2mm 6.5mm;border-collapse:collapse;font-size:9.5pt;">' +
    `<tr><td style="width:68mm;border:0.5pt solid #BFBFBF;padding:0.8mm 2.2mm;">SPP Bulanan</td><td style="width:42mm;border:0.5pt solid #BFBFBF;padding:0.8mm 2.2mm;text-align:right;">${escapeHtml(formatRupiahId(sp.sppRp))}</td><td style="width:52mm;border:0.5pt solid #BFBFBF;padding:0.8mm 2.2mm;text-align:center;">per bulan</td></tr>` +
    `<tr><td style="border:0.5pt solid #BFBFBF;padding:0.8mm 2.2mm;">Ekstrakurikuler</td><td style="border:0.5pt solid #BFBFBF;padding:0.8mm 2.2mm;text-align:right;">${escapeHtml(formatRupiahId(sp.ekskulRp))}</td><td style="border:0.5pt solid #BFBFBF;padding:0.8mm 2.2mm;text-align:center;">per bulan</td></tr>` +
    `<tr style="background:#EEF6F1;color:#14452F;font-weight:bold;"><td style="border:0.5pt solid #BFBFBF;border-bottom:0.75pt solid #14452F;padding:0.8mm 2.2mm;">Total Kewajiban Bulanan</td><td style="border:0.5pt solid #BFBFBF;border-bottom:0.75pt solid #14452F;padding:0.8mm 2.2mm;text-align:right;">${escapeHtml(formatRupiahId(sp.totalBulananRp))}</td><td style="border:0.5pt solid #BFBFBF;border-bottom:0.75pt solid #14452F;padding:0.8mm 2.2mm;text-align:center;">per bulan</td></tr>` +
    '</table>' +
    '<div style="margin:1.5mm 0 2mm 6mm;font-size:9.5pt;font-weight:bold;font-style:italic;color:#9B1C1C;">Pembayaran dilakukan mulai tanggal 1 dan paling lambat tanggal 10 setiap bulan berjalan.</div>' +
    '<div style="padding-left:1.5mm;line-height:1.38;">' +
    '<div class="sp-li"><span class="sp-num">6.</span><span>Mengikuti ketentuan administrasi apabila mengundurkan diri sebagai peserta didik:</span></div>' +
    `<div class="sp-sub"><span>a.</span><span>Menanggung biaya administrasi <strong>50%</strong>, jika mengundurkan diri setelah pengembalian formulir s.d. Maret ${escapeHtml(sp.prefixYear)}.</span></div>` +
    `<div class="sp-sub"><span>b.</span><span>Menanggung biaya administrasi <strong>75%</strong>, jika mengundurkan diri pada rentang April - Juni ${escapeHtml(sp.prefixYear)}.</span></div>` +
    `<div class="sp-sub"><span>c.</span><span>Uang pangkal <strong>tidak dapat ditarik kembali</strong>, jika mengundurkan diri mulai tanggal 1 Juli ${escapeHtml(sp.prefixYear)}.</span></div>` +
    '</div>' +
    '<p style="margin:4mm 0 4.5mm 0;">Demikian surat pernyataan ini saya buat dengan sebenar-benarnya untuk dilaksanakan sebagaimana mestinya.</p>' +
    `<div style="text-align:right;margin:0 6mm 2.5mm 0;">${escapeHtml(sp.tanggalPernyataan)}</div>` +
    '<table class="sp-tbl" style="width:178mm;"><tr>' +
    '<td style="width:89mm;text-align:center;vertical-align:top;">' +
    '<div style="font-size:10pt;">Mengetahui dan Menyetujui,</div>' +
    '<div style="font-size:10.5pt;font-weight:bold;">Orang Tua / Wali</div>' +
    `<div style="height:12mm;display:flex;align-items:center;justify-content:center;">${sp.ttdOrtuUrl ? `<img src="${escapeHtml(sp.ttdOrtuUrl)}" alt="TTD Orang Tua" style="max-height:11.5mm;">` : ''}</div>` +
    `<div style="font-size:9.5pt;font-weight:bold;line-height:1.25;">(${escapeHtml(sp.ortuNama ? ` ${sp.ortuNama}\u00A0` : '........................................................')})</div>` +
    '<div style="font-size:8.5pt;">Nama jelas dan tanda tangan</div>' +
    '</td>' +
    '<td style="width:89mm;text-align:center;vertical-align:top;">' +
    '<div style="font-size:10pt;">Yang Membuat Pernyataan,</div>' +
    '<div style="font-size:10.5pt;font-weight:bold;">Peserta Didik</div>' +
    `<div style="height:12mm;display:flex;align-items:center;justify-content:center;">${sp.ttdSiswaUrl ? `<img src="${escapeHtml(sp.ttdSiswaUrl)}" alt="TTD Peserta Didik" style="max-height:11.5mm;">` : ''}</div>` +
    `<div style="font-size:9.5pt;font-weight:bold;line-height:1.25;">(${escapeHtml(sp.namaSiswa ? ` ${sp.namaSiswa}\u00A0` : '........................................................')})</div>` +
    '<div style="font-size:8.5pt;">Nama jelas dan tanda tangan</div>' +
    '</td>' +
    '</tr></table>' +
    '</section>';

  return formPage1Html + formPage2Html + cardPageHtml + spPageHtml;
}

export function buildSpmbF4HtmlDocument(
  ctx: F4PrintContext,
  qrModules: { size: number; get: (row: number, col: number) => number | boolean },
  assetOriginUrl?: string,
  documentTitle = 'Formulir SPMB F4'
): string {
  const sheetsHtml = buildSpmbF4SheetsFragment(ctx, qrModules, assetOriginUrl, false);
  return wrapSpmbF4HtmlShell(documentTitle, '4 Lembar Resmi F4', sheetsHtml);
}

/**
 * Opens a standalone F4 Folio (215mm x 330mm) 4-sheet print window matching PrintSpmbF4.html 1:1.
 */
export async function openSpmbF4PrintWindow(
  bundle: SpmbRegistrantBundle,
  originUrl?: string,
  existingWindow?: Window | null
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const win = existingWindow || window.open('', '_blank', 'width=940,height=1080');
  if (!win) return false;

  if (!existingWindow) {
    win.document.write(
      '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Menyiapkan Cetak F4...</title></head><body style="font-family:Arial,sans-serif;padding:32px;color:#0B1E4D;">Menyiapkan dokumen cetak F4 resmi 4 lembar...</body></html>'
    );
    win.document.close();
  }

  const QRCodeMod = await import('qrcode');
  const resolvedOrigin = originUrl || window.location.origin;
  const ctx = buildF4PrintContext(bundle, resolvedOrigin, 'filled');
  const qr = QRCodeMod.create(ctx.qrUrl, { errorCorrectionLevel: 'M' });
  const title = `Formulir F4 - ${bundle.registrant.registration_no || bundle.registrant.full_name || 'SPMB'}`;
  const html = buildSpmbF4HtmlDocument(ctx, qr.modules, resolvedOrigin, title);

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

/**
 * Opens a single standalone F4 print window containing 4 sheets per registrant in the exact order provided.
 */
export async function openBatchSpmbF4PrintWindow(
  bundles: SpmbRegistrantBundle[],
  originUrl?: string,
  existingWindow?: Window | null
): Promise<boolean> {
  if (typeof window === 'undefined' || bundles.length === 0) return false;
  if (bundles.length === 1) {
    return openSpmbF4PrintWindow(bundles[0], originUrl, existingWindow);
  }

  const win = existingWindow || window.open('', '_blank', 'width=940,height=1080');
  if (!win) return false;

  if (!existingWindow) {
    win.document.write(
      `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Menyiapkan Cetak Massal F4...</title></head><body style="font-family:Arial,sans-serif;padding:32px;color:#0B1E4D;">Menyiapkan cetak massal ${bundles.length} formulir F4 (${bundles.length * 4} lembar)...</body></html>`
    );
    win.document.close();
  }

  const QRCodeMod = await import('qrcode');
  const resolvedOrigin = originUrl || window.location.origin;

  const fragments = bundles.map((bundle, idx) => {
    const ctx = buildF4PrintContext(bundle, resolvedOrigin, 'filled');
    const qr = QRCodeMod.create(ctx.qrUrl, { errorCorrectionLevel: 'M' });
    return buildSpmbF4SheetsFragment(ctx, qr.modules, resolvedOrigin, idx > 0);
  });

  const firstNo = bundles[0]?.registrant.registration_no || '';
  const lastNo = bundles[bundles.length - 1]?.registrant.registration_no || '';
  const title = `Cetak Massal F4 (${firstNo} s.d. ${lastNo})`;
  const rightLabel = `${bundles.length} Pendaftar (${bundles.length * 4} Lembar F4)`;
  const html = wrapSpmbF4HtmlShell(title, rightLabel, fragments.join(''));

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

/**
 * Opens a standalone empty 4-sheet F4 blank registration kit print window for offline committee intake.
 */
export async function openBlankSpmbF4PrintWindow(
  academicYear?: Partial<F4PrintAcademicMeta>,
  waveName = '',
  originUrl?: string
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'width=940,height=1080');
  if (!win) return false;

  win.document.write(
    '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Menyiapkan Blangko F4...</title></head><body style="font-family:Arial,sans-serif;padding:32px;color:#0B1E4D;">Menyiapkan blangko cetak F4 kosong...</body></html>'
  );
  win.document.close();

  const QRCodeMod = await import('qrcode');
  const resolvedOrigin = originUrl || window.location.origin;
  const blankBundle = buildBlankPrintBundle(academicYear, waveName);
  const ctx = buildF4PrintContext(blankBundle, resolvedOrigin, 'blank');
  const qr = QRCodeMod.create(ctx.qrUrl, { errorCorrectionLevel: 'M' });
  const html = buildSpmbF4HtmlDocument(
    ctx,
    qr.modules,
    resolvedOrigin,
    `Blangko Formulir F4 SPMB ${blankBundle.academicYear.code}`
  );

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
