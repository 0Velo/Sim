import type { Bar, Candle, FundingInfo, Instrument, Ticker } from './types'

const REST = 'https://www.okx.com'

async function getJson<T>(path: string, timeoutMs = 12000): Promise<T> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(REST + path, { signal: ctrl.signal, cache: 'no-store' })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const json = await res.json()
    if (json.code && json.code !== '0') throw new Error('OKX ' + json.code + ' ' + (json.msg || ''))
    return json.data as T
  } finally {
    clearTimeout(t)
  }
}

export interface RawInstrument {
  instId: string
  instType: string
  ctVal: string
  ctValCcy: string
  lotSz: string
  minSz: string
  tickSz: string
  lever: string
  state: string
}

export async function fetchInstruments(): Promise<Instrument[]> {
  const data = await getJson<RawInstrument[]>('/api/v5/public/instruments?instType=SWAP')
  return data
    .filter((d) => d.instType === 'SWAP' && d.instId.endsWith('-USDT-SWAP') && d.state === 'live')
    .map((d) => {
      const base = d.instId.split('-')[0]
      return {
        instId: d.instId,
        symbol: base + 'USDT',
        base,
        ctVal: Number(d.ctVal) || 1,
        lotSz: Number(d.lotSz) || 0.01,
        minSz: Number(d.minSz) || Number(d.lotSz) || 0.01,
        tickSz: Number(d.tickSz) || 0.01,
        maxLever: Number(d.lever) || 100,
        state: d.state,
      }
    })
    .sort((a, b) => a.symbol.localeCompare(b.symbol))
}

export interface RawTicker {
  instId: string
  last: string
  open24h: string
  high24h: string
  low24h: string
  volCcy24h: string
  vol24h: string
  ts: string
}

export function mapTicker(t: RawTicker): Ticker {
  const last = Number(t.last)
  const open = Number(t.open24h)
  const vol = Number(t.volCcy24h) * last
  return {
    instId: t.instId,
    last,
    open24h: open,
    high24h: Number(t.high24h),
    low24h: Number(t.low24h),
    vol24hQuote: vol,
    changePct: open > 0 ? ((last - open) / open) * 100 : 0,
    ts: Number(t.ts),
  }
}

export async function fetchTickers(): Promise<Ticker[]> {
  const data = await getJson<RawTicker[]>('/api/v5/market/tickers?instType=SWAP')
  return data.filter((d) => d.instId.endsWith('-USDT-SWAP')).map(mapTicker)
}

export async function fetchCandles(instId: string, bar: Bar, limit = 200): Promise<Candle[]> {
  const data = await getJson<string[]>(
    `/api/v5/market/candles?instId=${encodeURIComponent(instId)}&bar=${bar}&limit=${limit}`,
  )
  return data
    .map((k) => ({
      time: Math.floor(Number(k[0]) / 1000),
      open: Number(k[1]),
      high: Number(k[2]),
      low: Number(k[3]),
      close: Number(k[4]),
      volume: Number(k[5]),
    }))
    .sort((a, b) => a.time - b.time)
}

export async function fetchFunding(instId: string): Promise<FundingInfo | null> {
  const data = await getJson<{ instId: string; fundingRate: string; nextFundingTime: string }[]>(
    `/api/v5/public/funding-rate?instId=${encodeURIComponent(instId)}`,
  )
  if (!data?.length) return null
  const d = data[0]
  return { instId: d.instId, rate: Number(d.fundingRate), nextTime: Number(d.nextFundingTime) }
}

export async function fetchMarkPrices(): Promise<Record<string, number>> {
  const data = await getJson<{ instId: string; markPx: string }[]>('/api/v5/public/mark-price?instType=SWAP')
  const out: Record<string, number> = {}
  for (const d of data) out[d.instId] = Number(d.markPx)
  return out
}
