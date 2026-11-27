// Same bounds and rounding as Zoned (src/lib/zones.ts).
export const VMA_PCT = [[50, 60], [60, 75], [75, 85], [85, 92], [92, 100], [100, 120]];
export const HR_PCT = [[50, 60], [60, 70], [70, 80], [80, 90], [90, 100], [100, 110]];

export function formatPace(minPerKm) {
  const minutes = Math.floor(minPerKm);
  const seconds = Math.round((minPerKm - minutes) * 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

const pace = (vma, pct) => formatPace(Math.round((60 / (vma * (pct / 100))) * 100) / 100);

// vma / hrMax may be undefined (empty field): the column then reads "-".
export function zoneRows(vma, hrMax) {
  return VMA_PCT.map(([lo, hi], i) => ({
    pace: vma === undefined ? null : `${pace(vma, hi)}-${pace(vma, lo)}`,
    hr: hrMax === undefined ? null : HR_PCT[i].map((p) => Math.round(hrMax * (p / 100))).join('-'),
  }));
}
