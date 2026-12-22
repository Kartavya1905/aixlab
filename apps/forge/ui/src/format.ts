export const points = (n: number) => { const v = Number(n.toFixed(1)); return `${v} ${v === 1 ? 'point' : 'points'}`; };
export const percent = (p: number) => `${Math.round(p * 100)}%`;
