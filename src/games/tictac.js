export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
export const free = b => b.flatMap((v, i) => (v ? [] : [i]))
export const line = b => LINES.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]) || null
function value(b, me, depth) {
  const l = line(b); if (l) return b[l[0]] === me ? 10 - depth : depth - 10
  const f = free(b); if (!f.length) return 0
  const side = b.filter(Boolean).length % 2 ? 'O' : 'X', all = f.map(i => { b[i] = side; const v = value(b, me, depth + 1); b[i] = null; return v })
  return side === me ? Math.max(...all) : Math.min(...all)
}
// Крестики ходят первыми, поэтому чей ход — видно по доске
export function bestMove(board, level, rnd = Math.random) {
  const b = [...board], f = free(b), me = b.filter(Boolean).length % 2 ? 'O' : 'X'
  if (level === 'easy' ? rnd() < .75 : level === 'medium' && rnd() < .3) return f[Math.floor(rnd() * f.length)]
  const all = f.map(i => { b[i] = me; const v = value(b, me, 0); b[i] = null; return [v, i] }), top = Math.max(...all.map(a => a[0])), good = all.filter(a => a[0] === top)
  return good[Math.floor(rnd() * good.length)][1]
}
