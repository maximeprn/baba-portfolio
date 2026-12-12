/**
 * MaskedLines — splits a heading into its real rendered visual lines and wraps
 * each line in an overflow-hidden mask so it can slide up line-by-line on entry.
 *
 * Preserves exact `textContent` (spaces stay between words/lines) so screen
 * readers and tests see the unmodified title string.
 */
import { Fragment, useLayoutEffect, useRef, useState } from 'react';

export default function MaskedLines({ text, className = '', animate = false, reduceMotion = false }) {
  const ref = useRef(null);
  const [lines, setLines] = useState(null);
  const [unwrapped, setUnwrapped] = useState(false);
  const prevTextRef = useRef(text);
  if (prevTextRef.current !== text) {
    prevTextRef.current = text;
    if (unwrapped) setUnwrapped(false);
    if (lines) setLines(null);
  }
  const shouldMeasure = animate && !reduceMotion && !!text && !unwrapped;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!shouldMeasure || !el) {
      setLines(null);
      return undefined;
    }

    const spans = el.querySelectorAll('[data-ml-w]');
    if (!spans.length) return undefined;
    const grouped = [];
    let cur = [];
    let prevTop = null;
    spans.forEach((s) => {
      const top = s.offsetTop;
      if (prevTop !== null && Math.abs(top - prevTop) > 2) {
        grouped.push(cur.join(' '));
        cur = [s.textContent];
      } else {
        cur.push(s.textContent);
      }
      prevTop = top;
    });
    if (cur.length) grouped.push(cur.join(' '));
    setLines(grouped);
    return undefined;
  }, [text, shouldMeasure]);

  // After a viewport resize or fullscreen toggle, drop fixed line wrappers and
  // render the plain heading so natural wrapping stays accurate and visible.
  useLayoutEffect(() => {
    if (!lines) return undefined;
    const unwrap = () => {
      setUnwrapped(true);
      setLines(null);
    };
    window.addEventListener('resize', unwrap);
    document.addEventListener('fullscreenchange', unwrap);
    document.addEventListener('webkitfullscreenchange', unwrap);
    return () => {
      window.removeEventListener('resize', unwrap);
      document.removeEventListener('fullscreenchange', unwrap);
      document.removeEventListener('webkitfullscreenchange', unwrap);
    };
  }, [lines]);

  if (!shouldMeasure) {
    return <h1 ref={ref} className={className}>{text}</h1>;
  }

  if (lines) {
    return (
      <h1 ref={ref} className={`${className} pj-lines-ready`}>
        {lines.map((line, i) => (
          <Fragment key={`${i}-${line}`}>
            {i > 0 && ' '}
            <span className="pj-line">
              <span className="pj-line-in" style={{ '--li': i }}>{line}</span>
            </span>
          </Fragment>
        ))}
      </h1>
    );
  }

  const words = text.split(/\s+/).filter(Boolean);
  return (
    <h1 ref={ref} className={`${className} pj-lines-measuring`}>
      {words.map((w, i) => (
        <Fragment key={`${i}-${w}`}>
          {i > 0 && ' '}
          <span data-ml-w="">{w}</span>
        </Fragment>
      ))}
    </h1>
  );
}
