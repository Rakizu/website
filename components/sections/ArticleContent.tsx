'use client';

import React, { useRef, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger);

interface ArticleContentProps {
  firstLetter: string;
  restOfFirstParagraph: string;
  remainingParagraphs: string[];
  tags?: string[];
}

export const ArticleContent: React.FC<ArticleContentProps> = ({
  firstLetter,
  restOfFirstParagraph,
  remainingParagraphs,
  tags = [],
}) => {
  const containerRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!containerRef.current || !progressRef.current) return;

    // Single lightweight ScrollTrigger for top reading progress indicator
    gsap.to(progressRef.current, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: containerRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
      },
    });
  }, { scope: containerRef });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const blocks = Array.from(container.querySelectorAll<HTMLElement>('.reveal-p'));
    const hiddenBlocks: HTMLElement[] = [];

    blocks.forEach((block, index) => {
      if (index === 0) return; // Opening Drop Cap paragraph stays visible cleanly
      const rect = block.getBoundingClientRect();
      if (rect.top > window.innerHeight * 0.92) {
        block.style.opacity = '0';
        block.style.transform = 'translate3d(0, 18px, 0)';
        block.style.transition = 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1), transform 480ms cubic-bezier(0.22, 1, 0.36, 1)';
        hiddenBlocks.push(block);
      }
    });

    if (hiddenBlocks.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          el.style.opacity = '1';
          el.style.transform = 'translate3d(0, 0, 0)';
          observer.unobserve(el);
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );

    hiddenBlocks.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, []);

  // Helper to parse inline styles (bold, italic, clean HTML)
  const parseInlineStyles = (raw: string): string => {
    let clean = raw.replace(/^<p[^>]*>/i, '').replace(/<\/p>$/i, '');
    clean = clean.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    clean = clean.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
    return clean;
  };

  return (
    <>
      {/* Reading Progress Indicator */}
      <div className="fixed top-0 left-0 w-full h-1 z-[60] pointer-events-none bg-accent-gold/20">
        <div 
          ref={progressRef}
          className="h-full w-full bg-accent-gold origin-left scale-x-0 will-change-transform transform-gpu"
        />
      </div>

      <article ref={containerRef} className="max-w-[70ch] mx-auto px-6 mt-24 md:mt-32 relative z-10">
        {/* Drop Cap Paragraph with Justify Alignment */}
        <p className="reveal-p text-xl md:text-[22px] text-charcoal-ink leading-[1.8] font-body mb-8 text-justify">
          <span className="float-left text-7xl md:text-[8rem] font-accent italic text-royale leading-[0.8] pr-6 pt-2 font-light">
            {firstLetter}
          </span>
          <span dangerouslySetInnerHTML={{ __html: parseInlineStyles(restOfFirstParagraph) }} />
        </p>

        {/* Remaining Paragraphs & Editorial Blocks */}
        {remainingParagraphs.map((p, idx) => {
          const text = p.trim();

          // 0. Render pre-formatted HTML blocks directly (figure, custom blockquote, custom div)
          if (text.startsWith('<figure') || text.startsWith('<blockquote') || text.startsWith('<div')) {
            return (
              <div key={idx} className="reveal-p my-8" dangerouslySetInnerHTML={{ __html: text }} />
            );
          }

          // 1. Heading 2
          if (text.startsWith('## ') || text.startsWith('<h2')) {
            const cleanH2 = text.replace('## ', '').replace(/<\/?h2[^>]*>/gi, '');
            return (
              <h2 key={idx} className="reveal-p font-heading font-bold text-2xl md:text-4xl text-charcoal-ink tracking-tight mt-12 mb-5 pb-2 border-b border-charcoal-ink/10">
                {cleanH2}
              </h2>
            );
          }

          // 2. Heading 3
          if (text.startsWith('### ') || text.startsWith('<h3')) {
            const cleanH3 = text.replace('### ', '').replace(/<\/?h3[^>]*>/gi, '');
            return (
              <h3 key={idx} className="reveal-p font-heading font-bold text-xl md:text-2xl text-royale tracking-tight mt-8 mb-4">
                {cleanH3}
              </h3>
            );
          }

          // 3. Hadits / Islamic Quote Callout Box
          if (text.startsWith('> ')) {
            const cleanQuote = text.replace(/^>\s*/gm, '');
            const isHadits = text.includes('Mutiara Hikmah') || text.includes('💡');
            return (
              <blockquote key={idx} className={`reveal-p my-8 p-6 md:p-8 rounded-2xl border-l-4 ${
                isHadits 
                  ? 'bg-royale/10 border-royale text-charcoal-ink' 
                  : 'bg-accent-gold/10 border-accent-gold text-charcoal-ink'
              }`}>
                <div className="font-accent italic text-lg md:text-xl leading-relaxed whitespace-pre-line">
                  {cleanQuote}
                </div>
              </blockquote>
            );
          }

          // 4. Inline Markdown Image: ![alt](url)
          const imgMatch = text.match(/^!\[(.*?)\]\((.*?)\)/);
          if (imgMatch) {
            const altText = imgMatch[1];
            const srcUrl = imgMatch[2];
            const captionText = text.replace(imgMatch[0], '').replace(/^\n\*(.*?)\*$/, '$1').trim();

            return (
              <figure key={idx} className="reveal-p my-10">
                <div className="relative w-full h-[40vh] md:h-[55vh] rounded-2xl overflow-hidden shadow-xl bg-dark-ink/5">
                  <img 
                    src={srcUrl} 
                    alt={altText || 'Gambar artikel'} 
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
                {captionText && (
                  <figcaption className="mt-3 text-center text-xs md:text-sm text-muted-fg italic font-body">
                    {captionText.replace(/\*/g, '')}
                  </figcaption>
                )}
              </figure>
            );
          }

          // 5. Divider
          if (text === '---' || text.startsWith('<hr')) {
            return (
              <div key={idx} className="reveal-p my-12 flex items-center justify-center gap-4 opacity-40">
                <span className="h-px w-12 bg-ink" />
                <div className="w-2 h-2 rotate-45 bg-gold" />
                <span className="h-px w-12 bg-ink" />
              </div>
            );
          }

          // 6. Bullet List
          if (text.startsWith('- ')) {
            const items = text.split('\n').filter((l) => l.startsWith('- '));
            return (
              <ul key={idx} className="reveal-p my-6 space-y-2.5 list-disc list-inside text-ink/85">
                {items.map((it, i) => (
                  <li key={i} className="text-lg md:text-xl font-body leading-relaxed">
                    {it.replace('- ', '')}
                  </li>
                ))}
              </ul>
            );
          }

          // Determine alignment class (defaults to text-justify)
          let alignClass = 'text-justify';
          if (text.includes('text-align: center') || text.includes('align="center"')) {
            alignClass = 'text-center';
          } else if (text.includes('text-align: right') || text.includes('align="right"')) {
            alignClass = 'text-right';
          } else if (text.includes('text-align: left') || text.includes('align="left"')) {
            alignClass = 'text-left';
          }

          // 7. Standard Paragraph
          return (
            <p 
              key={idx} 
              className={`reveal-p text-xl md:text-[22px] text-ink/85 leading-[1.8] font-body mb-8 whitespace-pre-line ${alignClass}`}
              dangerouslySetInnerHTML={{ __html: parseInlineStyles(text) }}
            />
          );
        })}

        {/* End of Article Ornament */}
        <div className="reveal-p flex flex-col items-center justify-center mt-24">
          <div className="flex items-center gap-4 opacity-45 mb-12">
            <span className="h-px w-12 bg-ink" />
            <div className="w-2 h-2 rotate-45 bg-gold" />
            <span className="h-px w-12 bg-ink" />
          </div>

          {/* Tags */}
          {tags && tags.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {tags.map((tag, idx) => (
                <span 
                  key={idx}
                  className="px-4 py-2 border border-ink/15 rounded-full text-xs uppercase tracking-widest font-bold text-muted-fg hover:border-gold-deep hover:text-gold-deep transition-colors cursor-default"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </article>
    </>
  );
};
