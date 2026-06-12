/**
 * PreviewIndicesInput — slot-count-driven editor for the photo-project
 * preview indices fields (follow-up to the 2026-06-12 audit's M1 guardrail).
 *
 * The old free-form number array let the editor pick MORE or FEWER photos
 * than the chosen pattern has slots — the validation caught it at publish
 * time, but the mismatch was still authorable (and confusing: "I changed
 * the pattern to 11 and nothing happened" — the stale 3-entry array blocked
 * Publish). This input makes the mismatch impossible instead:
 *
 *   - It renders a miniature of the chosen pattern — one rectangle per slot
 *     at its real geometry, filled with the assigned photo.
 *   - The stored array is auto-normalized to EXACTLY the slot count:
 *     switching pattern 6 → 11 truncates [0,3,5] → [0,3]; 10 → 6 pads.
 *   - Click a slot, then click a photo in the strip below to fill it.
 *
 * Used by both the desktop and mobile field pairs — the matching pattern
 * field is named via `options.patternField` on the schema field.
 *
 * Styling: plain inline styles + Sanity CSS variables, same approach as
 * AnchorMiniMapInput and the Deploy tool.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { set, unset, useClient, useFormValue } from 'sanity';
import imageUrlBuilder from '@sanity/image-url';
import { PATTERNS } from '../../src/components/photos/previewPatterns';

const styles = {
  hint: {
    fontSize: 13,
    color: 'var(--card-muted-fg-color, #b3b3b3)',
    border: '1px dashed var(--card-border-color, #2e2e33)',
    borderRadius: 6,
    padding: '10px 12px',
    margin: 0,
  },
  collage: {
    position: 'relative',
    maxWidth: 420,
    aspectRatio: '5 / 4',
    background: 'var(--card-bg-color, #101012)',
    border: '1px solid var(--card-border-color, #2e2e33)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  slot: (geom, selected, readOnly) => ({
    position: 'absolute',
    left: geom.left,
    top: geom.top,
    width: geom.width,
    height: geom.height,
    padding: 0,
    border: selected
      ? '2px solid var(--brand-primary, #156dff)'
      : '1px solid var(--card-border-color, #2e2e33)',
    borderRadius: 4,
    overflow: 'hidden',
    background: 'var(--card-skeleton-color-from, #1c1c1f)',
    cursor: readOnly ? 'default' : 'pointer',
  }),
  slotImg: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  slotBadge: {
    position: 'absolute',
    top: 2,
    left: 2,
    fontSize: 10,
    lineHeight: 1,
    padding: '3px 5px',
    borderRadius: 3,
    background: 'rgba(0, 0, 0, 0.65)',
    color: '#fff',
  },
  stripLabel: {
    fontSize: 12,
    color: 'var(--card-muted-fg-color, #b3b3b3)',
    margin: '10px 0 6px',
  },
  strip: { display: 'flex', flexWrap: 'wrap', gap: 6 },
  thumb: (assignedToSelected, readOnly) => ({
    position: 'relative',
    width: 56,
    height: 56,
    padding: 0,
    border: assignedToSelected
      ? '2px solid var(--brand-primary, #156dff)'
      : '1px solid var(--card-border-color, #2e2e33)',
    borderRadius: 4,
    overflow: 'hidden',
    cursor: readOnly ? 'default' : 'pointer',
    background: 'var(--card-skeleton-color-from, #1c1c1f)',
  }),
};

export default function PreviewIndicesInput(props) {
  const { value, onChange, readOnly, elementProps, schemaType } = props;
  const patternField = schemaType?.options?.patternField ?? 'previewPattern';

  const pattern = useFormValue([patternField]);
  const photos = useFormValue(['photos']);
  const client = useClient({ apiVersion: '2024-12-01' });
  const builder = useMemo(() => imageUrlBuilder(client), [client]);

  const slots = typeof pattern === 'number' ? PATTERNS[pattern]?.slots : null;
  const photoCount = Array.isArray(photos) ? photos.length : 0;
  const [selectedSlot, setSelectedSlot] = useState(0);

  // Keep the selected slot within range when the pattern changes.
  useEffect(() => {
    setSelectedSlot((s) => (slots && s >= slots.length ? 0 : s));
  }, [slots]);

  // Auto-normalize: the stored array ALWAYS has exactly one entry per slot.
  // Out-of-range entries (e.g. a photo was deleted) fall back to a distinct
  // in-range default, visible immediately in the miniature.
  useEffect(() => {
    if (readOnly) return;
    if (!slots) {
      // Pattern cleared → stale indices would block Publish; drop them too.
      if (Array.isArray(value) && value.length > 0) onChange(unset());
      return;
    }
    if (!photoCount) return; // nothing to point at yet — see hint below
    const desired = slots.map((_, i) => {
      const current = Array.isArray(value) ? value[i] : undefined;
      return Number.isInteger(current) && current >= 0 && current < photoCount
        ? current
        : i % photoCount;
    });
    if (JSON.stringify(desired) !== JSON.stringify(value)) onChange(set(desired));
  }, [slots, photoCount, value, onChange, readOnly]);

  const thumbUrl = useCallback(
    (photo, size) => {
      if (!photo?.asset?._ref) return null;
      try {
        return builder.image(photo).width(size).height(size).fit('crop').url();
      } catch {
        return null;
      }
    },
    [builder],
  );

  const assignPhoto = useCallback(
    (photoIdx) => {
      if (readOnly || !slots) return;
      const next = slots.map((_, i) => {
        const current = Array.isArray(value) ? value[i] : undefined;
        const safe = Number.isInteger(current) && current >= 0 && current < photoCount
          ? current
          : i % photoCount;
        return i === selectedSlot ? photoIdx : safe;
      });
      onChange(set(next));
      // Flow: filling a slot advances the selection to the next one.
      setSelectedSlot((s) => (s + 1 < slots.length ? s + 1 : s));
    },
    [readOnly, slots, value, photoCount, selectedSlot, onChange],
  );

  if (!slots) {
    return (
      <p {...elementProps} style={styles.hint}>
        Pick a preview pattern above first — its photo slots will appear here.
      </p>
    );
  }
  if (!photoCount) {
    return (
      <p {...elementProps} style={styles.hint}>
        Add photos to the project first, then come back to fill the collage.
      </p>
    );
  }

  return (
    <div {...elementProps}>
      <div style={styles.collage} aria-label="Collage preview — one box per photo slot">
        {slots.map((geom, i) => {
          const photoIdx = Array.isArray(value) ? value[i] : undefined;
          const photo = Number.isInteger(photoIdx) ? photos?.[photoIdx] : null;
          const url = photo ? thumbUrl(photo, 320) : null;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={selectedSlot === i}
              aria-label={`Slot ${i + 1}${Number.isInteger(photoIdx) ? ` — photo ${photoIdx}` : ' — empty'}`}
              disabled={readOnly}
              onClick={() => setSelectedSlot(i)}
              style={styles.slot(geom, selectedSlot === i, readOnly)}
            >
              {url && <img src={url} alt="" style={styles.slotImg} />}
              <span style={styles.slotBadge}>{i + 1}</span>
            </button>
          );
        })}
      </div>

      <p style={styles.stripLabel}>
        Slot {selectedSlot + 1} of {slots.length} — click a photo to fill it:
      </p>
      <div style={styles.strip}>
        {photos.map((photo, idx) => {
          const url = thumbUrl(photo, 112);
          const assignedToSelected = Array.isArray(value) && value[selectedSlot] === idx;
          return (
            <button
              key={photo._key ?? idx}
              type="button"
              aria-pressed={assignedToSelected}
              aria-label={`Use photo ${idx} for slot ${selectedSlot + 1}`}
              disabled={readOnly}
              onClick={() => assignPhoto(idx)}
              style={styles.thumb(assignedToSelected, readOnly)}
            >
              {url && <img src={url} alt="" style={styles.slotImg} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
