// Finds distinctive words in a work item title, and scores search results against them.
const COMMON = new Set(['about', 'after', 'again', 'also', 'before', 'could', 'decide', 'from', 'have', 'into', 'issue', 'should', 'task',
  'test', 'that', 'their', 'them', 'then', 'there', 'this', 'what', 'when', 'where', 'which', 'while', 'will', 'with', 'would', 'work', 'your']);

export const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Letters and digits only, so the result is safe to place inside a JQL or CQL string. */
export function keywords(text: string, max = 6): string[] {
  return [...new Set(wordsOf(text).filter((w) => w.length >= 4 && !COMMON.has(w)))].slice(0, max);
}

/** A result must share at least two distinctive words with the question; one is usually coincidence. */
export function rankByOverlap<T>(items: T[], textOf: (item: T) => string, terms: string[], limit: number): T[] {
  return items
    .map((item) => { const found = new Set(wordsOf(textOf(item))); return { item, score: terms.filter((t) => found.has(t)).length }; })
    .filter((x) => x.score >= 2).sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.item);
}
