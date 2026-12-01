'use client';

import React, { useEffect, useState } from 'react';

export function SpmbQrSvg({
  value,
  size = 160,
  label = 'Kode QR Verifikasi Pendaftaran SPMB',
}: {
  value: string;
  size?: number;
  label?: string;
}) {
  const [matrix, setMatrix] = useState<{ count: number; darkCells: Array<[number, number]> } | null>(
    null
  );

  useEffect(() => {
    let active = true;
    if (!value) return;

    import('qrcode')
      .then((QRCode) => {
        if (!active) return;
        const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
        const count = qr.modules.size;
        const darkCells: Array<[number, number]> = [];
        for (let r = 0; r < count; r += 1) {
          for (let c = 0; c < count; c += 1) {
            if (qr.modules.get(r, c)) {
              darkCells.push([r, c]);
            }
          }
        }
        setMatrix({ count, darkCells });
      })
      .catch(() => {
        if (active) setMatrix(null);
      });

    return () => {
      active = false;
    };
  }, [value]);

  if (!matrix) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-xl border border-[#7B89A6]/50 bg-[#E6EAF2]/60 flex items-center justify-center text-xs font-medium text-[#4D5B7C] text-center p-2"
      >
        Memuat QR...
      </div>
    );
  }

  const cellSize = size / matrix.count;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      className="rounded-xl border border-[#0B1E4D]/15 bg-white p-2 shrink-0"
    >
      <rect width={size} height={size} fill="#FFFFFF" />
      {matrix.darkCells.map(([r, c]) => (
        <rect
          key={`${r}-${c}`}
          x={Number((c * cellSize).toFixed(2))}
          y={Number((r * cellSize).toFixed(2))}
          width={Number((cellSize + 0.15).toFixed(2))}
          height={Number((cellSize + 0.15).toFixed(2))}
          fill="#0B1E4D"
        />
      ))}
    </svg>
  );
}
