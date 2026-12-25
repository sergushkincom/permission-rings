import type { RingKey } from './panel-data'
import { RING_HINT, RING_LABEL } from './rings'

/**
 * Query param for the wording test in docs/test-any-time.md. `?label=b` swaps
 * the inner ring's name for one that says whose time it spends. Anything else,
 * or no param, keeps the default wording.
 */
export const LABEL_PARAM = 'label'

export type LabelVariant = 'a' | 'b'

export type RingCopy = {
  variant: LabelVariant
  /** Ring names: on the rings, the legend, the detail panel and in aria-labels. */
  label: Record<RingKey, string>
  /** One line under each ring name in the detail panel. */
  hint: Record<RingKey, string>
  /** The inner ring inside a sentence: "Moving Jonas to … would unblock two of these." */
  inner: string
}

const DEFAULT_COPY: RingCopy = {
  variant: 'a',
  label: RING_LABEL,
  hint: RING_HINT,
  inner: 'any time',
}

// Variant B names the cost and who pays it. It changes only the inner ring;
// the other three rings keep their wording so the test compares one word choice.
const COST_COPY: RingCopy = {
  variant: 'b',
  label: { ...RING_LABEL, any: 'Uses their focus' },
  hint: { ...RING_HINT, any: 'Spends their focus time on your interviews' },
  inner: 'their focus time',
}

export function labelVariant(raw: string | string[] | null | undefined): LabelVariant {
  const value = Array.isArray(raw) ? raw[0] : raw
  return value?.trim().toLowerCase() === 'b' ? 'b' : 'a'
}

export function ringCopy(variant: LabelVariant): RingCopy {
  return variant === 'b' ? COST_COPY : DEFAULT_COPY
}
