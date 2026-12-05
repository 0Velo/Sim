export function decimalsOf(step: string | number): number {
  const s = String(step)
  if (s.includes('e-')) {
    const [mant, exp] = s.split('e-')
    return Number(exp) + (mant.split('.')[1]?.length ?? 0)
  }
  const i = s.indexOf('.')
  return i < 0 ? 0 : s.length - i - 1
}

export function fmtPrice(v: number | undefined | null, tick = 0.01): string {
  if (v === undefined || v === null || !isFinite(v)) return '--'
  const d = Math.min(8, decimalsOf(tick))
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

export function fmtNum(v: number, d = 2): string {
  if (!isFinite(v)) return '--'
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

export function fmtQty(v: number, step = 0.001): string {
  if (!isFinite(v) || v === 0) return '0'
  const d = Math.min(8, Math.max(0, decimalsOf(step)))
  return v.toLocaleString('en-US', { maximumFractionDigits: d })
}

export function fmtCompact(v: number): string {
  if (!isFinite(v)) return '--'
  const a = Math.abs(v)
  if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B'
  if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M'
  if (a >= 1e3) return (v / 1e3).toFixed(2) + 'K'
  return v.toFixed(2)
}

export function fmtPct(v: number, digits = 2): string {
  if (!isFinite(v)) return '--'
  return (v >= 0 ? '+' : '') + v.toFixed(digits) + '%'
}

export function fmtSigned(v: number, d = 2): string {
  if (!isFinite(v)) return '--'
  return (v > 0 ? '+' : '') + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

export function fmtUsdt(v: number, d = 2): string {
  if (!isFinite(v)) return '--'
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: Math.max(d, 2) })
}

export function countdown(target: number): string {
  const ms = Math.max(0, target - Date.now())
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(h)}:${pad(m)}:${pad(sec)}`
}

export function timeStr(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function dateKey(ts = Date.now()): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}
