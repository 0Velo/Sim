import type { AccountState, ClosedTrade, LimitOrder, MarginMode, Position, Side, SymPref } from './types'
import { dateKey } from './format'

export const TAKER_FEE = 0.0005
export const MAKER_FEE = 0.0002
export const MMR = 0.004
export const DEFAULT_SEED = 10000

const LS_KEY = 'bitback-sim-account-v1'

export interface Toast {
  id: number
  text: string
  kind: 'ok' | 'warn' | 'err'
}

function uid(prefix: string): string {
  return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7)
}

function defaultState(): AccountState {
  return {
    wallet: DEFAULT_SEED,
    seed: DEFAULT_SEED,
    positions: [],
    orders: [],
    history: [],
    daily: {},
    favorites: ['BTC-USDT-SWAP', 'ETH-USDT-SWAP', 'SOL-USDT-SWAP'],
    symPrefs: {},
    createdAt: Date.now(),
  }
}

function loadState(): AccountState {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return defaultState()
    const parsed = JSON.parse(raw) as AccountState
    const base = defaultState()
    return {
      ...base,
      ...parsed,
      positions: Array.isArray(parsed.positions) ? parsed.positions : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {},
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : base.favorites,
      symPrefs: parsed.symPrefs && typeof parsed.symPrefs === 'object' ? parsed.symPrefs : {},
    }
  } catch {
    return defaultState()
  }
}

export interface OpenArgs {
  instId: string
  side: Side
  qty: number
  price: number
  leverage: number
  mode: MarginMode
  tp?: number
  sl?: number
  maker?: boolean
}

export class Sim {
  state: AccountState
  version = 0
  toasts: Toast[] = []
  private listeners = new Set<() => void>()
  private saveTimer: number | null = null
  private toastId = 1
  private lastFundingSweep = 0
  private marks: Record<string, number> = {}
  fundingInfo: { instId: string; rate: number; nextTime: number } | null = null

