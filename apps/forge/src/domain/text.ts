/** Names and sentences people type may end with a full stop, which would double up inside another sentence. */
export const plain = (text: string) => text.replace(/[.\s]+$/, '');

/** Whole percentages for the parts of one whole, so that what people read always adds up to 100. */
export function shares(parts: number[]): string[] {
  const whole = parts.map((p) => Math.floor(p * 100 + 1e-9));
  const left = 100 - whole.reduce((a, b) => a + b, 0);
  // The largest leftovers are rounded up first; the earlier part wins a tie.
  const up = parts.map((p, i) => ({ i, rest: p * 100 - whole[i]! })).sort((a, b) => b.rest - a.rest || a.i - b.i).slice(0, left).map((x) => x.i);
  return whole.map((w, i) => `${up.includes(i) ? w + 1 : w}%`);
}
