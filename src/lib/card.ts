import type { CardData } from './ui'
import { fmtPct, fmtSigned, fmtUsdt } from './format'

const W = 1080
const H = 1350

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function duration(from: number, to: number): string {
  const s = Math.max(0, Math.floor((to - from) / 1000))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}일 ${h}시간`
  if (h > 0) return `${h}시간 ${m}분`
  return `${m}분`
}

export function symbolOf(instId: string): string {
  return instId.split('-')[0] + 'USDT'
}

export function drawPnlCard(canvas: HTMLCanvasElement, data: CardData) {
  const scale = 1
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(scale, scale)

  const win = data.pnl >= 0
  const accent = win ? '#0ecb81' : '#f6465d'
  const sym = symbolOf(data.instId)
  const sideLabel = data.side === 'long' ? 'LONG' : 'SHORT'
  const closedAt = data.closedAt ?? Date.now()

  // background
  ctx.fillStyle = '#0b0e11'
  ctx.fillRect(0, 0, W, H)

  // faint radial glow
  const g = ctx.createRadialGradient(W / 2, 430, 40, W / 2, 430, 620)
  g.addColorStop(0, win ? 'rgba(14,203,129,0.13)' : 'rgba(246,70,93,0.13)')
  g.addColorStop(1, 'rgba(11,14,17,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)

  // frame
  roundRect(ctx, 26, 26, W - 52, H - 52, 36)
  ctx.strokeStyle = '#2b3139'
  ctx.lineWidth = 2
  ctx.stroke()

  // header
  roundRect(ctx, 72, 76, 64, 64, 16)
  ctx.fillStyle = '#fcd535'
  ctx.fill()
  ctx.fillStyle = '#181a20'
  ctx.font = '900 40px "Pretendard Variable", Pretendard, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('B', 104, 110)

  ctx.textAlign = 'left'
  ctx.fillStyle = '#eaecef'
  ctx.font = '800 38px "Pretendard Variable", Pretendard, sans-serif'
  ctx.fillText('BITBACK', 156, 100)
  ctx.fillStyle = '#848e9c'
  ctx.font = '500 20px "Pretendard Variable", Pretendard, sans-serif'
  ctx.fillText('SIM · FUTURES TRADING', 156, 132)

  ctx.textAlign = 'right'
  ctx.fillStyle = '#848e9c'
  ctx.font = '600 22px "Pretendard Variable", Pretendard, sans-serif'
  ctx.fillText('수익 인증', W - 76, 110)

  // symbol row
  ctx.textAlign = 'left'
  ctx.fillStyle = '#eaecef'
  ctx.font = '800 66px "Pretendard Variable", Pretendard, sans-serif'
  const symW = ctx.measureText(sym).width
  ctx.fillText(sym, 76, 268)

  // side pill
  const pillX = 76 + symW + 22
  const pillW = 148
  roundRect(ctx, pillX, 226, pillW, 52, 12)
  ctx.fillStyle = win ? 'rgba(14,203,129,0.16)' : 'rgba(246,70,93,0.16)'
  ctx.fill()
  ctx.fillStyle = accent
  ctx.font = '800 26px "Pretendard Variable", Pretendard, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(sideLabel, pillX + pillW / 2, 254)

  ctx.textAlign = 'left'
  ctx.fillStyle = '#848e9c'
  ctx.font = '600 24px "Pretendard Variable", Pretendard, sans-serif'
  ctx.fillText(`${data.leverage}x 레버리지 · 무기한`, 76, 356)

  // ROI
  ctx.textAlign = 'center'
  ctx.fillStyle = '#848e9c'
  ctx.font = '600 24px "Pretendard Variable", Pretendard, sans-serif'
  ctx.fillText('ROI', W / 2, 468)

  ctx.fillStyle = accent
  ctx.font = '800 148px "Pretendard Variable", Pretendard, sans-serif'
  const roiText = fmtPct(data.roi, 2)
  ctx.fillText(roiText, W / 2, 590)

  // pnl
  ctx.fillStyle = accent
  ctx.font = '700 52px "Pretendard Variable", Pretendard, sans-serif'
  ctx.fillText(`${fmtSigned(data.pnl)} USDT`, W / 2, 676)

  // divider
  ctx.strokeStyle = '#23272f'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(76, 742)
  ctx.lineTo(W - 76, 742)
  ctx.stroke()

  // detail rows
  const rows: [string, string][] = [
    ['진입가', fmtUsdt(data.entry, priceDigits(data.entry))],
    ['청산가', fmtUsdt(data.exit, priceDigits(data.exit))],
    ['포지션 규모', fmtUsdt(data.entry * qtyFrom(data), 2) + ' USDT'],
    ['보유 시간', duration(data.openedAt, closedAt)],
  ]
  rows.forEach(([k, v], i) => {
    const y = 806 + i * 78
    ctx.textAlign = 'left'
    ctx.fillStyle = '#848e9c'
    ctx.font = '500 26px "Pretendard Variable", Pretendard, sans-serif'
    ctx.fillText(k, 76, y)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#eaecef'
    ctx.font = '700 30px "Pretendard Variable", Pretendard, sans-serif'
    ctx.fillText(v, W - 76, y)
  })

  // footer
  ctx.strokeStyle = '#23272f'
  ctx.beginPath()
  ctx.moveTo(76, 1158)
  ctx.lineTo(W - 76, 1158)
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.fillStyle = '#5e6673'
  ctx.font = '500 22px "Pretendard Variable", Pretendard, sans-serif'
  ctx.fillText('OKX 실시간 시세 기반 모의 선물 거래', 76, 1204)
  const ts = new Date(closedAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  ctx.textAlign = 'right'
  ctx.fillText(
    `${ts.getFullYear()}.${pad(ts.getMonth() + 1)}.${pad(ts.getDate())} ${pad(ts.getHours())}:${pad(ts.getMinutes())}`,
    W - 76,
    1204,
  )

  ctx.textAlign = 'center'
  ctx.fillStyle = '#fcd535'
  ctx.font = '700 24px "Pretendard Variable", Pretendard, sans-serif'
  ctx.fillText('discord.gg/bitback', W / 2, 1258)
}

function qtyFrom(d: CardData): number {
  // position size is reconstructed from pnl/roi: margin = |pnl / (roi/100)|
  const margin = d.roi !== 0 ? Math.abs(d.pnl / (d.roi / 100)) : 0
  const notional = margin * d.leverage
  return d.entry > 0 ? notional / d.entry : 0
}

function priceDigits(v: number): number {
  if (!isFinite(v)) return 2
  if (v >= 1000) return 2
  if (v >= 1) return 4
  if (v >= 0.01) return 5
  return 7
}
