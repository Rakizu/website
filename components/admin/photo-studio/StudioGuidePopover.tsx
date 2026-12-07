import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface StudioGuidePopoverProps {
  open: boolean;
  onClose: () => void;
}

export function StudioGuidePopover({ open, onClose }: StudioGuidePopoverProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Panduan Cepat Studio Foto"
      className="absolute right-0 top-11 z-40 w-[310px] sm:w-[340px] rounded-xl border border-[#0B1E4D]/20 bg-[#FDFCFA] p-4 shadow-lg text-[#141D33]"
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#0B1E4D]/12">
        <h3 className="text-sm font-bold text-[#0B1E4D]">Panduan Cepat Studio</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panduan"
          className="w-7 h-7 rounded-md hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#4D5B7C] cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <ol className="mt-3 space-y-2 text-xs text-[#141D33] leading-relaxed list-decimal pl-4">
        <li>
          <strong>Hapus BG (Papan Catur):</strong> 1 klik pisahkan subjek dari latar, lalu pilih warna pas foto atau latar transparan.
        </li>
        <li>
          <strong>Perbaiki &amp; Potong:</strong> Gunakan tombol Cerahkan Otomatis atau pilih rasio banner/pas foto sesuai modul CMS.
        </li>
        <li>
          <strong>Simpan WebP Ringan:</strong> Kartu kanan bawah otomatis menjaga ukuran gambar tetap ringan untuk website sekolah.
        </li>
      </ol>

      <div className="mt-3 pt-2.5 border-t border-[#0B1E4D]/12 text-[11px] text-[#4D5B7C] space-y-1">
        <p><strong>Ctrl/Cmd + Z:</strong> Undo langkah terakhir</p>
        <p><strong>Tahan Spasi:</strong> Bandingkan dengan foto asli</p>
        <p><strong>Rekomendasi:</strong> Pakai WebP kecuali ada kebutuhan cetak PNG.</p>
      </div>
    </div>
  );
}
