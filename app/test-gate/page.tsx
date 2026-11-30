'use client';

import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { GatePageV4 } from '@/components/sections/GatePageV4';
import { HeroCinematicV2 } from '@/components/sections/HeroCinematicV2';

export default function TestGatePage() {
  const [replayKey, setReplayKey] = useState(0);
  const [gateDone, setGateDone] = useState(false);

  const handleReplay = () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setGateDone(false);
    setReplayKey((prev) => prev + 1);
  };

  return (
    <main className="bg-canvas-white text-charcoal-ink min-h-screen" data-theme="light">
      <GatePageV4
        key={`gate-${replayKey}`}
        ignoreSessionCache
        onComplete={() => setGateDone(true)}
      />

      <HeroCinematicV2 key={`hero-${replayKey}`} />

      {gateDone && (
        <button
          type="button"
          onClick={handleReplay}
          aria-label="Putar ulang gerbang pembuka"
          className="fixed bottom-24 left-6 md:bottom-6 md:left-1/2 md:-translate-x-1/2 z-40 inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-card-bg border border-gold/60 text-ink font-body text-xs font-semibold tracking-wide cursor-pointer shadow-[0_8px_20px_rgba(34,26,20,0.12)] transition-colors hover:bg-sage-deep hover:text-cream hover:border-sage-deep focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
        >
          <RotateCcw size={14} aria-hidden="true" />
          <span>Ulangi Gerbang</span>
        </button>
      )}

      <section className="min-h-[100dvh] bg-chapter-sage text-cream flex items-center justify-center">
        <div className="text-center max-w-2xl mx-auto px-8">
          <h2 className="text-4xl md:text-6xl font-heading font-bold tracking-tighter mb-6">
            Transisi ke Bab Berikutnya
          </h2>
          <p className="text-base md:text-lg font-accent italic text-cream/80 leading-relaxed">
            Area uji untuk memastikan scroll Lenis dan transisi dari GatePageV4 ke
            HeroCinematicV2 berjalan mulus tanpa hambatan.
          </p>
        </div>
      </section>
    </main>
  );
}
