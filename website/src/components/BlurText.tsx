import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

interface BlurTextProps {
  text: string;
  className?: string;
  /** Initial delay in ms before the first character starts revealing. */
  delayMs?: number;
  /** Delay between consecutive characters in ms. */
  stepMs?: number;
  /** Animation duration per character in ms. */
  durationMs?: number;
  /** If true, triggers when scrolled into view via IntersectionObserver. */
  triggerOnView?: boolean;
  /** Optional smooth multi-stop gradient across characters (avoids background-clip + filter glitches). */
  gradientStops?: string[];
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function interpolateStops(stops: string[], t: number): string {
  if (stops.length === 0) return 'inherit';
  if (stops.length === 1) return stops[0];
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const [r1, g1, b1] = hexToRgb(stops[idx]);
  const [r2, g2, b2] = hexToRgb(stops[idx + 1]);
  const r = Math.round(r1 + (r2 - r1) * frac);
  const g = Math.round(g1 + (g2 - g1) * frac);
  const b = Math.round(b1 + (b2 - b1) * frac);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Staggered letter-by-letter blur-in text reveal.
 * Uses CSS keyframes with animation-fill-mode: both so letters stay blurred & hidden
 * until their staggered delay, and groups words in nowrap spans to prevent mid-word breaks.
 */
export function BlurText({
  text,
  className = '',
  delayMs = 0,
  stepMs = 24,
  durationMs = 520,
  triggerOnView = false,
  gradientStops,
}: BlurTextProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const [active, setActive] = useState(!triggerOnView);

  useEffect(() => {
    if (!triggerOnView) {
      setActive(true);
      return;
    }

    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setActive(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setActive(true);
          observer.disconnect();
        }
      },
      { threshold: 0.18 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [triggerOnView]);

  const wordsWithIndices = useMemo(() => {
    const words = text.split(' ');
    const totalChars = Math.max(1, text.length - 1);
    let cursor = 0;
    return words.map((word, wIdx) => {
      const chars = Array.from(word).map((ch) => {
        const index = cursor;
        cursor += 1;
        const color = gradientStops
          ? interpolateStops(gradientStops, index / totalChars)
          : undefined;
        return { ch, index, color };
      });
      if (wIdx < words.length - 1) {
        cursor += 1;
      }
      return { word, chars, wIdx };
    });
  }, [text, gradientStops]);

  return (
    <span
      ref={containerRef}
      className={`blur-text-root ${active ? 'is-active' : ''} ${className}`}
      aria-label={text}
    >
      {wordsWithIndices.map(({ chars, wIdx }) => (
        <span key={wIdx} className="blur-word" aria-hidden="true">
          {chars.map(({ ch, index, color }) => {
            const style: CSSProperties = {
              animationDelay: `${delayMs + index * stepMs}ms`,
              animationDuration: `${durationMs}ms`,
              ...(color ? { color } : {}),
            };
            return (
              <span key={index} className="blur-char" style={style}>
                {ch}
              </span>
            );
          })}
          {wIdx < wordsWithIndices.length - 1 ? (
            <span className="blur-space">{'\u00A0'}</span>
          ) : null}
        </span>
      ))}
    </span>
  );
}
