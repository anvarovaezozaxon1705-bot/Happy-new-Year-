// Ширина дорог в метрах по видам: 1 магистраль … 5 улица, 6 двор, 7 проезд, 8 пешеходная, 9 дорожка, 10 грунтовка, 11 рельсы
export const WIDTH = { 1: 24, 2: 20, 3: 16, 4: 12, 5: 8, 6: 6.5, 7: 5, 8: 7, 9: 2.4, 10: 3.5, 11: 3 }
export function inPoly(p, x, y) {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const yi = p[i + 1], yj = p[j + 1]; if (yi > y !== yj > y && x < ((p[j] - p[i]) * (y - yi)) / (yj - yi) + p[i]) hit = !hit }
  return hit
}
export function onSeg(ax, ay, bx, by, x, y) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return [ax + dx * t, ay + dy * t] }
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
