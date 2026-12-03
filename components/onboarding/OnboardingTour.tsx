'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface OnboardingSlide {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  illustration: React.ReactNode;
}

export interface OnboardingTourProps {
  storageKey: string;
  slides: OnboardingSlide[];
  theme: 'admin' | 'spmb';
  finishLabel?: string;
  replayEventName?: string;
  openSignal?: number;
}

const SWIPE_THRESHOLD_PX = 48;

/**
 * First-launch mobile-app-style swipeable onboarding tour dialog.
 */
export function OnboardingTour({
  storageKey,
  slides,
  theme,
  finishLabel = 'Mulai',
  replayEventName,
  openSignal = 0,
}: OnboardingTourProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState(0);

  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const titleId = useId();
  const descId = useId();

  const total = slides.length;
  const currentSlide = slides[Math.min(Math.max(step, 0), Math.max(total - 1, 0))];

  const markDoneAndClose = useCallback(() => {
    try {
      window.localStorage.setItem(storageKey, 'done');
    } catch {
      // Abaikan jika browser membatasi akses penyimpanan lokal.
    }
    setIsOpen(false);
    const prev = previousFocusRef.current;
    previousFocusRef.current = null;
    if (prev && typeof prev.focus === 'function') {
      window.requestAnimationFrame(() => prev.focus());
    }
  }, [storageKey]);

  const openFromStart = useCallback(() => {
    if (total === 0) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setStep(0);
    setIsOpen(true);
  }, [total]);

  useEffect(() => {
    if (total === 0) return;
    let rafId = 0;
    try {
      const status = window.localStorage.getItem(storageKey);
      if (status !== 'done') {
        rafId = window.requestAnimationFrame(() => {
          openFromStart();
        });
      }
    } catch {
      // Jangan buka paksa berulang jika localStorage nonaktif.
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [storageKey, total, openFromStart]);

  useEffect(() => {
    if (openSignal <= 0) return;
    const rafId = window.requestAnimationFrame(() => {
      openFromStart();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [openSignal, openFromStart]);

  useEffect(() => {
    if (!replayEventName) return;
    const handleReplay = () => {
      openFromStart();
    };
    window.addEventListener(replayEventName, handleReplay);
    return () => window.removeEventListener(replayEventName, handleReplay);
  }, [replayEventName, openFromStart]);

  useEffect(() => {
    if (!isOpen) return;

    const dialogEl = dialogRef.current;
    if (dialogEl) {
      const firstFocusable = dialogEl.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      firstFocusable?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        markDoneAndClose();
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setStep((prev) => (prev < total - 1 ? prev + 1 : prev));
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setStep((prev) => (prev > 0 ? prev - 1 : prev));
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, total, markDoneAndClose]);

  if (!isOpen || !currentSlide) {
    return null;
  }

  const isFirst = step === 0;
  const isLast = step === total - 1;
  const isSpmb = theme === 'spmb';

  const cardClasses = isSpmb
    ? 'bg-[#FDFCFA] border border-[#0B1E4D]/20 text-[#0B1E4D]'
    : 'bg-white border border-slate-200 text-slate-900';
  const eyebrowClasses = isSpmb ? 'text-[#8c6419]' : 'text-blue-700';
  const bodyClasses = isSpmb ? 'text-[#4D5B7C]' : 'text-slate-600';
  const counterClasses = isSpmb ? 'text-[#4D5B7C]' : 'text-slate-500';
  const skipBtnClasses = isSpmb
    ? 'min-h-12 px-3 rounded-xl text-sm font-semibold text-[#4D5B7C] hover:text-[#0B1E4D] hover:bg-[#E6EAF2] focus-visible:outline-2 focus-visible:outline-[#1B45B4]'
    : 'min-h-11 px-3 rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600';
  const secondaryBtnClasses = isSpmb
    ? 'min-h-12 px-4 rounded-xl border border-[#7B89A6]/70 bg-white text-[#0B1E4D] text-sm font-heading font-semibold hover:bg-[#E6EAF2] inline-flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#1B45B4]'
    : 'min-h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-blue-600';
  const primaryBtnClasses = isSpmb
    ? 'min-h-12 px-5 rounded-xl bg-[#0B1E4D] text-white text-sm font-heading font-semibold hover:bg-[#132C6E] inline-flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2'
    : 'min-h-11 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:outline-offset-2';
  const illustrationBoxClasses = isSpmb
    ? 'bg-[#0B1E4D]/6 border border-[#0B1E4D]/12 text-[#0B1E4D]'
    : 'bg-slate-100 border border-slate-200/80 text-slate-900';

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start) return;

    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX || Math.abs(deltaX) <= Math.abs(deltaY)) {
      return;
    }

    if (deltaX < 0 && !isLast) {
      setStep((prev) => prev + 1);
    } else if (deltaX > 0 && !isFirst) {
      setStep((prev) => prev - 1);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[3000] bg-slate-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          markDoneAndClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className={`w-full rounded-t-3xl sm:rounded-2xl sm:max-w-[420px] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.35)] p-5 sm:p-6 transition-[opacity,transform] duration-200 motion-reduce:transition-none ${cardClasses}`}
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={markDoneAndClose}
            className={`${skipBtnClasses} cursor-pointer transition-colors motion-reduce:transition-none`}
          >
            Lewati
          </button>
          <span className={`text-xs font-semibold tabular-nums ${counterClasses}`}>
            {step + 1} / {total}
          </span>
        </div>

        <div className="mt-5 flex flex-col items-start">
          <div
            className={`w-20 h-20 rounded-2xl flex items-center justify-center mb-5 ${illustrationBoxClasses}`}
            aria-hidden="true"
          >
            {currentSlide.illustration}
          </div>

          <p className={`text-[11px] font-bold uppercase tracking-wider mb-1.5 ${eyebrowClasses}`}>
            {currentSlide.eyebrow}
          </p>
          <h2 id={titleId} className="font-heading font-bold text-xl leading-snug text-left">
            {currentSlide.title}
          </h2>
          <p id={descId} className={`mt-2.5 text-sm leading-relaxed text-left ${bodyClasses}`}>
            {currentSlide.description}
          </p>
        </div>

        <div className="mt-7 pt-4 border-t border-slate-200/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" role="group" aria-label="Indikator langkah">
            {slides.map((slide, index) => {
              const active = index === step;
              const dotColor = active
                ? isSpmb
                  ? 'w-6 bg-[#0B1E4D]'
                  : 'w-6 bg-slate-900'
                : isSpmb
                  ? 'w-2 bg-[#7B89A6]/50 hover:bg-[#7B89A6]'
                  : 'w-2 bg-slate-300 hover:bg-slate-400';

              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setStep(index)}
                  aria-label={`Langkah ${index + 1} dari ${total}`}
                  aria-current={active ? 'step' : undefined}
                  className="min-w-6 min-h-11 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 rounded-full"
                >
                  <span
                    className={`h-2 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none ${dotColor}`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {!isFirst ? (
              <button
                type="button"
                onClick={() => setStep((prev) => Math.max(0, prev - 1))}
                className={`${secondaryBtnClasses} cursor-pointer transition-colors motion-reduce:transition-none`}
              >
                <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Kembali</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  markDoneAndClose();
                } else {
                  setStep((prev) => Math.min(total - 1, prev + 1));
                }
              }}
              className={`${primaryBtnClasses} cursor-pointer transition-colors motion-reduce:transition-none`}
            >
              <span>{isLast ? finishLabel : 'Lanjut'}</span>
              {!isLast ? <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" /> : null}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