  constructor() {
    this.state = loadState()
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  getVersion = (): number => this.version

  private emit() {
    this.version++
    this.listeners.forEach((l) => l())
    this.scheduleSave()
  }

  private scheduleSave() {
    if (this.saveTimer) return
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null
      this.save()
    }, 250)
  }

  save() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(this.state))
    } catch {
      /* quota */
    }
  }

  toast(text: string, kind: Toast['kind'] = 'ok') {
    const t = { id: this.toastId++, text, kind }
    this.toasts = [...this.toasts, t]
    this.version++
    this.listeners.forEach((l) => l())
    window.setTimeout(() => {
      this.toasts = this.toasts.filter((x) => x.id !== t.id)
      this.version++
      this.listeners.forEach((l) => l())
    }, 2600)
  }

  // ---------- views ----------
  get available(): number {
    const locked = this.state.positions.reduce((s, p) => s + p.margin, 0)
    return Math.max(0, this.state.wallet - locked)
  }

  pnl(p: Position, price: number): number {
    const dir = p.side === 'long' ? 1 : -1
    return (price - p.entry) * p.qty * dir
  }

  unrealized(): number {
    return this.state.positions.reduce((s, p) => {
      const px = this.marks[p.instId]
      return s + (px ? this.pnl(p, px) : 0)
    }, 0)
  }

  equity(): number {
    return this.state.wallet + this.unrealized()
  }

  priceOf(instId: string): number | undefined {
    return this.marks[instId]
  }

  positionMargin(): number {
    return this.state.positions.reduce((s, p) => s + p.margin, 0)
  }

  liqPrice(p: Position): number {
    const mm = MMR
    if (p.mode === 'isolated') {
      return p.side === 'long' ? p.entry * (1 - 1 / p.leverage + mm) : p.entry * (1 + 1 / p.leverage - mm)
    }
    const mark = this.marks[p.instId] || p.entry
    const maint = this.state.positions.reduce((s, x) => {
      const px = this.marks[x.instId] || x.entry
      return s + px * x.qty * MMR
    }, 0)
    const buffer = Math.max(0, this.equity() - maint)
    const totalNotional = this.state.positions.reduce((s, x) => s + (this.marks[x.instId] || x.entry) * x.qty, 0) || 1
    const notional = mark * p.qty
    const share = buffer * (notional / totalNotional)
    return p.side === 'long' ? mark - share / p.qty : mark + share / p.qty
  }

  marginRatio(p: Position): number {
    if (p.mode === 'cross') {
      const eq = this.equity()
      const maint = this.state.positions.reduce((s, x) => {
        const px = this.marks[x.instId] || x.entry
        return s + px * x.qty * MMR
      }, 0)
      return eq > 0 ? (maint / eq) * 100 : 100
    }
    const mark = this.marks[p.instId] || p.entry
    const eq = p.margin + this.pnl(p, mark)
    return eq > 0 ? ((mark * p.qty * MMR) / eq) * 100 : 100
  }

  stats() {
    const h = this.state.history
    const wins = h.filter((t) => t.pnl > 0)
    const losses = h.filter((t) => t.pnl < 0)
    const realized = h.reduce((s, t) => s + t.pnl, 0)
    const grossWin = wins.reduce((s, t) => s + t.pnl, 0)
    const grossLoss = losses.reduce((s, t) => s + t.pnl, 0)
    return {
      trades: h.length,
      wins: wins.length,
      losses: losses.length,
      winRate: h.length ? (wins.length / h.length) * 100 : 0,
      realized,
      maxProfit: h.length ? Math.max(...h.map((t) => t.pnl)) : 0,
      maxLoss: h.length ? Math.min(...h.map((t) => t.pnl)) : 0,
      bestRoi: h.length ? Math.max(...h.map((t) => t.roi)) : 0,
      worstRoi: h.length ? Math.min(...h.map((t) => t.roi)) : 0,
      avgProfit: wins.length ? grossWin / wins.length : 0,
      avgLoss: losses.length ? grossLoss / losses.length : 0,
      fees: h.reduce((s, t) => s + t.fee, 0),
    }
  }

  // ---------- preferences ----------
  pref(instId: string, _maxLever = 100): SymPref {
    const p = this.state.symPrefs[instId]
    if (p) return { ...p }
    return { leverage: 20, mode: 'isolated', type: 'market' }
  }

  setPref(instId: string, patch: Partial<SymPref>) {
    const cur = this.pref(instId)
    this.state.symPrefs[instId] = { ...cur, ...patch }
    this.emit()
  }

  setFunding(f: { instId: string; rate: number; nextTime: number } | null) {
    this.fundingInfo = f
    this.version++
    this.listeners.forEach((l) => l())
  }

  toggleFavorite(instId: string) {
    const f = this.state.favorites
    this.state.favorites = f.includes(instId) ? f.filter((x) => x !== instId) : [...f, instId]
    this.emit()
  }

  // ---------- orders ----------
  private recordClose(t: ClosedTrade) {
    this.state.history = [t, ...this.state.history].slice(0, 500)
    const k = dateKey(t.closedAt)
    const cur = this.state.daily[k] || { pnl: 0, trades: 0 }
    this.state.daily[k] = { pnl: cur.pnl + t.pnl, trades: cur.trades + 1 }
  }

  open(args: OpenArgs): Position | null {
    const { instId, side, leverage, mode } = args
    if (!args.qty || args.qty <= 0 || !args.price) {
      this.toast('수량을 입력해 주세요', 'warn')
      return null
    }
    const notional = args.qty * args.price
    const margin = notional / leverage
    const fee = notional * (args.maker ? MAKER_FEE : TAKER_FEE)
    if (margin + fee > this.available + 1e-9) {
      this.toast('주문 가능 잔고가 부족합니다', 'err')
      return null
    }
    const pos: Position = {
      id: uid('pos'),
      instId,
      side,
      qty: args.qty,
      entry: args.price,
      margin,
      leverage,
      mode,
      tp: args.tp,
      sl: args.sl,
      openedAt: Date.now(),
      entryFee: fee,
      realized: 0,
      funding: 0,
    }
    this.state.wallet -= fee
    this.state.positions = [...this.state.positions, pos]
    this.emit()
    return pos
  }

  placeLimit(order: Omit<LimitOrder, 'id' | 'createdAt'>): boolean {
    const px = order.price
    const notional = order.qty * px
    if (!order.qty || !px) {
      this.toast('가격과 수량을 입력해 주세요', 'warn')
      return false
    }
    const margin = notional / order.leverage
    // reserve check against available minus other pending orders' margin
    const pendingMargin = this.state.orders.reduce((s, o) => s + (o.qty * o.price) / o.leverage, 0)
    if (margin + pendingMargin > this.available + 1e-9) {
      this.toast('주문 가능 잔고가 부족합니다', 'err')
      return false
    }
    const o: LimitOrder = { ...order, id: uid('ord'), createdAt: Date.now() }
    this.state.orders = [o, ...this.state.orders]
    this.emit()
    this.toast('지정가 주문이 접수되었습니다')
    return true
  }

  cancelOrder(id: string) {
    this.state.orders = this.state.orders.filter((o) => o.id !== id)
    this.emit()
    this.toast('주문을 취소했습니다')
  }

  cancelAll(instId?: string) {
    this.state.orders = instId ? this.state.orders.filter((o) => o.instId !== instId) : []
    this.emit()
  }

  /** close quantity (or whole position) at price */
  close(id: string, price: number, qty?: number, reason: ClosedTrade['reason'] = 'manual'): ClosedTrade | null {
    const pos = this.state.positions.find((p) => p.id === id)
    if (!pos || !price) return null
    const closeQty = Math.min(pos.qty, qty && qty > 0 ? qty : pos.qty)
    if (closeQty <= 0) return null
    const dir = pos.side === 'long' ? 1 : -1
    const gross = (price - pos.entry) * closeQty * dir
    const fee = price * closeQty * (reason === 'manual' ? TAKER_FEE : TAKER_FEE)
    const entryFeePart = pos.entryFee * (closeQty / pos.qty)
    const marginPart = pos.margin * (closeQty / pos.qty)
    this.state.wallet += gross - fee
    const net = gross - fee - entryFeePart
    const trade: ClosedTrade = {
      id: uid('trd'),
      instId: pos.instId,
      side: pos.side,
      qty: closeQty,
      entry: pos.entry,
      exit: price,
      pnl: net,
      fee: fee + entryFeePart,
      roi: marginPart > 0 ? (net / marginPart) * 100 : 0,
      leverage: pos.leverage,
      reason,
      openedAt: pos.openedAt,
      closedAt: Date.now(),
    }
    this.recordClose(trade)
    const left = pos.qty - closeQty
    if (left <= pos.qty * 1e-9) {
      this.state.positions = this.state.positions.filter((p) => p.id !== id)
    } else {
      this.state.positions = this.state.positions.map((p) =>
        p.id === id ? { ...p, qty: left, margin: p.margin - marginPart, entryFee: p.entryFee - entryFeePart } : p,
      )
    }
    this.emit()
    return trade
  }

  closeAll(instId?: string, side?: Side) {
    const targets = this.state.positions.filter((p) => (!instId || p.instId === instId) && (!side || p.side === side))
    let n = 0
    for (const p of targets) {
      const px = this.marks[p.instId]
      if (px) {
        this.close(p.id, px, undefined, 'manual')
        n++
      }
    }
    if (n) this.toast(`${n}개 포지션을 종료했습니다`)
  }

  /** reverse: close the position and open the opposite side with the same margin */
  switchPosition(id: string): boolean {
    const pos = this.state.positions.find((p) => p.id === id)
    if (!pos) return false
    const px = this.marks[pos.instId]
    if (!px) return false
    const margin = pos.margin
    const leverage = pos.leverage
    const opposite: Side = pos.side === 'long' ? 'short' : 'long'
    this.close(id, px, undefined, 'switch')
    const qty = (margin * leverage) / px
    this.open({ instId: pos.instId, side: opposite, qty, price: px, leverage, mode: pos.mode })
    this.toast(`${pos.side === 'long' ? '롱' : '숏'} → ${opposite === 'long' ? '롱' : '숏'} 스위칭 완료`)
    return true
  }

  updateTpSl(id: string, tp?: number, sl?: number) {
    this.state.positions = this.state.positions.map((p) => (p.id === id ? { ...p, tp, sl } : p))
    this.emit()
    this.toast('TP/SL이 저장되었습니다')
  }

  setLeverage(instId: string, leverage: number) {
    const positions = this.state.positions.filter((p) => p.instId === instId)
    let extra = 0
    const next = this.state.positions.map((p) => {
      if (p.instId !== instId) return p
      const newMargin = (p.entry * p.qty) / leverage
      extra += newMargin - p.margin
      return { ...p, leverage, margin: newMargin }
    })
    if (extra > this.available + 1e-9) {
      this.toast('레버리지를 낮추려면 증거금이 더 필요합니다', 'err')
      return false
    }
    this.state.positions = next
    this.setPref(instId, { leverage })
    this.toast(`레버리지 ${leverage}x로 설정되었습니다`)
    return true
  }

  reset(seed = DEFAULT_SEED) {
    this.state = { ...defaultState(), favorites: this.state.favorites, symPrefs: this.state.symPrefs, seed }
    this.marks = {}
    this.emit()
    this.toast(`모의 잔고 ${seed.toLocaleString()} USDT로 리셋했습니다`)
  }

  addFunds(amount: number) {
    this.state.wallet += amount
    this.emit()
    this.toast(`${amount.toLocaleString()} USDT가 충전되었습니다`)
  }

  // ---------- engine tick ----------
  tick(prices: Record<string, number>) {
    this.marks = prices
    let changed = false
    const now = Date.now()

    // 1. limit orders
    const remaining: LimitOrder[] = []
    for (const o of this.state.orders) {
      const px = prices[o.instId]
      if (!px) {
        remaining.push(o)
        continue
      }
      const hit = o.side === 'long' ? px <= o.price : px >= o.price
      if (hit) {
        const p = this.open({ ...o, price: o.price, maker: true })
        if (p) {
          changed = true
          this.toast(`${o.instId.split('-')[0]} 지정가 ${o.side === 'long' ? '롱' : '숏'} 체결`)
        } else {
          remaining.push(o)
        }
      } else {
        remaining.push(o)
      }
    }
    if (changed) {
      this.state.orders = remaining
      this.emit()
    }

    // 2. TP/SL and liquidation
    for (const p of [...this.state.positions]) {
      const px = prices[p.instId]
      if (!px) continue
      const liq = this.liqPrice(p)
      const liquidated = p.side === 'long' ? px <= liq : px >= liq
      if (liquidated) {
        this.state.positions = this.state.positions.filter((x) => x.id !== p.id)
        const gross = (liq - p.entry) * p.qty * (p.side === 'long' ? 1 : -1)
        const fee = liq * p.qty * TAKER_FEE
        this.state.wallet += gross - fee
        const net = gross - fee - p.entryFee
        this.recordClose({
          id: uid('trd'),
          instId: p.instId,
          side: p.side,
          qty: p.qty,
          entry: p.entry,
          exit: liq,
          pnl: net,
          fee: fee + p.entryFee,
          roi: -100,
          leverage: p.leverage,
          reason: 'liquidation',
          openedAt: p.openedAt,
          closedAt: now,
        })
        this.toast(`${p.instId.split('-')[0]} ${p.side === 'long' ? '롱' : '숏'} 강제청산`, 'err')
        changed = true
        continue
      }
      if (p.tp && (p.side === 'long' ? px >= p.tp : px <= p.tp)) {
        this.close(p.id, p.tp, undefined, 'tp')
        this.toast(`${p.instId.split('-')[0]} 익절 체결`, 'ok')
        changed = true
        continue
      }
      if (p.sl && (p.side === 'long' ? px <= p.sl : px >= p.sl)) {
        this.close(p.id, p.sl, undefined, 'sl')
        this.toast(`${p.instId.split('-')[0]} 손절 체결`, 'warn')
        changed = true
        continue
      }
    }

    // 3. funding sweep (every 8h schedule handled by caller supplying rates through setFunding)
    if (now - this.lastFundingSweep > 15000) {
      this.lastFundingSweep = now
      const due = this.fundingInfo
      if (due && now >= due.nextTime && this.state.positions.length) {
        for (const p of this.state.positions) {
          if (p.instId !== due.instId) continue
          const px = prices[p.instId]
          if (!px) continue
          const pay = px * p.qty * due.rate * (p.side === 'long' ? -1 : 1)
          this.state.wallet += pay
          p.funding = (p.funding || 0) + pay
        }
        this.fundingInfo = { ...due, nextTime: due.nextTime + 8 * 3600 * 1000 }
        changed = true
      }
    }

    if (changed) this.emit()
  }
}

export const sim = new Sim()
