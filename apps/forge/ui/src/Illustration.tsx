/** Two possible paths with an open question where they split. Decorative: the heading beside it says the same. */
export const ForkIllustration = () => (
  <svg className="illustration" viewBox="0 0 160 96" width="160" height="96" aria-hidden="true" fill="none" strokeLinecap="round">
    <path className="path-line" d="M8 48h44" strokeWidth="6" />
    <path className="path-line" d="M80 40c16-20 30-24 52-24M80 56c16 20 30 24 52 24" strokeWidth="6" strokeDasharray="2 11" />
    <circle className="question-disc" cx="66" cy="48" r="20" />
    <path className="question-mark" d="M60 43c0-8 13-8 13 0 0 5-6.500 5-6.500 10M66.500 59v.1" strokeWidth="4" />
    <circle className="end-a" cx="144" cy="16" r="9" />
    <circle className="end-b" cx="144" cy="80" r="9" />
  </svg>
);
