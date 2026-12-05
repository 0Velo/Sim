export type Side = 'long' | 'short'
export type MarginMode = 'cross' | 'isolated'
export type OrderType = 'market' | 'limit'
export type Bar = '1m' | '5m' | '15m' | '1H' | '4H' | '1D'

export interface Instrument {
  instId: string
  symbol: string
  base: string
  ctVal: number
  lotSz: number
  minSz: number
  tickSz: number
  maxLever: number
  state: string
}

export interface Ticker {
  instId: string
  last: number
  open24h: number
  high24h: number
  low24h: number
  vol24hQuote: number
  changePct: number
  ts: number
}

export interface Candle {
  time: number // seconds
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface BookLevel {
  price: number
  size: number
}

export interface Book {
  instId: string
  bids: BookLevel[]
  asks: BookLevel[]
  ts: number
}

export interface FundingInfo {
  instId: string
  rate: number
  nextTime: number
}

export interface Position {
  id: string
  instId: string
  side: Side
  qty: number
  entry: number
  margin: number
  leverage: number
  mode: MarginMode
  tp?: number
  sl?: number
  openedAt: number
  entryFee: number
  realized: number
  funding: number
}

export interface LimitOrder {
  id: string
  instId: string
  side: Side
  price: number
  qty: number
  leverage: number
  mode: MarginMode
  tp?: number
  sl?: number
  createdAt: number
}

export interface ClosedTrade {
  id: string
  instId: string
  side: Side
  qty: number
  entry: number
  exit: number
  pnl: number
  fee: number
  roi: number
  leverage: number
  reason: 'manual' | 'tp' | 'sl' | 'liquidation' | 'switch'
  openedAt: number
  closedAt: number
}

export interface DailyStat {
  pnl: number
  trades: number
}

export interface SymPref {
  leverage: number
  mode: MarginMode
  type: OrderType
}

export interface AccountState {
  wallet: number
  seed: number
  positions: Position[]
  orders: LimitOrder[]
  history: ClosedTrade[]
  daily: Record<string, DailyStat>
  favorites: string[]
  symPrefs: Record<string, SymPref>
  createdAt: number
}
