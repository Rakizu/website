import React from 'react';
import { toSizedCloudinaryUrl } from '@/lib/cloudinary/image-loader';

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
  // Helper to parse inline styles (bold, italic, clean HTML)
  const parseInlineStyles = (raw: string): string => {
    let clean = raw.replace(/^<p[^>]*>/i, '').replace(/<\/p>$/i, '');
    clean = clean.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    clean = clean.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
    return clean;
  };

  return (
    <article className="max-w-[68ch] mx-auto relative">
      {/* Drop Cap Opening Paragraph */}
      <p className="text-[17px] sm:text-[19px] md:text-[21px] text-ink leading-[1.82] font-body mb-7 md:mb-8 text-left">
        <span className="float-left text-6xl sm:text-7xl md:text-[7.5rem] font-accent italic text-royale leading-[0.8] pr-5 pt-1.5 font-light">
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
            <div key={idx} className="my-8" dangerouslySetInnerHTML={{ __html: text }} />
          );
        }

        // 1. Heading 2
        if (text.startsWith('## ') || text.startsWith('<h2')) {
          const cleanH2 = text.replace('## ', '').replace(/<\/?h2[^>]*>/gi, '');
          return (
            <h2
              key={idx}
              className="font-heading font-bold text-2xl md:text-3xl text-ink tracking-tight mt-10 md:mt-12 mb-4 pb-2 border-b border-ink/10"
            >
              {cleanH2}
            </h2>
          );
        }

        // 2. Heading 3
        if (text.startsWith('### ') || text.startsWith('<h3')) {
          const cleanH3 = text.replace('### ', '').replace(/<\/?h3[^>]*>/gi, '');
          return (
            <h3
              key={idx}
              className="font-heading font-bold text-xl md:text-2xl text-royale tracking-tight mt-8 mb-3"
            >
              {cleanH3}
            </h3>
          );
        }

        // 3. Hadits / Quote Callout Box
        if (text.startsWith('> ')) {
          const cleanQuote = text.replace(/^>\s*/gm, '');
          const isHadits = text.includes('Mutiara Hikmah');
          return (
            <blockquote
              key={idx}
              className={`my-8 p-6 md:p-8 rounded-2xl border-l-4 ${
                isHadits
                  ? 'bg-royale/10 border-royale text-ink'
                  : 'bg-gold/10 border-gold text-ink'
              }`}
            >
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
            <figure key={idx} className="my-9">
              <div className="relative w-full aspect-[16/10] max-h-[540px] rounded-2xl overflow-hidden border border-ink/10 bg-muted">
                <img
                  src={toSizedCloudinaryUrl(srcUrl, 1200)}
                  alt={altText || 'Gambar artikel'}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
              {captionText && (
                <figcaption className="mt-3 text-center text-[13px] md:text-sm text-muted-fg italic font-body">
                  {captionText.replace(/\*/g, '')}
                </figcaption>
              )}
            </figure>
          );
        }

        // 5. Divider
        if (text === '---' || text.startsWith('<hr')) {
          return (
            <div key={idx} className="my-10 flex items-center justify-center gap-4 opacity-40">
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
            <ul key={idx} className="my-6 space-y-2.5 list-disc list-inside text-ink/90">
              {items.map((it, i) => (
                <li key={i} className="text-[17px] md:text-[19px] font-body leading-relaxed">
                  {it.replace('- ', '')}
                </li>
              ))}
            </ul>
          );
        }

        // Determine explicit alignment override if provided, defaulting to ergonomic left-alignment
        let alignClass = 'text-left';
        if (text.includes('text-align: center') || text.includes('align="center"')) {
          alignClass = 'text-center';
        } else if (text.includes('text-align: right') || text.includes('align="right"')) {
          alignClass = 'text-right';
        }

        // 7. Standard Paragraph
        return (
          <p
            key={idx}
            className={`text-[17px] sm:text-[19px] md:text-[21px] text-ink/90 leading-[1.82] font-body mb-7 md:mb-8 whitespace-pre-line ${alignClass}`}
            dangerouslySetInnerHTML={{ __html: parseInlineStyles(text) }}
          />
        );
      })}

      {/* End of Article Ornament */}
      <div className="flex flex-col items-center justify-center mt-14 md:mt-16 pt-8 border-t border-ink/10">
        <div className="flex items-center gap-4 opacity-50 mb-8">
          <span className="h-px w-12 bg-ink" />
          <div className="w-2 h-2 rotate-45 bg-gold" />
          <span className="h-px w-12 bg-ink" />
        </div>

        {/* Tags */}
        {tags && tags.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2.5">
            {tags.map((tag, idx) => (
              <span
                key={idx}
                className="px-4 py-2 border border-ink/15 rounded-full text-[13px] md:text-sm uppercase tracking-[0.1em] font-semibold text-muted-fg bg-canvas/60"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
};
