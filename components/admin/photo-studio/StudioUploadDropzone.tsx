import React, { useState } from 'react';
import { FolderOpen, Upload } from 'lucide-react';

interface StudioUploadDropzoneProps {
  onPickDeviceFile: () => void;
  onDropFile: (file: File) => void;
  onOpenLibrary: () => void;
}

export function StudioUploadDropzone({
  onPickDeviceFile,
  onDropFile,
  onOpenLibrary,
}: StudioUploadDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f && f.type.startsWith('image/')) onDropFile(f);
      }}
      className={`py-16 px-6 text-center space-y-4 transition-colors ${isDragging ? 'bg-[#E6EAF2]' : ''}`}
    >
      <div className="max-w-md mx-auto space-y-2">
        <h2 className="text-base font-bold text-[#0B1E4D]">Tarik Foto ke Sini atau Pilih Berkas</h2>
        <p className="text-xs text-[#4D5B7C] leading-relaxed">
          Mendukung drag-and-drop atau tempel langsung dari clipboard (Ctrl+V / Cmd+V).
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onPickDeviceFile} className="min-h-11 px-5 py-2.5 rounded-xl bg-[#1B45B4] hover:bg-[#1C429E] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
          <Upload className="w-4 h-4" aria-hidden="true" /><span>Pilih Foto dari Perangkat</span>
        </button>
        <button type="button" onClick={onOpenLibrary} className="min-h-11 px-4 py-2.5 rounded-xl border border-[#0B1E4D]/20 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-xs font-bold text-[#141D33] inline-flex items-center gap-2 cursor-pointer">
          <FolderOpen className="w-4 h-4" aria-hidden="true" /><span>Buka dari Pustaka</span>
        </button>
      </div>
    </div>
  );
}
